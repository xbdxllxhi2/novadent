"""What travels: the same names and shapes as the frontend's `domain/**/*.model.ts`."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    StringConstraints,
)
from pydantic.alias_generators import to_camel

from .permissions import PERMISSIONS


def _iso(value: datetime) -> str:
    """Exactly what `Date.toISOString()` writes: the frontend compares instants as text."""
    return value.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _fdi(n: int) -> int:
    quadrant, position = divmod(n, 10)
    if not (1 <= quadrant <= 8 and 1 <= position <= (8 if quadrant <= 4 else 5)):
        raise ValueError("not an FDI tooth number")
    return n


def _permission(p: str) -> str:
    if p not in PERMISSIONS:
        raise ValueError("unknown permission")
    return p


Instant = Annotated[AwareDatetime, PlainSerializer(_iso, return_type=str)]
Tooth = Annotated[int, AfterValidator(_fdi)]
Permission = Annotated[str, AfterValidator(_permission)]
# Whole MRU, and small enough for a 32 bit column.
Amount = Annotated[int, Field(strict=True, ge=0, le=1_000_000_000)]
Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
Prose = Annotated[str, StringConstraints(strip_whitespace=True, max_length=20_000)]
Phone = Annotated[str, StringConstraints(pattern=r"^\+222[0-9]{8}$")]
Id = Annotated[str, StringConstraints(min_length=1, max_length=36)]
Specialty = Literal["general", "perio", "ortho"]


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


# ---- staff


class ClinicSettings(Model):
    id: Literal["clinic"] = "clinic"
    name: Line
    address: Line
    phone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]
    consultation_fee: Amount
    currency: Literal["MRU"] = "MRU"


class Doctor(Model):
    """A doctor as everyone sees them: `id` is their account's."""

    id: str
    name_latin: str
    name_arabic: str
    specialties: list[Specialty]
    active: bool


class RoleInput(Model):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    permissions: list[Permission]


class Role(Model):
    id: str
    name: str
    built_in: bool
    locked: bool
    permissions: list[str]


class User(Model):
    id: str
    username: str
    display_name: str
    role_id: str
    name_arabic: str
    specialties: list[Specialty]
    active: bool


class UserInput(Model):
    username: str
    display_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    role_id: Id
    active: bool
    password: Annotated[str, StringConstraints(max_length=200)] | None = None
    name_arabic: Name = ""
    specialties: list[Specialty] = []


class Credentials(Model):
    username: Annotated[str, StringConstraints(max_length=100)]
    password: Annotated[str, StringConstraints(max_length=200)]


class Session(Model):
    user: User
    role: Role
    permissions: list[str]
    doctor_id: str | None


# ---- patients


class MedicalAlert(Model):
    id: Id
    kind: Literal["allergy", "condition", "medication"]
    label: Label
    severity: Literal["info", "warn", "danger"]


class PatientInput(Model):
    first_name_latin: Name
    last_name_latin: Name
    first_name_arabic: Name
    last_name_arabic: Name
    gender: Literal["M", "F"]
    birth_date: date | None
    phone: Phone
    phone2: Phone | None
    address: Line | None
    profession: Annotated[str, StringConstraints(max_length=120)] | None
    alerts: list[MedicalAlert]
    notes: Prose


class Patient(PatientInput):
    id: str
    file_number: str
    archived: bool
    created_at: Instant
    updated_at: Instant


class Ids(Model):
    ids: Annotated[list[Id], Field(max_length=5000)]


class Archived(Model):
    archived: bool


# ---- fiches


class GeneralSheet(Model):
    kind: Literal["general"] = "general"
    medical_history: Prose = ""
    dental_history: Prose = ""
    exam: Prose = ""
    diagnosis: Prose = ""
    plan: Prose = ""


class PerioSheet(Model):
    kind: Literal["perio"] = "perio"
    medical_history: Prose = ""
    smoker: bool = False
    brushing_per_day: float | None = None
    plaque_index: float | None = None
    bleeding_index: float | None = None
    pockets: Prose = ""
    mobility: Prose = ""
    recession: Prose = ""
    diagnosis: Prose = ""
    plan: Prose = ""


class OrthoSheet(Model):
    kind: Literal["ortho"] = "ortho"
    medical_history: Prose = ""
    habits: Prose = ""
    angle_class: Literal["I", "II", "III"] | None = None
    overjet: float | None = None
    overbite: float | None = None
    crowding: Prose = ""
    midline: Prose = ""
    diagnosis: Prose = ""
    appliance: Prose = ""
    duration_months: float | None = None
    plan: Prose = ""


Sheet = Annotated[GeneralSheet | PerioSheet | OrthoSheet, Field(discriminator="kind")]
EMPTY_SHEETS = {"general": GeneralSheet, "perio": PerioSheet, "ortho": OrthoSheet}


class DossierInput(Model):
    patient_id: Id
    specialty: Specialty
    doctor_id: Id
    reason: Prose


class Dossier(DossierInput):
    id: str
    sheet: Sheet
    created_at: Instant
    updated_at: Instant


# ---- consultations


class ActInput(Model):
    id: Annotated[str, StringConstraints(max_length=36)]
    tooth: Tooth | None
    label: Label


class PaymentInput(Model):
    amount: Annotated[Amount, Field(gt=0)]
    method: Literal["cash", "bankily", "masrvi", "sedad", "bank-transfer", "other"]
    method_detail: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] | None


class Payment(PaymentInput):
    id: str
    number: str
    at: Instant
    received_by: str
    consultation_fee: int | None
    treatment_amount: int | None
    paid_before: int


class ConsultationInput(Model):
    patient_id: Id
    dossier_id: Id | None
    doctor_id: Id
    reason: Prose
    consultation_fee: Amount | None


class Consultation(ConsultationInput):
    id: str
    specialty: Specialty | None
    arrived_at: Instant
    started_at: Instant | None
    finished_at: Instant | None
    status: Literal["waiting", "in-progress", "done", "cancelled"]
    acts: list[ActInput]
    notes: str
    prescription: str
    treatment_amount: int | None
    paid: int
    payments: list[Payment]
    created_by: str


class StartInput(Model):
    dossier_id: Id | None


class ClinicalPatch(Model):
    acts: list[ActInput] | None = None
    notes: Prose | None = None
    prescription: Prose | None = None


class AmountInput(Model):
    amount: Amount


# ---- appointments


class AppointmentInput(Model):
    patient_id: Id
    doctor_id: Id
    starts_at: Instant
    reason: Prose


class Appointment(AppointmentInput):
    id: str
    status: Literal["planned", "honored", "cancelled"]
    consultation_id: str | None
    created_by: str
    created_at: Instant


class HonoredInput(Model):
    consultation_id: Id


# ---- chart and documents


class ChartEntryInput(Model):
    patient_id: Id
    tooth_fdi: Tooth
    surfaces: list[Literal["M", "D", "O", "B", "L"]]
    condition: Literal[
        "missing",
        "implant",
        "crown",
        "root-canal",
        "extraction-planned",
        "caries",
        "fracture",
        "bridge-pontic",
        "veneer",
        "filling",
        "sealant",
        "impacted",
        "mobility",
    ]
    status: Literal["existing", "planned", "completed"]
    note: Prose | None


class ChartEntry(ChartEntryInput):
    id: str
    doctor_id: str | None
    recorded_at: Instant
    voided: bool


class AttachmentInput(Model):
    patient_id: Id
    kind: Literal["xray", "photo", "document"]
    file_name: Annotated[str, StringConstraints(min_length=1, max_length=255)]
    mime_type: Annotated[str, StringConstraints(max_length=120)]
    note: Prose | None
    tooth_fdi: Tooth | None


class Attachment(AttachmentInput):
    id: str
    size: int
    uploaded_by: str
    created_at: Instant
