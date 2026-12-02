"""Spec: agent-observability (change langfuse-tracing) - traces hold metadata only, never break
a request, and nothing is sent without keys. An in-memory exporter stands in for Langfuse."""

import uuid
from collections.abc import Iterator
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient
from langfuse import Langfuse
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from app.agent import tracing
from app.agent.llm.adapters import AnthropicChat, OpenAICompatibleChat, from_openai
from app.agent.llm.errors import ProviderError
from app.agent.messages import Message, Turn
from app.agent.resolve import resolve_chain
from tests.agent_fakes import anthropic_answer, openai_answer
from tests.conftest import user_id_of
from tests.test_agent_chat import call, chat, import_note, use

QUESTION = "zebra-question about caching"
ANSWER = "pelican-answer is done"
NOTE_TEXT = "walrus-note-text for the tool result"
USAGE = {"input": 11, "output": 5}


class Exporter(InMemorySpanExporter):
    """Spans seen so far; ``flush`` makes the client export what it holds."""


@pytest.fixture
def spans(client: TestClient) -> Iterator[Exporter]:
    exporter = Exporter()
    langfuse = Langfuse(
        # The SDK shares one set of resources per public key: a new key per test, a new exporter.
        public_key=f"pk-test-{uuid.uuid4()}",
        secret_key="sk-test",
        base_url="http://127.0.0.1:9",
        span_exporter=exporter,
        mask=tracing._mask,
    )
    tracing.configure(langfuse)
    yield exporter
    tracing.configure(None)
    langfuse.shutdown()


def finished(exporter: Exporter) -> list[Any]:
    tracing._client.flush()
    return list(exporter.get_finished_spans())


def kind(span: Any) -> str:
    return str(span.attributes.get("langfuse.observation.type"))


def test_run_with_a_tool_is_traced_with_metadata_only(client: TestClient, spans: Exporter) -> None:
    import_note(client, "Walrus", NOTE_TEXT)
    use(
        client,
        Turn(text="", tool_calls=(call("search_notes", query="walrus"),), usage=USAGE),
        Turn(text=ANSWER, usage=USAGE),
    )
    assert chat(client, QUESTION).json()["reply"] == ANSWER
    done = finished(spans)
    assert sorted(kind(s) for s in done) == ["agent", "generation", "generation", "tool"]
    assert [s.name for s in done if kind(s) == "tool"] == ["search_notes"]
    run = next(s for s in done if kind(s) == "agent")
    assert run.attributes["user.id"] == str(user_id_of(client.app))
    generation = next(s for s in done if kind(s) == "generation")
    assert generation.attributes["langfuse.observation.model.name"] == "claude-sonnet-5-5"
    assert "input" in generation.attributes["langfuse.observation.usage_details"]
    # No content leaves the app: not the message, the answer, the tool input or its result.
    everything = " ".join(str(dict(s.attributes)) for s in done)
    for secret in (QUESTION, ANSWER, NOTE_TEXT, "walrus", "sk-test-0000"):
        assert secret not in everything
    assert not any(key.endswith((".input", ".output")) for s in done for key in s.attributes)


def test_provider_error_is_traced_with_its_category(client: TestClient, spans: Exporter) -> None:
    use(client, ProviderError("quota text sk-secret", "quota"))
    response = chat(client, QUESTION)
    assert response.status_code >= 400
    generation = next(s for s in finished(spans) if kind(s) == "generation")
    assert generation.attributes["langfuse.observation.level"] == "ERROR"
    assert generation.attributes["langfuse.observation.status_message"] == "quota"
    assert "sk-secret" not in str(dict(generation.attributes))


def test_standalone_complete_is_its_own_trace(client: TestClient, spans: Exporter) -> None:
    use(client, Turn(text="x", usage=USAGE))
    uid = user_id_of(client.app)
    with client.app.state.session_factory() as session:  # type: ignore[attr-defined]
        chain = resolve_chain(
            session,
            uid,
            client.app.state.box,  # type: ignore[attr-defined]
            client.app.state.llm_factory,  # type: ignore[attr-defined]
            "assistant",
        )
        chain.complete("sys", [Message(role="user", text=QUESTION)], [])
    done = finished(spans)
    assert [kind(s) for s in done] == ["generation"]
    assert done[0].attributes["user.id"] == str(uid)
    assert QUESTION not in str(dict(done[0].attributes))


def count_flushes(monkeypatch: pytest.MonkeyPatch, raises: bool = False) -> list[int]:
    flushes: list[int] = []

    def flush() -> None:
        flushes.append(1)
        if raises:
            raise RuntimeError("flush failed")

    monkeypatch.setattr(tracing._client, "flush", flush)
    return flushes


def test_vercel_flushes_once_after_an_agent_run(
    client: TestClient, spans: Exporter, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("VERCEL", "1")
    flushes = count_flushes(monkeypatch)
    import_note(client, "Walrus", NOTE_TEXT)
    use(
        client,
        Turn(text="", tool_calls=(call("search_notes", query="walrus"),), usage=USAGE),
        Turn(text=ANSWER, usage=USAGE),
    )
    assert chat(client, QUESTION).json()["reply"] == ANSWER
    assert len(flushes) == 1


def test_vercel_flushes_once_after_a_standalone_complete(
    client: TestClient, spans: Exporter, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("VERCEL", "1")
    flushes = count_flushes(monkeypatch)
    use(client, Turn(text="x", usage=USAGE))
    with client.app.state.session_factory() as session:  # type: ignore[attr-defined]
        chain = resolve_chain(
            session,
            user_id_of(client.app),
            client.app.state.box,  # type: ignore[attr-defined]
            client.app.state.llm_factory,  # type: ignore[attr-defined]
            "assistant",
        )
        chain.complete("sys", [Message(role="user", text=QUESTION)], [])
    assert len(flushes) == 1


def test_no_flush_without_vercel(
    client: TestClient, spans: Exporter, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("VERCEL", raising=False)
    flushes = count_flushes(monkeypatch)
    use(client, Turn(text=ANSWER, usage=USAGE))
    assert chat(client, QUESTION).json()["reply"] == ANSWER
    assert flushes == []


def test_a_failing_flush_does_not_change_the_answer(
    client: TestClient, spans: Exporter, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("VERCEL", "1")
    flushes = count_flushes(monkeypatch, raises=True)
    use(client, Turn(text=ANSWER, usage=USAGE))
    assert chat(client, QUESTION).json()["reply"] == ANSWER
    assert len(flushes) == 1


def test_a_failing_client_does_not_change_the_answer(client: TestClient) -> None:
    class Broken:
        def start_as_current_observation(self, **_: Any) -> Any:
            raise RuntimeError("langfuse is down")

    use(client, Turn(text=ANSWER))
    tracing.configure(Broken())
    try:
        assert chat(client, QUESTION).json()["reply"] == ANSWER
    finally:
        tracing.configure(None)


def test_no_client_without_both_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    assert tracing.from_env() is None
    monkeypatch.setenv("LANGFUSE_PUBLIC_KEY", "pk")
    assert tracing.from_env() is None
    monkeypatch.setenv("LANGFUSE_SECRET_KEY", "")
    assert tracing.from_env() is None


def test_mask_drops_text_and_keeps_allowed_metadata() -> None:
    assert tracing._mask(data={"agent_id": "assistant"}) == {"agent_id": "assistant"}
    assert tracing._mask(data="a prompt") is None
    assert tracing._mask(data={"prompt": "x"}) is None


# --- Turn.usage ---------------------------------------------------------------------------


def with_usage(response: Any, **counts: int) -> Any:
    response.usage = SimpleNamespace(**counts)
    return response


def test_anthropic_usage_is_summed_over_paused_turns() -> None:
    paused = with_usage(anthropic_answer("a"), input_tokens=10, output_tokens=2)
    paused.stop_reason = "pause_turn"
    final = with_usage(
        anthropic_answer("b"), input_tokens=7, output_tokens=3, cache_read_input_tokens=4
    )
    answers = iter([paused, final])
    client = SimpleNamespace(messages=SimpleNamespace(create=lambda **_: next(answers)))
    turn = AnthropicChat(client, "claude-x", {}).complete(
        "sys", [Message(role="user", text="hi")], []
    )
    assert turn.usage == {"input": 17, "output": 5, "cache_read_input_tokens": 4}


def test_openai_usage_and_missing_usage() -> None:
    answer = with_usage(openai_answer("a"), prompt_tokens=9, completion_tokens=4)
    client = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=lambda **_: answer))
    )
    turn = OpenAICompatibleChat(client, "m", {}).complete("s", [Message(role="user", text="q")], [])
    assert turn.usage == {"input": 9, "output": 4}
    assert from_openai(openai_answer("a")).usage == {}
