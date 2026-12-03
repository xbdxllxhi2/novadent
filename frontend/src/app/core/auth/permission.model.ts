import type { StaffUser } from '../../domain/staff/staff.model';

/**
 * The fixed permission vocabulary, one per action, grouped as the role editor shows it. Roles are
 * named bundles of these; the code checks permissions, never role names. Adding a permission means
 * shipping a feature, so this list only changes with the code. Translation labels live under
 * `permissions.<code with dots replaced by underscores>` and `permissions.group_<group>`.
 *
 * `dossier.read` is the one gate for clinical content (fiches, acts, observations, prescriptions,
 * documents, medical alerts): the desk never holds it.
 */
export const PERMISSION_GROUPS = {
  patient: ['patient.read', 'patient.create', 'patient.update', 'patient.archive'],
  clinical: [
    'dossier.read',
    'dossier.create',
    'dossier.update',
    'alert.write',
    'chart.write',
    'document.add',
    'document.delete',
  ],
  consultation: [
    'consultation.read',
    'history.read',
    'reception.read',
    'consultation.register',
    'consultation.cancel',
    'consultation.write',
    'prescription.write',
  ],
  money: ['fee.write', 'treatment.price', 'payment.write', 'receipt.print'],
  appointment: [
    'appointment.read',
    'appointment.create',
    'appointment.update',
    'appointment.cancel',
  ],
  settings: ['settings.clinic'],
  staff: [
    'user.create',
    'user.update',
    'user.password',
    'role.create',
    'role.update',
    'role.delete',
  ],
} as const;

export type PermissionGroup = keyof typeof PERMISSION_GROUPS;
export type Permission = (typeof PERMISSION_GROUPS)[PermissionGroup][number];

export const PERMISSIONS: readonly Permission[] = Object.values(PERMISSION_GROUPS).flat();

/** Any of these opens the accounts and roles lists. */
export const USER_PERMISSIONS: Permission[] = ['user.create', 'user.update', 'user.password'];
export const ROLE_PERMISSIONS: Permission[] = ['role.create', 'role.update', 'role.delete'];

/** What a permission is useless without. Direct needs only; see `withRequired`. */
const REQUIRES: Partial<Record<Permission, Permission[]>> = {
  'patient.create': ['patient.read'],
  'patient.update': ['patient.read'],
  'patient.archive': ['patient.read'],
  'dossier.read': ['patient.read'],
  'dossier.create': ['dossier.read'],
  'dossier.update': ['dossier.read'],
  'alert.write': ['dossier.read', 'patient.update'],
  'chart.write': ['dossier.read'],
  'document.add': ['dossier.read'],
  'document.delete': ['dossier.read'],
  'consultation.read': ['patient.read'],
  'history.read': ['consultation.read'],
  'reception.read': ['consultation.read'],
  'consultation.register': ['consultation.read'],
  'consultation.cancel': ['consultation.read'],
  'consultation.write': ['consultation.read', 'dossier.read'],
  'prescription.write': ['consultation.write'],
  'fee.write': ['consultation.read'],
  'treatment.price': ['consultation.write'],
  'payment.write': ['consultation.read'],
  'receipt.print': ['consultation.read'],
  'appointment.read': ['patient.read'],
  'appointment.create': ['appointment.read'],
  'appointment.update': ['appointment.read'],
  'appointment.cancel': ['appointment.read'],
  'user.password': ['user.update'],
};

/** The permissions plus everything they depend on, in list order. */
export function withRequired(permissions: readonly Permission[]): Permission[] {
  const all = new Set<Permission>();
  const add = (p: Permission): void => {
    if (all.has(p)) return;
    all.add(p);
    REQUIRES[p]?.forEach(add);
  };
  permissions.forEach(add);
  return PERMISSIONS.filter((p) => all.has(p));
}

/** What is left once `removed` are taken away, with everything that depended on them. */
export function without(
  permissions: readonly Permission[],
  removed: readonly Permission[],
): Permission[] {
  return permissions.filter((p) => !withRequired([p]).some((r) => removed.includes(r)));
}

export function permissionLabelKey(p: Permission): string {
  return `permissions.${p.replace('.', '_')}`;
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

export interface Role {
  id: string;
  /** Translation key for built-in roles (`roles.owner`), free text for custom ones. */
  name: string;
  builtIn: boolean;
  /** The Owner role cannot be edited or deleted. */
  locked: boolean;
  permissions: Permission[];
}

/** Whoever holds such a role is a doctor. The Owner holds every permission, so is one too. */
export function runsConsultations(role: Role): boolean {
  return role.permissions.includes('consultation.write');
}

/** An active account whose role runs consultations: nothing else marks a doctor. */
export function isDoctor(user: StaffUser, role: Role | undefined): boolean {
  return user.active && !!role && runsConsultations(role);
}

/** A doctor works on their own visits only. Entries recorded by non-doctors carry no doctor. */
export function actsFor(session: AuthSession, doctorId: string | null): boolean {
  return session.doctorId === doctorId;
}

export interface AuthSession {
  user: StaffUser;
  role: Role;
  permissions: Permission[];
  /** Their own user id while they are a doctor: used for ownership rules and defaults. */
  doctorId: string | null;
}
