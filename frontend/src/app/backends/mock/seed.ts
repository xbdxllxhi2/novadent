import { PERMISSIONS, Permission, Role } from '../../core/auth/permission.model';
import type { ClinicSettings, Doctor, StaffUser } from '../../domain/staff/staff.model';
import type { SeedData } from './mock-db';
import type { Credential } from './passwords';

/**
 * Bump when the stored shape changes. MockDb then starts over: everything entered in that browser
 * is lost, patients included.
 */
export const SEED_VERSION = 18;

/** Stable ids for fixed entities so mocks and tests can reference them. */
export const SEED_IDS = {
  doctors: { ahmed: 'doctor-ahmed', fatimetou: 'doctor-fatimetou' },
  roles: { owner: 'role-owner', doctor: 'role-doctor', reception: 'role-reception' },
  users: { owner: 'user-owner', doctor: 'user-doctor', reception: 'user-reception' },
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
    id: SEED_IDS.doctors.ahmed,
    nameLatin: 'Dr Ahmed Ould Sidi',
    nameArabic: 'د. أحمد ولد سيدي',
    specialties: ['general', 'perio'],
    active: true,
  },
  {
    id: SEED_IDS.doctors.fatimetou,
    nameLatin: 'Dr Fatimetou Mint Brahim',
    nameArabic: 'د. فاطمتو منت إبراهيم',
    specialties: ['ortho'],
    active: true,
  },
];

const USERS: StaffUser[] = [
  {
    id: SEED_IDS.users.owner,
    username: 'ahmed',
    displayName: 'Ahmed Ould Sidi',
    roleId: SEED_IDS.roles.owner,
    doctorId: SEED_IDS.doctors.ahmed,
    active: true,
  },
  {
    id: SEED_IDS.users.doctor,
    username: 'fatimetou',
    displayName: 'Fatimetou Mint Brahim',
    roleId: SEED_IDS.roles.doctor,
    doctorId: SEED_IDS.doctors.fatimetou,
    active: true,
  },
  {
    id: SEED_IDS.users.reception,
    username: 'mariem',
    displayName: 'Mariem Mint Ahmed',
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
    salt: 'd0df4ee6cbb86a85f11df621d7daed91',
    hash: '7c6214117e23c1d0fd2add694f1a6a729bda103491a608898cc167a538af553c',
  },
  {
    id: SEED_IDS.users.doctor,
    salt: 'fe43c866bab4514e21feb58aff06a155',
    hash: '34b7f2243d46d01d66d270cd169541474a1066f8ee87673e5998380af8347c52',
  },
  {
    id: SEED_IDS.users.reception,
    salt: '982c04d8da799fb41d0ba3cb55e25e2f',
    hash: '95f156156a3f1004ad7ddb6789513b4e6581a7a7ad06eaf803c45e33624085e1',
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
