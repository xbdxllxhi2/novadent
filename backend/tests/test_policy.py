"""The rules of policy.py on hand-built accounts, without a database."""

import pytest

from novadent import models, policy
from novadent.errors import ApiError
from novadent.security import build_session


def account(*permissions: str, locked: bool = False, active: bool = True) -> models.User:
    role = models.Role(id="r", name="x", locked=locked, permissions=list(permissions))
    return models.User(id="u-" + "-".join(permissions), role=role, role_id="r", active=active)


def test_a_doctor_is_an_active_account_that_runs_consultations():
    assert policy.is_doctor(account("consultation.write"))
    assert policy.is_doctor(account(locked=True)), "the Owner holds every permission"
    assert not policy.is_doctor(account("consultation.read"))
    assert not policy.is_doctor(account("consultation.write", active=False))


def test_doctors_work_on_their_own_visits_only():
    me = build_session(account("consultation.write"))
    assert me.doctor_id == me.user.id
    assert policy.works_on(me, me.user.id)
    assert not policy.works_on(me, "someone-else")
    desk = build_session(account("chart.write"))
    assert desk.doctor_id is None
    assert policy.works_on(desk, None), "entries recorded by non-doctors are theirs alike"
    assert not policy.works_on(desk, me.user.id)
    with pytest.raises(ApiError):
        policy.require_own(desk, "chart.write", me.user.id)


def test_doctor_names():
    assert policy.doctor_name("Khadija Ba") == "Dr Khadija Ba"
    for titled in ("Docteur", "Dr. Ba", "Pr Sow", "Professeur Sow"):
        assert policy.doctor_name(titled) == titled
    assert policy.doctor_name("Drissa Ba") == "Dr Drissa Ba"


def test_past_visits_need_the_history_permission():
    from datetime import UTC, datetime, timedelta

    now = datetime.now(UTC)
    reader = build_session(account("consultation.read"))
    policy.require_history(reader, scoped=False, start=now - timedelta(hours=10), now=now)
    policy.require_history(reader, scoped=True, start=None, now=now)
    for start in (None, now - timedelta(days=3)):
        with pytest.raises(ApiError):
            policy.require_history(reader, scoped=False, start=start, now=now)
