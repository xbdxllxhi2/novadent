from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from conftest import doctor_id, ok, patient_input, refused, visit_of

from novadent.text import normalize

ALERT = {"id": "a1", "kind": "allergy", "label": "Pénicilline", "severity": "danger"}
CASH = {"amount": 300, "method": "cash", "methodDetail": None}


def new_patient(client, **changes) -> dict:
    return ok(client.post("/api/patients", json=patient_input(**changes)))


def new_dossier(doctor, patient: dict, specialty: str = "general") -> dict:
    body = {
        "patientId": patient["id"],
        "specialty": specialty,
        "doctorId": doctor_id(doctor),
        "reason": "Suivi",
    }
    return ok(doctor.post("/api/dossiers", json=body))


def iso(moment: datetime) -> str:
    return moment.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def started(doctor, visit: dict, patient: dict) -> str:
    dossier = new_dossier(doctor, patient)
    url = f"/api/consultations/{visit['id']}"
    ok(doctor.post(f"{url}/start", json={"dossierId": dossier["id"]}))
    return url


# ---- patients


def test_names_are_normalized_like_the_frontend():
    assert normalize("  Élodie   Café ") == "elodie cafe"
    assert normalize("مُحَمَّد") == "محمد"
    assert [normalize(t) for t in ("أحمد", "سالكة", "موسى")] == ["احمد", "سالكه", "موسي"]


def test_patients_are_numbered_and_found_one_criterion_at_a_time(desk):
    first = new_patient(desk)
    second = new_patient(desk, lastNameLatin="Kane", phone="+22246000000", phone2="+22222110000")
    assert [first["fileNumber"], second["fileNumber"]] == ["P-000001", "P-000002"]
    assert first["createdAt"].endswith("Z") and len(first["createdAt"]) == 24

    def found(**criteria) -> list[str]:
        return [p["fileNumber"] for p in ok(desk.get("/api/patients", params=criteria))]

    assert found() == ["P-000001", "P-000002"]
    assert found(name="diallo elo") == ["P-000001"]
    assert found(name="احمد") == ["P-000001", "P-000002"]
    assert found(name="%") == []
    assert found(phone="2211") == ["P-000002"]
    assert found(phone="+222 33 44 55 66") == ["P-000001"]
    assert found(phone="222") == []
    assert found(fileNumber="p-000002") == ["P-000002"]
    assert found(name="kane", phone="3344") == []
    ok(desk.put(f"/api/patients/{second['id']}/archived", json={"archived": True}))
    assert found(name="kane") == []
    assert found(name="kane", includeArchived=True) == ["P-000002"]
    both = {"ids": [first["id"], second["id"]]}
    assert len(ok(desk.post("/api/patients/lookup", json=both))) == 2


def test_the_desk_neither_sees_nor_erases_medical_alerts(doctor, desk):
    patient = new_patient(doctor, alerts=[ALERT])
    url = f"/api/patients/{patient['id']}"
    assert ok(desk.get(url))["alerts"] == []
    assert ok(desk.put(url, json=patient_input(profession="Élève")))["alerts"] == []
    assert ok(doctor.get(url))["alerts"] == [ALERT]
    assert new_patient(desk, alerts=[ALERT])["alerts"] == []


def test_invalid_patients_are_refused_without_repeating_what_was_typed(desk):
    body = patient_input(phone="+33612345678")
    r = desk.post("/api/patients", json=body)
    assert refused(r, "validation") == {"field": "phone"}
    assert "+336" not in r.text
    nameless = patient_input(firstNameLatin=" ", firstNameArabic="")
    assert refused(desk.post("/api/patients", json=nameless), "validation") == {
        "field": "firstName"
    }
    # A refused creation does not use up a number.
    assert new_patient(desk)["fileNumber"] == "P-000001"


# ---- fiches


def test_fiches_are_clinical_and_keep_their_specialty(doctor, desk):
    patient = new_patient(desk)
    dossier = new_dossier(doctor, patient, "perio")
    assert dossier["sheet"]["kind"] == "perio" and dossier["sheet"]["plaqueIndex"] is None
    sheet = dossier["sheet"] | {"plaqueIndex": 40, "diagnosis": "Parodontite"}
    url = f"/api/dossiers/{dossier['id']}"
    assert ok(doctor.put(f"{url}/sheet", json=sheet))["sheet"] == sheet
    refused(doctor.put(f"{url}/sheet", json={"kind": "ortho"}), "validation")
    refused(desk.get(url), "forbidden")
    refused(desk.get("/api/dossiers", params={"patientId": patient["id"]}), "forbidden")
    assert len(ok(doctor.get("/api/dossiers", params={"patientId": patient["id"]}))) == 1


# ---- visits and money


def test_a_visit_from_arrival_to_receipt(doctor, desk):
    patient = new_patient(desk)
    visit = visit_of(desk, patient["id"])
    assert visit["status"] == "waiting" and visit["paid"] == 0
    duplicate = {k: visit[k] for k in ("patientId", "dossierId", "doctorId", "reason")}
    again = desk.post("/api/consultations", json=duplicate | {"consultationFee": None})
    refused(again, "conflict")

    refused(
        doctor.post(f"/api/consultations/{visit['id']}/start", json={"dossierId": None}),
        "validation",
    )
    url = started(doctor, visit, patient)
    clinical = {
        "acts": [{"id": "", "tooth": 46, "label": "Détartrage"}],
        "notes": "RAS",
        "prescription": "Paracétamol",
    }
    saved = ok(doctor.patch(f"{url}/clinical", json=clinical))
    assert saved["acts"][0]["id"] and saved["specialty"] == "general"
    wrong_tooth = {"acts": [{"id": "", "tooth": 49, "label": "x"}]}
    refused(doctor.patch(f"{url}/clinical", json=wrong_tooth), "validation")
    ok(doctor.put(f"{url}/treatment", json={"amount": 1000}))

    seen = ok(desk.get(url))
    assert (seen["acts"], seen["notes"], seen["prescription"]) == ([], "", "")
    assert seen["treatmentAmount"] == 1000
    refused(desk.put(f"{url}/treatment", json={"amount": 1}), "forbidden")
    refused(desk.patch(f"{url}/clinical", json={"notes": "x"}), "forbidden")

    paid = ok(desk.post(f"{url}/payments", json=CASH))
    paid = ok(desk.post(f"{url}/payments", json=CASH | {"amount": 1200}))
    assert paid["paid"] == 1500
    assert [(p["number"], p["paidBefore"]) for p in paid["payments"]] == [
        ("R-000001", 0),
        ("R-000002", 300),
    ]
    assert paid["payments"][0]["receivedBy"] == "Secrétaire"
    refused(desk.post(f"{url}/payments", json=CASH | {"amount": 1}), "paymentExceedsBalance")
    refused(desk.put(f"{url}/fee", json={"amount": 0}), "amountBelowPaid")
    assert ok(desk.get(url))["consultationFee"] == 500
    assert ok(doctor.post(f"{url}/finish"))["status"] == "done"
    refused(doctor.post(f"{url}/finish"), "conflict")


def test_payment_rules(desk):
    url = f"/api/consultations/{visit_of(desk, new_patient(desk)['id'], fee=None)['id']}"
    refused(desk.post(f"{url}/payments", json=CASH), "amountNotSet")
    ok(desk.put(f"{url}/fee", json={"amount": 500}))
    refused(desk.post(f"{url}/payments", json=CASH | {"amount": 0}), "validation")
    refused(desk.post(f"{url}/payments", json=CASH | {"amount": 10.5}), "validation")
    refused(desk.post(f"{url}/payments", json=CASH | {"method": "other"}), "validation")
    named = CASH | {"method": "other", "methodDetail": "Chèque"}
    assert ok(desk.post(f"{url}/payments", json=named))["payments"][0]["methodDetail"] == "Chèque"


def test_simultaneous_payments_never_exceed_the_balance(desk):
    url = f"/api/consultations/{visit_of(desk, new_patient(desk)['id'])['id']}"
    with ThreadPoolExecutor(8) as pool:
        answers = list(pool.map(lambda _: desk.post(f"{url}/payments", json=CASH), range(8)))
    assert sorted(r.status_code for r in answers) == [201] + [409] * 7
    assert ok(desk.get(url))["paid"] == 300


def test_only_the_desk_cancels_and_only_while_waiting(doctor, desk):
    patient = new_patient(desk)
    visit = visit_of(desk, patient["id"])
    url = f"/api/consultations/{visit['id']}"
    assert ok(desk.post(f"{url}/cancel"))["status"] == "cancelled"
    refused(desk.post(f"{url}/payments", json=CASH), "conflict")
    second = visit_of(desk, patient["id"])
    refused(desk.post(f"{started(doctor, second, patient)}/cancel"), "conflict")


def test_a_doctor_works_on_their_own_visits_only(doctor, desk, sign_in):
    role = next(r for r in ok(doctor.get("/api/roles")) if r["name"] == "roles.doctor")
    body = {
        "username": "khadija",
        "displayName": "Khadija",
        "roleId": role["id"],
        "active": True,
        "password": "motdepasse1",
    }
    ok(doctor.post("/api/users", json=body))
    other = sign_in("khadija", "motdepasse1")
    patient = new_patient(desk)
    mine = next(d["id"] for d in ok(desk.get("/api/doctors")) if d["nameLatin"] == "Docteur")
    url = started(doctor, visit_of(desk, patient["id"], doctorId=mine), patient)
    refused(other.patch(f"{url}/clinical", json={"notes": "x"}), "forbidden")
    refused(other.put(f"{url}/treatment", json={"amount": 1}), "forbidden")
    refused(other.post(f"{url}/finish"), "forbidden")


def test_history_filters(doctor, desk):
    owed = visit_of(desk, new_patient(desk)["id"])
    settled = visit_of(desk, new_patient(desk)["id"], fee=300)
    visit_of(desk, new_patient(desk)["id"], fee=None)
    ok(desk.post(f"/api/consultations/{settled['id']}/payments", json=CASH))

    def found(**criteria) -> list[str]:
        return [c["id"] for c in ok(desk.get("/api/consultations", params=criteria))]

    now = datetime.now(UTC)
    assert len(found()) == 3
    assert found(payment="outstanding") == [owed["id"]]
    assert found(payment="paid") == [settled["id"]]
    assert found(**{"from": iso(now + timedelta(hours=1))}) == []
    assert len(found(**{"from": iso(now - timedelta(hours=1)), "to": iso(now + timedelta(1))})) == 3
    assert found(patientId=owed["patientId"]) == [owed["id"]]


def test_past_visits_need_the_history_permission(doctor, sign_in):
    role = {"name": "File", "permissions": ["patient.read", "consultation.read"]}
    role = ok(doctor.post("/api/roles", json=role))
    body = {
        "username": "khadija",
        "displayName": "Khadija",
        "roleId": role["id"],
        "active": True,
        "password": "motdepasse1",
    }
    ok(doctor.post("/api/users", json=body))
    limited = sign_in("khadija", "motdepasse1")
    today = {"from": iso(datetime.now(UTC) - timedelta(hours=10))}
    ok(limited.get("/api/consultations", params=today))
    refused(limited.get("/api/consultations"), "forbidden")


# ---- appointments


def test_an_appointment_is_moved_then_honored(desk):
    patient, other = new_patient(desk), new_patient(desk)
    body = {
        "patientId": patient["id"],
        "doctorId": doctor_id(desk),
        "startsAt": "2030-01-05T10:30:00+01:00",
        "reason": "Contrôle",
    }
    a = ok(desk.post("/api/appointments", json=body))
    assert a["startsAt"] == "2030-01-05T09:30:00.000Z" and a["status"] == "planned"
    refused(
        desk.post("/api/appointments", json=body | {"startsAt": "2030-01-05T10:30"}), "validation"
    )
    url = f"/api/appointments/{a['id']}"
    moved = ok(desk.put(url, json=body | {"startsAt": "2030-01-06T09:00:00.000Z"}))
    assert moved["startsAt"] == "2030-01-06T09:00:00.000Z"
    day = {"from": "2030-01-06T00:00:00.000Z", "to": "2030-01-07T00:00:00.000Z"}
    assert len(ok(desk.get("/api/appointments", params=day))) == 1
    wrong = {"consultationId": visit_of(desk, other["id"])["id"]}
    refused(desk.post(f"{url}/honored", json=wrong), "validation")
    visit = {"consultationId": visit_of(desk, patient["id"])["id"]}
    assert ok(desk.post(f"{url}/honored", json=visit))["status"] == "honored"
    refused(desk.post(f"{url}/cancel"), "conflict")


# ---- chart and documents


def test_chart_entries_are_voided_never_erased(doctor, desk):
    patient = new_patient(desk)
    body = {
        "patientId": patient["id"],
        "toothFdi": 46,
        "surfaces": ["O", "D"],
        "condition": "caries",
        "status": "existing",
        "note": " ",
    }
    entry = ok(doctor.post("/api/chart", json=body))
    assert entry["note"] is None and entry["doctorId"] == doctor_id(desk)
    assert ok(doctor.post(f"/api/chart/{entry['id']}/void"))["voided"] is True
    assert len(ok(doctor.get("/api/chart", params={"patientId": patient["id"]}))) == 1
    refused(desk.get("/api/chart", params={"patientId": patient["id"]}), "forbidden")
    refused(desk.post("/api/chart", json=body), "forbidden")


def test_documents_are_stored_under_our_own_name(doctor, desk, tmp_path):
    import json

    patient = new_patient(desk)
    info = {
        "patientId": patient["id"],
        "kind": "xray",
        "fileName": "../../radio é.png",
        "mimeType": "image/png",
        "note": None,
        "toothFdi": 11,
    }

    def send(client, content=b"pixels", **changes):
        data = {"info": json.dumps(info | changes)}
        return client.post("/api/attachments", data=data, files={"file": ("x", content)})

    document = ok(send(doctor))
    assert document["size"] == 6
    assert [f.name for f in (tmp_path / "files").iterdir()] == [document["id"]]
    url = f"/api/attachments/{document['id']}"
    r = doctor.get(f"{url}/file")
    assert r.content == b"pixels"
    assert r.headers["content-disposition"].startswith("attachment")
    refused(send(doctor, fileName="virus.exe", mimeType="application/x-msdownload"), "validation")
    refused(send(doctor, content=b""), "validation")
    refused(send(desk), "forbidden")
    refused(desk.get(f"{url}/file"), "forbidden")
    assert doctor.delete(url).status_code == 204
    assert list((tmp_path / "files").iterdir()) == []
    refused(doctor.get(f"{url}/file"), "notFound")
