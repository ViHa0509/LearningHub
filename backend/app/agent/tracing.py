"""Langfuse tracing: metadata only (ids, names, durations, token counts, error categories).

The only importer of ``langfuse``. Without a configured client every call is a no-op, and a
failure of the SDK is logged without text and never reaches the request. No prompt, answer,
tool input or output text, note content or key is ever passed: ``observe`` takes no
input/output, and the client's ``mask`` drops anything that is not an allowed metadata dict.
"""

import logging
import os
from collections.abc import Iterator
from contextlib import ExitStack, contextmanager
from contextvars import ContextVar
from typing import Any

from langfuse import Langfuse, propagate_attributes

from app.agent.llm.logs import event

ALLOWED = frozenset(
    {
        "agent_id",
        "provider_id",
        "provider_type",
        "fallback",
        "max_steps",
        "steps",
        "stopped",
        "changed_lessons",
        "changed_notes",
        "tool",
        "duration_ms",
    }
)

_client: Any = None
_depth: ContextVar[int] = ContextVar("tracing_depth", default=0)  # open observations of ours


def _allowed(meta: dict[str, Any]) -> dict[str, Any]:
    return {
        k: v if isinstance(v, str | int | float | bool) else str(v)
        for k, v in meta.items()
        if k in ALLOWED and v is not None
    }


def _mask(*, data: Any, **_: Any) -> Any:
    """Second guard: only a metadata dict of allowed keys passes; input/output become None."""
    if isinstance(data, dict) and set(data) <= ALLOWED:
        return data
    return None


def from_env() -> Any:
    """A real client when both keys are set, else None. ``LANGFUSE_BASE_URL`` is read by the SDK."""
    if not (os.environ.get("LANGFUSE_PUBLIC_KEY") and os.environ.get("LANGFUSE_SECRET_KEY")):
        return None
    try:
        return Langfuse(mask=_mask)
    except Exception:
        event("tracing.error", logging.WARNING, category="init")
        return None


def configure(client: Any) -> None:
    global _client
    _client = client


def shutdown() -> None:
    client = _client
    configure(None)
    if client is not None:
        try:
            client.flush()
            client.shutdown()
        except Exception:
            event("tracing.error", logging.WARNING, category="shutdown")


class Handle:
    def __init__(self, observation: Any) -> None:
        self._observation = observation

    def update(
        self,
        *,
        model: str | None = None,
        usage: dict[str, int] | None = None,
        error: str | None = None,
        **meta: Any,
    ) -> None:
        """``error`` is a category or fixed label, never a message."""
        if self._observation is None:
            return
        fields: dict[str, Any] = {"metadata": _allowed(meta)}
        if model:
            fields["model"] = model
        if usage:
            fields["usage_details"] = usage
        if error:
            fields.update(level="ERROR", status_message=error)
        try:
            self._observation.update(**fields)
        except Exception:
            event("tracing.error", logging.WARNING, category="update")


@contextmanager
def observe(
    name: str,
    as_type: str = "span",
    user_id: Any = None,
    model: str | None = None,
    **meta: Any,
) -> Iterator[Handle]:
    client = _client
    if client is None:
        yield Handle(None)
        return
    stack = ExitStack()
    observation = None
    outer = _depth.get()
    _depth.set(outer + 1)
    try:
        if user_id is not None:
            stack.enter_context(propagate_attributes(user_id=str(user_id)))
        kwargs: dict[str, Any] = {"metadata": _allowed(meta)}
        if model:
            kwargs["model"] = model
        observation = stack.enter_context(
            client.start_as_current_observation(name=name, as_type=as_type, **kwargs)
        )
    except Exception:
        event("tracing.error", logging.WARNING, category="start")
    try:
        yield Handle(observation)
    finally:
        try:
            stack.close()
        except Exception:
            event("tracing.error", logging.WARNING, category="end")
        _depth.set(outer)
        if outer == 0 and os.environ.get("VERCEL"):
            # A serverless function is frozen after the response: send the trace before that.
            try:
                client.flush()
            except Exception:
                event("tracing.error", logging.WARNING, category="flush")
