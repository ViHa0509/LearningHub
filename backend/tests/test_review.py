"""Spec: review-queue - Review topics, Mark a review, Reviews are kept in backups, journal."""

from datetime import datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import Lesson, NodeReview
from app.routes.review import INTERVALS_DAYS, next_review
from tests.conftest import user_id_of
from tests.test_data_backup import download, restore
from tests.test_journal import NOW, add_lesson, add_note, at_day
from tests.test_journal import get as journal

HTTP = "backend/http"
CSS = "frontend/css"


def review(client: TestClient) -> dict[str, Any]:
    client.app.state.clock = lambda: NOW  # type: ignore[attr-defined]
    response = client.get("/api/review")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def put_row(client: TestClient, node: str, step: int, due: datetime) -> None:
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        db.add(
            NodeReview(
                user_id=user_id_of(client.app),
                node_id=node,
                step=step,
                due_at=due,
                last_reviewed_at=NOW - timedelta(days=1),
            )
        )
        db.commit()


def mark(client: TestClient, node: str, result: str = "remembered") -> Any:
    client.app.state.clock = lambda: NOW  # type: ignore[attr-defined]
    return client.post(f"/api/review/{node}", json={"result": result})


def rows(client: TestClient) -> list[NodeReview]:
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        return list(db.scalars(select(NodeReview)))


def test_next_review_intervals() -> None:
    assert INTERVALS_DAYS == (1, 3, 7, 21, 60)
    steps = []
    step = 0
    for _ in range(6):
        step, due = next_review(step, "remembered", NOW)
        steps.append((step, (due - NOW).days))
    assert steps == [(1, 3), (2, 7), (3, 21), (4, 60), (4, 60), (4, 60)]
    assert next_review(3, "forgot", NOW) == (0, NOW + timedelta(days=1))


# Scenario: A new note makes a topic
def test_a_note_makes_a_due_topic(client: TestClient) -> None:
    add_note(client, at_day(2), node_id=HTTP)
    body = review(client)
    assert [t["node_id"] for t in body["due"]] == [HTTP]
    topic = body["due"][0]
    assert topic["title"] == "HTTP and HTTPS" and topic["last_reviewed_at"] is None
    assert topic["note_count"] == 1 and topic["has_lesson"] is False
    assert client.get("/api/review/count").json() == {"due": 1}


def test_archived_note_and_unknown_node_are_not_topics(client: TestClient) -> None:
    add_note(client, at_day(5), node_id=HTTP, archived_at=at_day(1))
    add_note(client, at_day(5), node_id="backend/nope")
    add_lesson(client, at_day(5), node="gone/node")
    assert review(client) == {"due": [], "upcoming": []}


# Scenario: Not yet due
def test_a_lesson_written_today_is_upcoming(client: TestClient) -> None:
    add_lesson(client, NOW - timedelta(hours=1), node=CSS)
    body = review(client)
    assert body["due"] == []
    assert [t["node_id"] for t in body["upcoming"]] == [CSS]
    assert body["upcoming"][0]["due_at"].startswith("2026-12-10")
    assert client.get("/api/review/count").json() == {"due": 0}


def test_due_is_oldest_first_and_per_user(client: TestClient, second_client: TestClient) -> None:
    add_note(client, at_day(3), node_id=HTTP)
    add_lesson(client, at_day(6), node=CSS)
    assert [t["node_id"] for t in review(client)["due"]] == [CSS, HTTP]
    assert review(second_client) == {"due": [], "upcoming": []}
    assert mark(second_client, HTTP).status_code == 404


# Scenario: Remembered
def test_remembered_from_step_one_waits_seven_days(client: TestClient) -> None:
    add_note(client, at_day(9), node_id=HTTP)
    put_row(client, HTTP, 1, NOW - timedelta(hours=1))
    response = mark(client, HTTP)
    assert response.status_code == 200, response.text
    assert response.json()["step"] == 2
    assert rows(client)[0].due_at == NOW + timedelta(days=7)


def test_remembered_after_one_review_is_due_in_three_days(client: TestClient) -> None:
    add_note(client, at_day(9), node_id=HTTP)
    assert mark(client, HTTP).status_code == 200  # first review: step 0 -> 1 (3 days)
    row = rows(client)[0]
    assert (row.step, row.due_at, row.last_reviewed_at) == (1, NOW + timedelta(days=3), NOW)
    assert review(client)["due"] == []


# Scenario: Forgot
def test_forgot_goes_back_to_one_day(client: TestClient) -> None:
    add_note(client, at_day(40), node_id=HTTP)
    put_row(client, HTTP, 3, NOW - timedelta(hours=1))
    body = mark(client, HTTP, "forgot").json()
    assert body["step"] == 0
    assert rows(client)[0].due_at == NOW + timedelta(days=1)


# Scenario: Not the user's topic
def test_not_a_topic_is_404_and_stores_nothing(client: TestClient) -> None:
    assert mark(client, HTTP).status_code == 404
    assert mark(client, "backend/nope").status_code == 404
    assert rows(client) == []


def test_bad_result_is_422_and_header_is_required(client: TestClient) -> None:
    add_note(client, at_day(2), node_id=HTTP)
    assert mark(client, HTTP, "maybe").status_code == 422
    assert (
        client.post(
            f"/api/review/{HTTP}", json={"result": "forgot"}, headers={"X-LearningHub": ""}
        ).status_code
        == 403
    )
    assert rows(client) == []


def test_review_routes_need_a_session(client: TestClient) -> None:
    client.cookies.clear()
    assert client.get("/api/review").status_code == 401
    assert client.get("/api/review/count").status_code == 401


# Scenario: Backup and restore
def test_backup_and_restore_keep_the_schedule(client: TestClient) -> None:
    add_note(client, at_day(9), node_id=HTTP)
    assert mark(client, HTTP).status_code == 200
    before = rows(client)[0]
    data = download(client)
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        for r in db.scalars(select(NodeReview)):
            db.delete(r)
        db.add(Lesson(user_id=user_id_of(client.app), node_id=CSS, body="b", source="user"))
        db.commit()
    assert restore(client, data).status_code == 200
    after = rows(client)
    assert [(r.node_id, r.step, r.due_at, r.last_reviewed_at) for r in after] == [
        (HTTP, before.step, before.due_at, before.last_reviewed_at)
    ]


# Scenario: A review shows in the journal
def test_review_shows_in_the_journal(client: TestClient) -> None:
    add_note(client, at_day(9), node_id=HTTP)
    assert mark(client, HTTP).status_code == 200
    today = journal(client)["days"][0]
    reviews = [i for i in today["items"] if i["kind"] == "review"]
    assert reviews == [
        {
            "kind": "review",
            "title": "Reviewed HTTP and HTTPS",
            "href": f"#/lesson/{HTTP}",
            "at": reviews[0]["at"],
        }
    ]
    assert today["count"] == len(today["items"])


def test_only_the_users_reviews_are_in_the_journal(
    client: TestClient, second_client: TestClient
) -> None:
    put_row(client, HTTP, 1, NOW)
    assert journal(second_client)["days"] == []
