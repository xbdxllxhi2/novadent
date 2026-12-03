import re

from conftest import PASSWORD, ROOT, doctor_id, ok, patient_input, refused

from novadent import permissions, seed
from novadent.permissions import with_required


def user_input(role: dict, **changes) -> dict:
    return {
        "username": "khadija",
        "displayName": "Khadija Ba",
        "roleId": role["id"],
        "active": True,
        "password": "motdepasse1",
    } | changes


def roles(client) -> dict[str, dict]:
    return {r["name"]: r for r in ok(client.get("/api/roles"))}


def new_role(client, *wanted: str) -> dict:
    return ok(client.post("/api/roles", json={"name": "RH", "permissions": list(wanted)}))


def test_same_permissions_as_the_frontend():
    source = (ROOT.parent / "frontend/src/app/core/auth/permission.model.ts").read_text("utf-8")
    groups = source.split("PERMISSION_GROUPS = {")[1].split("} as const")[0]
    assert re.findall(r"'([a-z]+\.[a-z]+)'", groups) == permissions.PERMISSIONS
    block = source.split("REQUIRES: ")[1].split("= {")[1].split("\n};")[0]
    requires = {
        name: re.findall(r"'([^']+)'", needs)
        for name, needs in re.findall(r"'([^']+)': \[([^\]]*)\]", block)
    }
    assert requires == permissions.REQUIRES


def test_built_in_roles_are_complete_and_the_desk_sees_nothing_clinical():
    for role in (seed.DOCTOR, seed.RECEPTION):
        assert with_required(role) == set(role)
    assert "dossier.read" not in seed.RECEPTION
    assert "treatment.price" not in seed.RECEPTION


def test_signing_in_and_out(sign_in):
    browser = sign_in()
    assert browser.get("/api/session").json() is None
    refused(browser.get("/api/patients"), "unauthenticated")
    r = browser.post("/api/session", json={"username": " Docteur ", "password": PASSWORD})
    session = ok(r)
    assert session["role"]["name"] == "roles.owner"
    assert session["permissions"] == permissions.PERMISSIONS
    assert session["doctorId"] == doctor_id(browser)
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie
    # Exactly these: neither the password nor its hash ever leaves the server. (The text does
    # contain "password": it is part of the permission `user.password`.)
    allowed = {"id", "username", "displayName", "roleId", "nameArabic", "specialties", "active"}
    assert set(session["user"]) == allowed
    assert "argon2" not in r.text and PASSWORD not in r.text
    browser.delete("/api/session")
    assert browser.get("/api/session").json() is None


def test_wrong_passwords_get_one_answer_then_a_pause(sign_in):
    browser = sign_in()
    wrong = {"username": "docteur", "password": "x"}
    refused(browser.post("/api/session", json=wrong | {"username": "personne"}), "badCredentials")
    for _ in range(5):
        refused(browser.post("/api/session", json=wrong), "badCredentials")
    right = {"username": "docteur", "password": PASSWORD}
    refused(browser.post("/api/session", json=right), "tooManyAttempts")


def test_a_forged_token_or_another_site_is_refused(sign_in, doctor):
    forged = sign_in()
    forged.cookies.set("novadent_token", "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0.", path="/api")
    refused(forged.get("/api/patients"), "unauthenticated")
    elsewhere = {"origin": "https://other.example"}
    refused(doctor.delete("/api/session", headers=elsewhere), "forbidden")
    assert doctor.delete("/api/session", headers={"origin": "http://testserver"}).is_success


def test_a_new_password_signs_the_user_out_everywhere_else(doctor, desk):
    users = {u["username"]: u for u in ok(doctor.get("/api/users"))}
    s, d = users["secretaire"], users["docteur"]
    ok(doctor.put(f"/api/users/{s['id']}", json=s | {"password": "nouveau-mdp"}))
    refused(desk.get("/api/patients"), "unauthenticated")
    # Changing one's own keeps this browser signed in.
    ok(doctor.put(f"/api/users/{d['id']}", json=d | {"password": "nouveau-mdp"}))
    ok(doctor.get("/api/patients"))


def test_account_rules(doctor):
    reception = roles(doctor)["roles.reception"]
    post = lambda **c: doctor.post("/api/users", json=user_input(reception, **c))  # noqa: E731
    refused(post(password="court"), "weakPassword")
    refused(post(password=None), "weakPassword")
    refused(post(username="secretaire"), "usernameTaken")
    refused(post(username="Pas Bon"), "validation")
    me = next(u for u in ok(doctor.get("/api/users")) if u["username"] == "docteur")
    refused(doctor.put(f"/api/users/{me['id']}", json=me | {"active": False}), "ownAccount")


def test_nobody_hands_out_or_takes_over_more_than_they_hold(doctor, sign_in):
    role = new_role(
        doctor, "patient.read", "user.create", "user.update", "user.password", "role.create"
    )
    ok(doctor.post("/api/users", json=user_input(role)))
    limited = sign_in("khadija", "motdepasse1")
    owner = roles(doctor)["roles.owner"]
    refused(limited.post("/api/users", json=user_input(owner, username="x-user")), "forbidden")
    me = next(u for u in ok(doctor.get("/api/users")) if u["username"] == "docteur")
    takeover = me | {"password": "nouveau-mdp"}
    refused(limited.put(f"/api/users/{me['id']}", json=takeover), "forbidden")
    wider = {"name": "Plus", "permissions": ["patient.read", "dossier.read"]}
    refused(limited.post("/api/roles", json=wider), "forbidden")


def test_roles_are_complete_and_deleted_only_when_unused(doctor):
    incomplete = {"name": "X", "permissions": ["patient.update"]}
    refused(doctor.post("/api/roles", json=incomplete), "validation")
    role = new_role(doctor, "patient.read")
    user = ok(doctor.post("/api/users", json=user_input(role)))
    refused(doctor.delete(f"/api/roles/{role['id']}"), "roleInUse")
    reception = roles(doctor)["roles.reception"]
    ok(doctor.put(f"/api/users/{user['id']}", json=user | {"roleId": reception["id"]}))
    assert doctor.delete(f"/api/roles/{role['id']}").status_code == 204
    refused(doctor.delete(f"/api/roles/{reception['id']}"), "forbidden")
    owner = roles(doctor)["roles.owner"]
    body = {"name": "x", "permissions": ["patient.read"]}
    refused(doctor.put(f"/api/roles/{owner['id']}", json=body), "forbidden")


def test_a_doctor_is_whoever_runs_consultations_and_keeps_their_name_on_records(
    doctor, desk, sign_in
):
    known = roles(doctor)
    body = user_input(
        known["roles.doctor"], nameArabic="د. خديجة", specialties=["ortho", "general"]
    )
    user = ok(doctor.post("/api/users", json=body))

    def listed() -> dict | None:
        return next((d for d in ok(desk.get("/api/doctors")) if d["id"] == user["id"]), None)

    assert listed() == {
        "id": user["id"],
        "nameLatin": "Dr Khadija Ba",
        "nameArabic": "د. خديجة",
        "specialties": ["general", "ortho"],
        "active": True,
    }
    khadija = sign_in("khadija", "motdepasse1")
    assert ok(khadija.get("/api/session"))["doctorId"] == user["id"]

    reception = known["roles.reception"]["id"]
    ok(doctor.put(f"/api/users/{user['id']}", json=user | {"roleId": reception, "password": None}))
    assert listed() is None, "not a doctor, and named on nothing"
    assert ok(khadija.get("/api/session"))["doctorId"] is None

    doctor_role = known["roles.doctor"]["id"]
    ok(
        doctor.put(
            f"/api/users/{user['id']}", json=user | {"roleId": doctor_role, "password": None}
        )
    )
    patient = ok(desk.post("/api/patients", json=patient_input()))
    visit = {
        "patientId": patient["id"],
        "dossierId": None,
        "doctorId": user["id"],
        "reason": "",
        "consultationFee": None,
    }
    ok(desk.post("/api/consultations", json=visit))
    ok(doctor.put(f"/api/users/{user['id']}", json=user | {"roleId": reception, "password": None}))
    assert listed()["active"] is False, "still named on that visit"
    refused(desk.post("/api/consultations", json=visit), "validation")


def test_a_role_that_starts_running_consultations_makes_its_users_doctors(doctor):
    role = new_role(doctor, "patient.read")
    user = ok(doctor.post("/api/users", json=user_input(role)))
    names = lambda: [d["nameLatin"] for d in ok(doctor.get("/api/doctors")) if d["active"]]  # noqa: E731
    assert "Dr Khadija Ba" not in names()
    wider = ["patient.read", "dossier.read", "consultation.read", "consultation.write"]
    ok(doctor.put(f"/api/roles/{role['id']}", json={"name": "RH", "permissions": wider}))
    assert "Dr Khadija Ba" in names()
    assert user["id"] in [d["id"] for d in ok(doctor.get("/api/doctors"))]


def test_clinic_details_are_for_the_admin(doctor, desk):
    clinic = ok(desk.get("/api/settings"))
    assert clinic["consultationFee"] == 100
    refused(desk.put("/api/settings", json=clinic), "forbidden")
    assert ok(doctor.put("/api/settings", json=clinic | {"phone": "+22245"}))["phone"] == "+22245"
