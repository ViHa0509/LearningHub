"""Spec: learning-journal - activity from the user's own data, time zone days, streaks."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import select, update

from app.db import ExamAttempt, Lesson, Note, User
from tests.conftest import user_id_of
from tests.test_exams import answers, exam_with, set_clock, submit

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
NODE = "backend/caching"


def at_day(days_ago: int, hour: int = 10) -> datetime:
    return (NOW - timedelta(days=days_ago)).replace(hour=hour)


def add_note(client: TestClient, when: datetime, user: Any = None, **extra: Any) -> uuid.UUID:
    note_id = uuid.uuid4()
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        db.add(
            Note(
                id=note_id,
                user_id=user or user_id_of(client.app),
                title=extra.pop("title", "A note"),
                body_text="text",
                original_name="a.html",
                size_bytes=1,
                content_sha256=uuid.uuid4().hex + uuid.uuid4().hex,
                storage_key="k",
                created_at=when,
                **extra,
            )
        )
        db.commit()
    return note_id


def add_lesson(client: TestClient, when: datetime, node: str = NODE) -> None:
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        db.add(
            Lesson(
                user_id=user_id_of(client.app),
                node_id=node,
                body="b",
                source="user",
                updated_at=when,
            )
        )
        db.commit()


def get(client: TestClient) -> dict[str, Any]:
    client.app.state.clock = lambda: NOW  # type: ignore[attr-defined]
    response = client.get("/api/journal")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def test_requires_a_session(client: TestClient) -> None:
    client.cookies.clear()
    assert client.get("/api/journal").status_code == 401


# Scenario: Empty journal
def test_empty(client: TestClient) -> None:
    body = get(client)
    assert body["days"] == [] and body["current_streak"] == 0 and body["longest_streak"] == 0
    assert body["timezone"] == "UTC"


# Scenario: A day with mixed activity
def test_mixed_day(client: TestClient) -> None:
    note_id = add_note(client, at_day(0, 9), title="Redis")
    add_lesson(client, at_day(0, 11))
    (day,) = get(client)["days"]
    assert day["date"] == "2026-12-09" and day["count"] == 2
    lesson, note = day["items"]  # newest first
    assert (lesson["kind"], lesson["href"]) == ("lesson", f"#/lesson/{NODE}")
    assert lesson["title"] == "Caching"
    assert (note["kind"], note["title"], note["href"]) == ("note", "Redis", f"#/note/{note_id}")


def test_lesson_of_unknown_node_falls_back_to_id(client: TestClient) -> None:
    add_lesson(client, at_day(0), node="gone/node")
    assert get(client)["days"][0]["items"][0]["title"] == "gone/node"


def test_submitted_exam_counts_unsubmitted_does_not(client: TestClient) -> None:
    bank, exam = exam_with(client)
    set_clock(client, NOW)
    assert get(client)["days"] == []
    assert submit(client, exam["id"], answers(exam)).status_code == 200
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        attempt = db.scalars(select(ExamAttempt)).one()
        db.execute(update(ExamAttempt).values(submitted_at=at_day(1)))
        db.commit()
        score = attempt.score
    (day,) = get(client)["days"]
    (item,) = day["items"]
    assert day["date"] == "2026-12-08" and item["kind"] == "exam"
    assert item["title"] == f"{bank['title']}: {score}%"
    assert item["href"] == f"#/exam/{exam['id']}"


# Scenario: Archived notes are left out
def test_archived_note_left_out(client: TestClient) -> None:
    add_note(client, at_day(0), archived_at=at_day(0))
    assert get(client)["days"] == []


# Scenario: Another user's activity
def test_other_users_activity_left_out(client: TestClient, second_client: TestClient) -> None:
    other = user_id_of(client.app, "member@example.test")
    add_note(client, at_day(0), user=other)
    assert get(client)["days"] == []
    assert get(second_client)["days"][0]["count"] == 1


# Scenario: Late evening import
def test_time_zone_day_boundary(client: TestClient) -> None:
    with client.app.state.session_factory() as db:  # type: ignore[attr-defined]
        db.execute(update(User).where(User.role == "admin").values(timezone="Asia/Ho_Chi_Minh"))
        db.commit()
    add_note(client, datetime(2026, 12, 8, 16, 30, tzinfo=UTC))  # 23:30 on the 8th in Vietnam
    body = get(client)
    assert body["timezone"] == "Asia/Ho_Chi_Minh"
    assert [d["date"] for d in body["days"]] == ["2026-12-08"]


def test_unset_zone_groups_by_utc_day(client: TestClient) -> None:
    add_note(client, datetime(2026, 12, 8, 16, 30, tzinfo=UTC))
    assert get(client)["days"][0]["date"] == "2026-12-08"


# Scenario: Streak kept until today ends
def test_streak_kept_until_today_ends(client: TestClient) -> None:
    for ago in (1, 2, 3):
        add_note(client, at_day(ago))
    body = get(client)
    assert body["current_streak"] == 3 and body["longest_streak"] == 3
    assert [d["date"] for d in body["days"]] == ["2026-12-08", "2026-12-07", "2026-12-06"]


def test_streak_includes_today(client: TestClient) -> None:
    for ago in (0, 1):
        add_note(client, at_day(ago))
    assert get(client)["current_streak"] == 2


# Scenario: Streak broken
def test_streak_broken_keeps_longest(client: TestClient) -> None:
    for ago in (3, 4, 5, 6, 10):
        add_note(client, at_day(ago))
    body = get(client)
    assert body["current_streak"] == 0 and body["longest_streak"] == 4
