"""Tables. Only portable types: the same models run on SQLite today and on Postgres later."""

import uuid
from datetime import date, datetime

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, UtcDateTime, now


def new_id() -> str:
    return str(uuid.uuid4())


def _id() -> Mapped[str]:
    return mapped_column(String(36), primary_key=True, default=new_id)


def _ref(target: str, **kw) -> Mapped:
    return mapped_column(String(36), ForeignKey(target), **kw)


class ClinicSettings(Base):
    __tablename__ = "clinic_settings"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    address: Mapped[str] = mapped_column(String(300))
    phone: Mapped[str] = mapped_column(String(40))
    consultation_fee: Mapped[int]


class Counter(Base):
    """Gapless numbers (patient files, receipts): a database sequence would skip on rollback."""

    __tablename__ = "counter"
    name: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[int]


class Role(Base):
    __tablename__ = "role"
    id: Mapped[str] = _id()
    name: Mapped[str] = mapped_column(String(80))
    built_in: Mapped[bool] = mapped_column(default=False)
    locked: Mapped[bool] = mapped_column(default=False)
    permissions: Mapped[list[str]] = mapped_column(JSON)


class User(Base):
    __tablename__ = "staff_user"
    id: Mapped[str] = _id()
    username: Mapped[str] = mapped_column(String(30), unique=True)
    display_name: Mapped[str] = mapped_column(String(120))
    role_id: Mapped[str] = _ref("role.id")
    active: Mapped[bool]
    password_hash: Mapped[str] = mapped_column(String(200))
    # Only used while the role runs consultations, but kept if it stops (see policy.is_doctor).
    name_arabic: Mapped[str] = mapped_column(String(120), default="")
    specialties: Mapped[list[str]] = mapped_column(JSON, default=list)
    # Carried by every token; raising it signs the user out everywhere.
    token_version: Mapped[int] = mapped_column(default=0)
    role: Mapped[Role] = relationship(lazy="joined")


class Patient(Base):
    __tablename__ = "patient"
    id: Mapped[str] = _id()
    file_number: Mapped[str] = mapped_column(String(20), unique=True)
    first_name_latin: Mapped[str] = mapped_column(String(100))
    last_name_latin: Mapped[str] = mapped_column(String(100))
    first_name_arabic: Mapped[str] = mapped_column(String(100))
    last_name_arabic: Mapped[str] = mapped_column(String(100))
    # Both scripts, normalized (see text.py).
    search_name: Mapped[str] = mapped_column(String(420))
    gender: Mapped[str] = mapped_column(String(1))
    birth_date: Mapped[date | None]
    phone: Mapped[str] = mapped_column(String(20))
    phone2: Mapped[str | None] = mapped_column(String(20))
    address: Mapped[str | None] = mapped_column(String(300))
    profession: Mapped[str | None] = mapped_column(String(120))
    alerts: Mapped[list[dict]] = mapped_column(JSON)
    notes: Mapped[str] = mapped_column(Text)
    archived: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now, onupdate=now)


class Dossier(Base):
    __tablename__ = "dossier"
    id: Mapped[str] = _id()
    patient_id: Mapped[str] = _ref("patient.id", index=True)
    specialty: Mapped[str] = mapped_column(String(20))
    doctor_id: Mapped[str] = _ref("staff_user.id")
    reason: Mapped[str] = mapped_column(Text)
    sheet: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now, onupdate=now)


class Consultation(Base):
    __tablename__ = "consultation"
    __table_args__ = (
        CheckConstraint("consultation_fee >= 0", name="fee_not_negative"),
        CheckConstraint("treatment_amount >= 0", name="treatment_not_negative"),
    )
    id: Mapped[str] = _id()
    patient_id: Mapped[str] = _ref("patient.id", index=True)
    dossier_id: Mapped[str | None] = _ref("dossier.id", index=True)
    specialty: Mapped[str | None] = mapped_column(String(20))
    doctor_id: Mapped[str] = _ref("staff_user.id")
    arrived_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now, index=True)
    started_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    finished_at: Mapped[datetime | None] = mapped_column(UtcDateTime)
    status: Mapped[str] = mapped_column(String(20))
    reason: Mapped[str] = mapped_column(Text)
    acts: Mapped[list[dict]] = mapped_column(JSON)
    notes: Mapped[str] = mapped_column(Text, default="")
    prescription: Mapped[str] = mapped_column(Text, default="")
    consultation_fee: Mapped[int | None]
    treatment_amount: Mapped[int | None]
    created_by: Mapped[str] = _ref("staff_user.id")
    payments: Mapped[list["Payment"]] = relationship(lazy="selectin", order_by="Payment.number")

    @property
    def paid(self) -> int:
        return sum(p.amount for p in self.payments)


class Payment(Base):
    """Never changed once written: a reprinted receipt must say what the first one said."""

    __tablename__ = "payment"
    __table_args__ = (CheckConstraint("amount > 0", name="amount_positive"),)
    id: Mapped[str] = _id()
    consultation_id: Mapped[str] = _ref("consultation.id", index=True)
    number: Mapped[str] = mapped_column(String(20), unique=True)
    at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    amount: Mapped[int]
    method: Mapped[str] = mapped_column(String(20))
    method_detail: Mapped[str | None] = mapped_column(String(80))
    received_by: Mapped[str] = mapped_column(String(120))
    consultation_fee: Mapped[int | None]
    treatment_amount: Mapped[int | None]
    paid_before: Mapped[int]


class Appointment(Base):
    __tablename__ = "appointment"
    id: Mapped[str] = _id()
    patient_id: Mapped[str] = _ref("patient.id", index=True)
    doctor_id: Mapped[str] = _ref("staff_user.id")
    starts_at: Mapped[datetime] = mapped_column(UtcDateTime, index=True)
    reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="planned")
    consultation_id: Mapped[str | None] = _ref("consultation.id")
    created_by: Mapped[str] = _ref("staff_user.id")
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)


class ChartEntry(Base):
    """Append-only: a mistake is voided, never edited."""

    __tablename__ = "chart_entry"
    id: Mapped[str] = _id()
    patient_id: Mapped[str] = _ref("patient.id", index=True)
    tooth_fdi: Mapped[int]
    surfaces: Mapped[list[str]] = mapped_column(JSON)
    condition: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20))
    doctor_id: Mapped[str | None] = _ref("staff_user.id")
    recorded_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
    note: Mapped[str | None] = mapped_column(Text)
    voided: Mapped[bool] = mapped_column(default=False)


class Attachment(Base):
    """Metadata; the bytes are `files_dir/<id>`."""

    __tablename__ = "attachment"
    id: Mapped[str] = _id()
    patient_id: Mapped[str] = _ref("patient.id", index=True)
    kind: Mapped[str] = mapped_column(String(20))
    file_name: Mapped[str] = mapped_column(String(255))
    mime_type: Mapped[str] = mapped_column(String(120))
    size: Mapped[int]
    note: Mapped[str | None] = mapped_column(Text)
    tooth_fdi: Mapped[int | None]
    uploaded_by: Mapped[str] = _ref("staff_user.id")
    created_at: Mapped[datetime] = mapped_column(UtcDateTime, default=now)
