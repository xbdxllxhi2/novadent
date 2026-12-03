"""Visits: waiting -> in-progress -> done, or cancelled by the desk. Two amounts, two owners."""

from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import AwareDatetime
from sqlalchemy import func, or_, select

from .. import models, schemas
from ..db import Db, now
from ..errors import ApiError
from ..policy import require_doctor, require_history, require_own, show_consultation
from ..records import find, next_number
from ..security import Current, Session

router = APIRouter(prefix="/consultations", tags=["consultations"])

SAME_VISIT = timedelta(hours=12)


def _total(c: models.Consultation) -> int:
    return (c.consultation_fee or 0) + (c.treatment_amount or 0)


def _own(session: Session, db: Db, id: str, permission: str) -> models.Consultation:
    """A visit the reader may work on: their own."""
    session.require(permission)
    c = find(db, models.Consultation, id, lock=True)
    require_own(session, permission, c.doctor_id)
    return c


def _expect(c: models.Consultation, status: str) -> None:
    if c.status != status:
        raise ApiError("conflict", status=c.status)


def _not_cancelled(c: models.Consultation) -> None:
    if c.status == "cancelled":
        raise ApiError("conflict", status=c.status)


def _dossier_of(db: Db, id: str, patient_id: str) -> models.Dossier:
    dossier = find(db, models.Dossier, id)
    if dossier.patient_id != patient_id:
        raise ApiError("validation", field="dossierId")
    return dossier


@router.get("")
def search(
    session: Current,
    db: Db,
    start: Annotated[AwareDatetime | None, Query(alias="from")] = None,
    end: Annotated[AwareDatetime | None, Query(alias="to")] = None,
    payment: Literal["outstanding", "paid"] | None = None,
    patient_id: Annotated[str | None, Query(alias="patientId")] = None,
    dossier_id: Annotated[str | None, Query(alias="dossierId")] = None,
    doctor_id: Annotated[str | None, Query(alias="doctorId")] = None,
) -> list[schemas.Consultation]:
    require_history(session, scoped=bool(patient_id or dossier_id), start=start, now=now())
    c = models.Consultation
    query = select(c).order_by(c.arrived_at.desc())
    if start:
        query = query.where(c.arrived_at >= start)
    if end:
        query = query.where(c.arrived_at < end)
    if patient_id:
        query = query.where(c.patient_id == patient_id)
    if dossier_id:
        query = query.where(c.dossier_id == dossier_id)
    if doctor_id:
        query = query.where(c.doctor_id == doctor_id)
    if payment:
        # A cancelled visit, or one without any amount yet, is neither owed nor settled.
        total = func.coalesce(c.consultation_fee, 0) + func.coalesce(c.treatment_amount, 0)
        paid = (
            select(func.coalesce(func.sum(models.Payment.amount), 0))
            .where(models.Payment.consultation_id == c.id)
            .scalar_subquery()
        )
        query = query.where(
            c.status != "cancelled",
            or_(c.consultation_fee.is_not(None), c.treatment_amount.is_not(None)),
            paid >= total if payment == "paid" else paid < total,
        )
    return [show_consultation(session, row) for row in db.scalars(query)]


@router.get("/{id}")
def get(id: str, session: Current, db: Db) -> schemas.Consultation:
    session.require("consultation.read")
    return show_consultation(session, find(db, models.Consultation, id))


@router.post("", status_code=201)
def register(body: schemas.ConsultationInput, session: Current, db: Db) -> schemas.Consultation:
    session.require("consultation.register")
    if body.consultation_fee is not None:
        session.require("fee.write")
    # Locked so that two desks cannot register the same patient at once.
    find(db, models.Patient, body.patient_id, lock=True)
    dossier = _dossier_of(db, body.dossier_id, body.patient_id) if body.dossier_id else None
    require_doctor(db, body.doctor_id)
    c = models.Consultation
    waiting = select(c.id).where(
        c.patient_id == body.patient_id,
        c.arrived_at > now() - SAME_VISIT,
        c.status.in_(["waiting", "in-progress"]),
    )
    if db.scalar(waiting.limit(1)):
        raise ApiError("conflict", reason="alreadyWaiting")
    visit = c(
        **body.model_dump(),
        specialty=dossier.specialty if dossier else None,
        status="waiting",
        acts=[],
        created_by=session.user.id,
    )
    db.add(visit)
    db.flush()
    return show_consultation(session, visit)


@router.post("/{id}/start")
def start(id: str, body: schemas.StartInput, session: Current, db: Db) -> schemas.Consultation:
    c = _own(session, db, id, "consultation.write")
    _expect(c, "waiting")
    chosen = body.dossier_id or c.dossier_id
    if not chosen:
        raise ApiError("validation", field="dossierId")
    dossier = _dossier_of(db, chosen, c.patient_id)
    c.status, c.started_at = "in-progress", now()
    c.dossier_id, c.specialty = dossier.id, dossier.specialty
    return show_consultation(session, c)


@router.post("/{id}/finish")
def finish(id: str, session: Current, db: Db) -> schemas.Consultation:
    c = _own(session, db, id, "consultation.write")
    _expect(c, "in-progress")
    c.status, c.finished_at = "done", now()
    return show_consultation(session, c)


@router.post("/{id}/cancel")
def cancel(id: str, session: Current, db: Db) -> schemas.Consultation:
    session.require("consultation.cancel")
    c = find(db, models.Consultation, id, lock=True)
    _expect(c, "waiting")
    c.status = "cancelled"
    return show_consultation(session, c)


@router.patch("/{id}/clinical")
def update_clinical(
    id: str, body: schemas.ClinicalPatch, session: Current, db: Db
) -> schemas.Consultation:
    c = _own(session, db, id, "consultation.write")
    _not_cancelled(c)
    if body.prescription is not None and body.prescription != c.prescription:
        session.require("prescription.write")
        c.prescription = body.prescription
    if body.acts is not None:
        c.acts = [a.model_dump() | {"id": a.id or models.new_id()} for a in body.acts]
    if body.notes is not None:
        c.notes = body.notes
    return show_consultation(session, c)


@router.put("/{id}/fee")
def set_fee(id: str, body: schemas.AmountInput, session: Current, db: Db) -> schemas.Consultation:
    session.require("fee.write")
    c = find(db, models.Consultation, id, lock=True)
    _not_cancelled(c)
    c.consultation_fee = body.amount
    if _total(c) < c.paid:
        raise ApiError("amountBelowPaid")
    return show_consultation(session, c)


@router.put("/{id}/treatment")
def set_treatment(
    id: str, body: schemas.AmountInput, session: Current, db: Db
) -> schemas.Consultation:
    c = _own(session, db, id, "treatment.price")
    _not_cancelled(c)
    c.treatment_amount = body.amount
    if _total(c) < c.paid:
        raise ApiError("amountBelowPaid")
    return show_consultation(session, c)


@router.post("/{id}/payments", status_code=201)
def pay(id: str, body: schemas.PaymentInput, session: Current, db: Db) -> schemas.Consultation:
    session.require("payment.write")
    c = find(db, models.Consultation, id, lock=True)
    _not_cancelled(c)
    if c.consultation_fee is None and c.treatment_amount is None:
        raise ApiError("amountNotSet")
    detail = body.method_detail if body.method == "other" else None
    if body.method == "other" and not detail:
        raise ApiError("validation", field="methodDetail")
    paid = c.paid
    if paid + body.amount > _total(c):
        raise ApiError("paymentExceedsBalance")
    c.payments.append(
        models.Payment(
            number=next_number(db, "receipt", "R"),
            amount=body.amount,
            method=body.method,
            method_detail=detail,
            received_by=session.user.display_name,
            consultation_fee=c.consultation_fee,
            treatment_amount=c.treatment_amount,
            paid_before=paid,
        )
    )
    db.flush()
    return show_consultation(session, c)
