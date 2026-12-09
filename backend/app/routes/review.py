"""Spaced review: every roadmap node with a lesson or a linked note is a topic (fixed intervals)."""

from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.auth.current import CurrentUser, DbDep
from app.db import Lesson, NodeReview, Note
from app.learning.catalog import UserCatalog
from app.routes.guard import require_app_header

router = APIRouter(prefix="/api/review", tags=["review"])

INTERVALS_DAYS = (1, 3, 7, 21, 60)
UPCOMING_LIMIT = 20


def next_review(
    step: int, result: Literal["remembered", "forgot"], now: datetime
) -> tuple[int, datetime]:
    """The new step and due date after a review made at ``now``."""
    new = min(step + 1, len(INTERVALS_DAYS) - 1) if result == "remembered" else 0
    return new, now + timedelta(days=INTERVALS_DAYS[new])


class Topic(BaseModel):
    node_id: str
    title: str
    domain_title: str
    due_at: datetime
    step: int
    last_reviewed_at: datetime | None
    note_count: int
    has_lesson: bool


class ReviewOut(BaseModel):
    due: list[Topic]
    upcoming: list[Topic]


class CountOut(BaseModel):
    due: int


class MarkIn(BaseModel):
    result: Literal["remembered", "forgot"]


def _topics(db: DbDep, user: CurrentUser, catalog: UserCatalog) -> dict[str, Topic]:
    first: dict[str, datetime] = {}
    notes: dict[str, int] = {}
    lessons: set[str] = set()
    for node_id, created in db.execute(
        select(Note.node_id, Note.created_at).where(
            Note.user_id == user.id, Note.archived_at.is_(None), Note.node_id.is_not(None)
        )
    ):
        assert node_id is not None
        notes[node_id] = notes.get(node_id, 0) + 1
        first[node_id] = min(created, first.get(node_id, created))
    for node_id, updated in db.execute(
        select(Lesson.node_id, Lesson.updated_at).where(Lesson.user_id == user.id)
    ):
        lessons.add(node_id)
        first[node_id] = min(updated, first.get(node_id, updated))
    rows = {
        r.node_id: r for r in db.scalars(select(NodeReview).where(NodeReview.user_id == user.id))
    }
    out: dict[str, Topic] = {}
    for node_id, learned in first.items():
        node = catalog.node(node_id)
        domain = catalog.domain(node.domain) if node else None
        if node is None or domain is None:
            continue
        row = rows.get(node_id)
        out[node_id] = Topic(
            node_id=node_id,
            title=node.title,
            domain_title=domain.title,
            due_at=row.due_at if row else learned + timedelta(days=INTERVALS_DAYS[0]),
            step=row.step if row else 0,
            last_reviewed_at=row.last_reviewed_at if row else None,
            note_count=notes.get(node_id, 0),
            has_lesson=node_id in lessons,
        )
    return out


@router.get("", response_model=ReviewOut)
def review(request: Request, db: DbDep, user: CurrentUser, catalog: UserCatalog) -> ReviewOut:
    now = request.app.state.clock()
    ordered = sorted(_topics(db, user, catalog).values(), key=lambda t: t.due_at)
    return ReviewOut(
        due=[t for t in ordered if t.due_at <= now],
        upcoming=[t for t in ordered if t.due_at > now][:UPCOMING_LIMIT],
    )


@router.get("/count", response_model=CountOut)
def count(request: Request, db: DbDep, user: CurrentUser, catalog: UserCatalog) -> CountOut:
    now = request.app.state.clock()
    return CountOut(due=sum(t.due_at <= now for t in _topics(db, user, catalog).values()))


@router.post("/{domain}/{node}", response_model=Topic, dependencies=[Depends(require_app_header)])
def mark(
    domain: str,
    node: str,
    body: MarkIn,
    request: Request,
    db: DbDep,
    user: CurrentUser,
    catalog: UserCatalog,
) -> Topic:
    node_id = f"{domain}/{node}"
    topic = _topics(db, user, catalog).get(node_id)
    if topic is None:
        raise HTTPException(status_code=404, detail="not a review topic")
    now = request.app.state.clock()
    step, due = next_review(topic.step, body.result, now)
    values = {"step": step, "due_at": due, "last_reviewed_at": now}
    db.execute(
        insert(NodeReview)
        .values(user_id=user.id, node_id=node_id, **values)
        .on_conflict_do_update(index_elements=["user_id", "node_id"], set_=values)
    )
    db.commit()
    return topic.model_copy(update=values)
