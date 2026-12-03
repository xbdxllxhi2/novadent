"""Same list and dependencies as the frontend's `permission.model.ts`; a test compares the two."""

from collections.abc import Iterable

GROUPS: dict[str, list[str]] = {
    "patient": ["patient.read", "patient.create", "patient.update", "patient.archive"],
    "clinical": [
        "dossier.read",
        "dossier.create",
        "dossier.update",
        "alert.write",
        "chart.write",
        "document.add",
        "document.delete",
    ],
    "consultation": [
        "consultation.read",
        "history.read",
        "reception.read",
        "consultation.register",
        "consultation.cancel",
        "consultation.write",
        "prescription.write",
    ],
    "money": ["fee.write", "treatment.price", "payment.write", "receipt.print"],
    "appointment": [
        "appointment.read",
        "appointment.create",
        "appointment.update",
        "appointment.cancel",
    ],
    "settings": ["settings.clinic"],
    "staff": [
        "user.create",
        "user.update",
        "user.password",
        "role.create",
        "role.update",
        "role.delete",
    ],
}
PERMISSIONS: list[str] = [p for group in GROUPS.values() for p in group]
USER_PERMISSIONS = ["user.create", "user.update", "user.password"]
ROLE_PERMISSIONS = ["role.create", "role.update", "role.delete"]

REQUIRES: dict[str, list[str]] = {
    "patient.create": ["patient.read"],
    "patient.update": ["patient.read"],
    "patient.archive": ["patient.read"],
    "dossier.read": ["patient.read"],
    "dossier.create": ["dossier.read"],
    "dossier.update": ["dossier.read"],
    "alert.write": ["dossier.read", "patient.update"],
    "chart.write": ["dossier.read"],
    "document.add": ["dossier.read"],
    "document.delete": ["dossier.read"],
    "consultation.read": ["patient.read"],
    "history.read": ["consultation.read"],
    "reception.read": ["consultation.read"],
    "consultation.register": ["consultation.read"],
    "consultation.cancel": ["consultation.read"],
    "consultation.write": ["consultation.read", "dossier.read"],
    "prescription.write": ["consultation.write"],
    "fee.write": ["consultation.read"],
    "treatment.price": ["consultation.write"],
    "payment.write": ["consultation.read"],
    "receipt.print": ["consultation.read"],
    "appointment.read": ["patient.read"],
    "appointment.create": ["appointment.read"],
    "appointment.update": ["appointment.read"],
    "appointment.cancel": ["appointment.read"],
    "user.password": ["user.update"],
}


def with_required(permissions: Iterable[str]) -> set[str]:
    found: set[str] = set()
    todo = list(permissions)
    while todo:
        p = todo.pop()
        if p not in found:
            found.add(p)
            todo += REQUIRES.get(p, [])
    return found
