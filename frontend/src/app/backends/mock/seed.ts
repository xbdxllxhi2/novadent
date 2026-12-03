import { PERMISSIONS, Permission, Role } from '../../core/auth/permission.model';
import type { ClinicSettings, Doctor, StaffUser } from '../../domain/staff/staff.model';
import type { SeedData } from './mock-db';
import type { Credential } from './passwords';

/**
 * Bump when the stored shape changes. MockDb then starts over: everything entered in that browser
 * is lost, patients included.
 */
export const SEED_VERSION = 19;

/** Stable ids for fixed entities so mocks and tests can reference them. */
export const SEED_IDS = {
  doctors: { owner: 'doctor-owner' },
  roles: { owner: 'role-owner', doctor: 'role-doctor', reception: 'role-reception' },
  users: { owner: 'user-owner', reception: 'user-reception' },
} as const;

const ALL: Permission[] = [...PERMISSIONS];

export const SEED_ROLES: Role[] = [
  { id: SEED_IDS.roles.owner, name: 'roles.owner', builtIn: true, locked: true, permissions: ALL },
  {
    id: SEED_IDS.roles.doctor,
    name: 'roles.doctor',
    builtIn: true,
    locked: false,
    permissions: [
      'patient.read',
      'patient.create',
      'patient.update',
      'patient.archive',
      'dossier.read',
      'dossier.create',
      'dossier.update',
      'alert.write',
      'chart.write',
      'document.add',
      'document.delete',
      'consultation.read',
      'history.read',
      'consultation.register',
      'consultation.write',
      'prescription.write',
      'treatment.price',
      'appointment.read',
      'appointment.create',
      'appointment.update',
      'appointment.cancel',
    ],
  },
  {
    id: SEED_IDS.roles.reception,
    name: 'roles.reception',
    builtIn: true,
    locked: false,
    permissions: [
      'patient.read',
      'patient.create',
      'patient.update',
      'patient.archive',
      'consultation.read',
      'history.read',
      'reception.read',
      'consultation.register',
      'consultation.cancel',
      'fee.write',
      'payment.write',
      'receipt.print',
      'appointment.read',
      'appointment.create',
      'appointment.update',
      'appointment.cancel',
    ],
  },
];

const DOCTORS: Doctor[] = [
  {
    id: SEED_IDS.doctors.owner,
    nameLatin: 'Docteur',
    nameArabic: '',
    specialties: ['general', 'perio', 'ortho'],
    active: true,
  },
];

const USERS: StaffUser[] = [
  {
    id: SEED_IDS.users.owner,
    username: 'docteur',
    displayName: 'Docteur',
    roleId: SEED_IDS.roles.owner,
    doctorId: SEED_IDS.doctors.owner,
    active: true,
  },
  {
    id: SEED_IDS.users.reception,
    username: 'secretaire',
    displayName: 'Secrétaire',
    roleId: SEED_IDS.roles.reception,
    doctorId: null,
    active: true,
  },
];

const SETTINGS: ClinicSettings = {
  id: 'clinic',
  name: 'Clinique Novadent',
  address: '',
  phone: '',
  consultationFee: 500,
  currency: 'MRU',
};

/** First passwords, hashed. An admin changes them in Users. */
const CREDENTIALS: Credential[] = [
  {
    id: SEED_IDS.users.owner,
    salt: '56ff6ba9ddc502276446215a1c301803',
    hash: 'ebeebb375cafb5e880af7b48af0e1c3a50ced2c31e4ae292dcfa3fda91e04481',
  },
  {
    id: SEED_IDS.users.reception,
    salt: '60370d8972125335ee17b6411b7c5217',
    hash: '0a24732406266fe08af0485cdbdb6c061e7d9de65577a11102c4f67498c94ef6',
  },
];

/** What a new clinic starts with: its staff, their roles and the fee. No patient, no visit. */
export function buildSeedData(): SeedData {
  return {
    collections: {
      patients: [],
      doctors: DOCTORS,
      staffUsers: USERS,
      roles: SEED_ROLES,
      clinicSettings: [SETTINGS],
      dossiers: [],
      consultations: [],
      appointments: [],
      chartEntries: [],
      attachments: [],
      credentials: CREDENTIALS,
    },
    counters: {},
  };
}
