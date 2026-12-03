"""Each test gets its own database, built by the real migrations, and real sign-ins."""

import os
from collections.abc import Callable, Iterator
from pathlib import Path

import pytest

PASSWORD = "motdepasse0"
os.environ.update(
    NOVADENT_JWT_SECRET="tests-only-secret-of-more-than-32-characters",
    NOVADENT_FIRST_PASSWORD=PASSWORD,
    NOVADENT_SECURE_COOKIE="false",
)

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from novadent import security  # noqa: E402
from novadent.config import get_settings  # noqa: E402
from novadent.db import get_engine  # noqa: E402
from novadent.main import app  # noqa: E402

ROOT = Path(__file__).parents[1]

SignIn = Callable[..., TestClient]


@pytest.fixture
def sign_in(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[SignIn]:
    """`sign_in("docteur")` is a separate browser, signed in as that user."""
    # NOVADENT_TEST_DATABASE_URL runs the same suite on an empty Postgres database.
    url = os.environ.get("NOVADENT_TEST_DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setenv("NOVADENT_DATABASE_URL", url)
    monkeypatch.setenv("NOVADENT_FILES_DIR", str(tmp_path / "files"))
    get_settings.cache_clear()
    get_engine.cache_clear()
    security.attempts = security.LoginAttempts()
    monkeypatch.setattr("novadent.routers.session.attempts", security.attempts)
    alembic = Config(str(ROOT / "alembic.ini"))
    command.upgrade(alembic, "head")

    def open_browser(username: str | None = None, password: str = PASSWORD) -> TestClient:
        client = TestClient(app)
        if username:
            r = client.post("/api/session", json={"username": username, "password": password})
            assert r.status_code == 200, r.text
        return client

    with TestClient(app):  # runs the start-up seed
        yield open_browser
    get_engine().dispose()
    if "NOVADENT_TEST_DATABASE_URL" in os.environ:
        command.downgrade(alembic, "base")


@pytest.fixture
def doctor(sign_in: SignIn) -> TestClient:
    return sign_in("docteur")


@pytest.fixture
def desk(sign_in: SignIn) -> TestClient:
    return sign_in("secretaire")


def ok(response) -> dict:
    assert response.is_success, f"{response.status_code} {response.text}"
    return response.json()


def refused(response, code: str) -> dict:
    assert response.is_error, response.text
    body = response.json()
    assert body["code"] == code, body
    return body["params"]


def patient_input(**changes) -> dict:
    return {
        "firstNameLatin": "Élodie",
        "lastNameLatin": "Diallo",
        "firstNameArabic": "أحمد",
        "lastNameArabic": "سالكة",
        "gender": "F",
        "birthDate": "1990-01-02",
        "phone": "+22233445566",
        "phone2": None,
        "address": None,
        "profession": None,
        "alerts": [],
        "notes": "",
    } | changes


def doctor_id(client: TestClient) -> str:
    return ok(client.get("/api/doctors"))[0]["id"]


def visit_of(desk: TestClient, patient_id: str, fee: int | None = 500, **changes) -> dict:
    body = {
        "patientId": patient_id,
        "dossierId": None,
        "doctorId": doctor_id(desk),
        "reason": "Douleur",
        "consultationFee": fee,
    } | changes
    return ok(desk.post("/api/consultations", json=body))
