"""The learning journal: per-day activity from notes, lessons, reviews and submitted exams."""

from collections import defaultdict
from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel
from sqlalchemy import select

from app.auth.current import CurrentUser, DbDep
from app.db import ExamAttempt, Lesson, NodeReview, Note, QuestionBank
from app.learning.catalog import UserCatalog

router = APIRouter(prefix="/api/journal", tags=["journal"])

MAX_DAYS = 371


class JournalItem(BaseModel):
    kind: Literal["note", "lesson", "exam", "review"]
    title: str
    href: str
    at: datetime


class JournalDay(BaseModel):
    date: date
    count: int
    items: list[JournalItem]


class JournalOut(BaseModel):
    timezone: str
    days: list[JournalDay]
    current_streak: int
    longest_streak: int


def _zone(name: str | None) -> ZoneInfo:
    try:
        return ZoneInfo(name or "UTC")
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


@router.get("", response_model=JournalOut)
def journal(
    request: Request,
    db: DbDep,
    user: CurrentUser,
    catalog: UserCatalog,
    days: Annotated[int, Query(ge=1, le=MAX_DAYS)] = MAX_DAYS,
) -> JournalOut:
    zone = _zone(user.timezone)
    today = request.app.state.clock().astimezone(zone).date()
    first = today - timedelta(days=days - 1)
    since = datetime.combine(first, time.min, tzinfo=zone)

    found: list[JournalItem] = []
    for note in db.scalars(
        select(Note).where(
            Note.user_id == user.id, Note.archived_at.is_(None), Note.created_at >= since
        )
    ):
        found.append(
            JournalItem(kind="note", title=note.title, href=f"#/note/{note.id}", at=note.created_at)
        )
    for lesson in db.scalars(
        select(Lesson).where(Lesson.user_id == user.id, Lesson.updated_at >= since)
    ):
        node = catalog.node(lesson.node_id)
        found.append(
            JournalItem(
                kind="lesson",
                title=node.title if node else lesson.node_id,
                href=f"#/lesson/{lesson.node_id}",
                at=lesson.updated_at,
            )
        )
    for review in db.scalars(
        select(NodeReview).where(
            NodeReview.user_id == user.id, NodeReview.last_reviewed_at >= since
        )
    ):
        node = catalog.node(review.node_id)
        assert review.last_reviewed_at is not None
        found.append(
            JournalItem(
                kind="review",
                title=f"Reviewed {node.title if node else review.node_id}",
                href=f"#/lesson/{review.node_id}",
                at=review.last_reviewed_at,
            )
        )
    for attempt, bank in db.execute(
        select(ExamAttempt, QuestionBank)
        .join(QuestionBank, QuestionBank.id == ExamAttempt.bank_id)
        .where(
            ExamAttempt.user_id == user.id,
            ExamAttempt.submitted_at.is_not(None),
            ExamAttempt.submitted_at >= since,
        )
    ):
        assert attempt.submitted_at is not None
        found.append(
            JournalItem(
                kind="exam",
                title=f"{bank.title}: {attempt.score}%",
                href=f"#/exam/{attempt.id}",
                at=attempt.submitted_at,
            )
        )

    by_day: dict[date, list[JournalItem]] = defaultdict(list)
    for item in sorted(found, key=lambda i: i.at, reverse=True):
        day = item.at.astimezone(zone).date()
        if first <= day <= today:
            by_day[day].append(item)

    longest = run = 0
    for offset in range(days):
        run = run + 1 if first + timedelta(days=offset) in by_day else 0
        longest = max(longest, run)
    cursor = today if today in by_day else today - timedelta(days=1)
    current = 0
    while cursor in by_day:
        current += 1
        cursor -= timedelta(days=1)

    return JournalOut(
        timezone=zone.key,
        days=[
            JournalDay(date=d, count=len(items), items=items)
            for d, items in sorted(by_day.items(), reverse=True)
        ],
        current_streak=current,
        longest_streak=longest,
    )
