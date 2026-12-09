"""Spec: agent-chat - Suggest what to learn next."""

import json
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.agent.tools import AgentTools
from tests.conftest import user_id_of
from tests.test_agent_chat import import_note
from tests.test_linking import link


@pytest.fixture
def session(client: TestClient) -> Iterator[Session]:
    with client.app.state.session_factory() as s:  # type: ignore[attr-defined]
        yield s


@pytest.fixture
def tools(client: TestClient, session: Session) -> AgentTools:
    return AgentTools(
        session,
        client.app.state.catalog,  # type: ignore[attr-defined]
        user_id=user_id_of(client.app),
    )


def suggest(tools: AgentTools, **args: Any) -> tuple[dict[str, Any], str]:
    outcome = tools.run("suggest_next", args)
    return json.loads(outcome.result), outcome.summary


# Scenario: Builds on a learned topic
def test_children_of_a_learned_topic_come_first(client: TestClient, tools: AgentTools) -> None:
    client.put("/api/lessons/backend/caching", json={"body": "Mine."})
    data, summary = suggest(tools, domain="backend")
    first = data["suggestions"][:2]
    assert [s["node_id"] for s in first] == ["backend/redis", "backend/http-caching"]
    assert first[0]["reason"] == "Builds on Caching, which you have learned"
    assert first[0]["parent"] == "backend/caching"
    assert data["learned"] == 1 and data["total"] == 25 and len(data["suggestions"]) == 5
    assert summary == "Suggested 5 next topics for Backend"
    # Then main topics not started (in roadmap order), never the started "caching" one.
    ids = [s["node_id"] for s in data["suggestions"]]
    assert ids[2:] == ["backend/internet", "backend/language", "backend/apis"]
    assert data["suggestions"][2]["reason"] == "Next main topic of the roadmap"


def test_a_note_counts_as_learned_and_archived_does_not(
    client: TestClient, tools: AgentTools
) -> None:
    note = import_note(client, "a", "x")
    link(client, note, "backend/caching")
    data, _ = suggest(tools, domain="backend")
    assert data["suggestions"][0]["node_id"] == "backend/redis"
    client.patch(f"/api/notes/{note}", json={"archived": True})
    data, _ = suggest(tools, domain="backend")
    assert data["learned"] == 0


# Scenario: Nothing learned yet
def test_nothing_learned_starts_at_the_first_main_topic(tools: AgentTools) -> None:
    data, _ = suggest(tools, domain="devops")
    assert data["learned"] == 0
    assert data["suggestions"][0]["node_id"] == "devops/linux"
    assert data["suggestions"][0]["reason"] == "Next main topic of the roadmap"


def test_a_child_learned_starts_its_main_topic(client: TestClient, tools: AgentTools) -> None:
    client.put("/api/lessons/backend/redis", json={"body": "Mine."})
    data, _ = suggest(tools, domain="backend", limit=1)
    # "caching" is started by its child, so the next main topic is "internet".
    assert [s["node_id"] for s in data["suggestions"]] == ["backend/internet"]


# Scenario: Everything learned
def test_everything_learned_gives_no_suggestions(client: TestClient, tools: AgentTools) -> None:
    for node in client.app.state.catalog.domain("devops").nodes:  # type: ignore[attr-defined]
        client.put(f"/api/lessons/devops/{node.id}", json={"body": "x"})
    data, summary = suggest(tools, domain="devops")
    assert data["suggestions"] == [] and data["learned"] == data["total"]
    assert summary == "Every topic of DevOps is learned"


# Scenario: Only the user's own progress
def test_other_users_progress_does_not_count(second_client: TestClient, tools: AgentTools) -> None:
    second_client.put("/api/lessons/backend/caching", json={"body": "Theirs."})
    data, _ = suggest(tools, domain="backend")
    assert data["learned"] == 0
    assert data["suggestions"][0]["node_id"] == "backend/internet"


def test_unknown_domain_and_bad_limit(tools: AgentTools) -> None:
    outcome = tools.run("suggest_next", {"domain": "mobile"})
    assert "unknown domain 'mobile'; domains are:" in json.loads(outcome.result)["error"]
    for limit in (0, 11, "3", True):
        error = json.loads(tools.run("suggest_next", {"domain": "backend", "limit": limit}).result)
        assert "limit" in error["error"]
    data, _ = suggest(tools, domain="backend", limit=10)
    assert len(data["suggestions"]) == 10
