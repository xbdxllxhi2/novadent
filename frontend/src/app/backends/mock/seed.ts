import { PERMISSIONS, Permission, Role } from '../../core/auth/permission.model';
import type { Appointment } from '../../domain/appointments/appointment.model';
import type { ChartEntry } from '../../domain/clinical/tooth.model';
import type {
  Consultation,
  Payment,
  PaymentMethod,
} from '../../domain/dossiers/consultation.model';
import type { Dossier } from '../../domain/dossiers/dossier.model';
import type { Patient } from '../../domain/patients/patient.model';
import type { ClinicSettings, Doctor, StaffUser } from '../../domain/staff/staff.model';
import type { SeedData } from './mock-db';

/** Bump when the seed shape changes; MockDb reseeds on mismatch. */
export const SEED_VERSION = 15;

/** Stable ids for fixed entities so mocks and tests can reference them. */
export const SEED_IDS = {
  doctors: { ahmed: 'doctor-ahmed', fatimetou: 'doctor-fatimetou' },
  roles: { owner: 'role-owner', doctor: 'role-doctor', reception: 'role-reception' },
  users: { owner: 'user-owner', doctor: 'user-doctor', reception: 'user-reception' },
  patients: {
    ali: 'patient-ali',
    mohamed: 'patient-mohamed',
    souleymane: 'patient-souleymane',
    aminetou: 'patient-aminetou',
  },
  dossiers: {
    aliGeneral: 'dossier-ali-general',
    mohamedGeneral: 'dossier-mohamed-general',
    mohamedOrtho: 'dossier-mohamed-ortho',
    souleymanePerio: 'dossier-souleymane-perio',
  },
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
    specialty: 'Omnipratique, parodontologie',
    active: true,
  },
  {
    id: SEED_IDS.doctors.fatimetou,
    nameLatin: 'Dr Fatimetou Mint Brahim',
    nameArabic: 'د. فاطمتو منت إبراهيم',
    specialty: 'Orthodontie',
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
  address: 'Tevragh Zeina, Nouakchott',
  phone: '+22245251010',
  consultationFee: 500,
  currency: 'MRU',
};

function patient(
  id: string,
  seq: number,
  names: [string, string, string, string],
  gender: 'M' | 'F',
  birthDate: string,
  phone: string,
  address: string,
  profession: string | null,
  alerts: Patient['alerts'],
  createdAt: string,
): Patient {
  return {
    id,
    fileNumber: `P-${String(seq).padStart(6, '0')}`,
    firstNameLatin: names[0],
    lastNameLatin: names[1],
    firstNameArabic: names[2],
    lastNameArabic: names[3],
    gender,
    birthDate,
    phone,
    phone2: null,
    address,
    profession,
    alerts,
    notes: '',
    archived: false,
    createdAt,
    updatedAt: createdAt,
  };
}

function minutesAgo(now: Date, minutes: number): string {
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

/** A past moment: `days` back at the given local time. */
function past(now: Date, days: number, hour: number, minute: number): Date {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** Local wall-clock `HH:mm` on that day, as an instant. */
function atTime(date: Date, time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const at = new Date(date);
  at.setHours(hours, minutes, 0, 0);
  return at.toISOString();
}

function shift(date: Date, minutes: number): string {
  return new Date(date.getTime() + minutes * 60_000).toISOString();
}

export function buildSeedData(now: Date): SeedData {
  const ninetyDaysAgo = past(now, 90, 9, 0).toISOString();
  const patients: Patient[] = [
    patient(
      SEED_IDS.patients.ali,
      1,
      ['Ali', 'Mohamed', 'علي', 'محمد'],
      'M',
      '1988-03-14',
      '+22246123456',
      'Tevragh Zeina',
      'Enseignant',
      [],
      ninetyDaysAgo,
    ),
    patient(
      SEED_IDS.patients.mohamed,
      2,
      ['Mohamed', 'Hamed', 'محمد', 'حامد'],
      'M',
      '2009-07-02',
      '+22236789012',
      'Ksar',
      'Élève',
      [{ id: 'alert-1', kind: 'allergy', label: 'Pénicilline', severity: 'danger' }],
      ninetyDaysAgo,
    ),
    patient(
      SEED_IDS.patients.souleymane,
      3,
      ['Souleymane', 'Kane', 'سليمان', 'كان'],
      'M',
      '1965-11-23',
      '+22222334455',
      'Arafat',
      'Commerçant',
      [{ id: 'alert-2', kind: 'condition', label: 'Diabète type 2', severity: 'warn' }],
      ninetyDaysAgo,
    ),
    patient(
      SEED_IDS.patients.aminetou,
      4,
      ['Aminetou', 'Mint Sidi', 'أمينتو', 'منت سيدي'],
      'F',
      '1995-05-19',
      '+22247112233',
      'Dar Naim',
      'Infirmiere',
      [],
      past(now, 2, 11, 0).toISOString(),
    ),
  ];

  const dossiers: Dossier[] = [
    {
      id: SEED_IDS.dossiers.aliGeneral,
      patientId: SEED_IDS.patients.ali,
      specialty: 'general',
      doctorId: SEED_IDS.doctors.ahmed,
      reason: 'Douleur à la molaire inférieure droite',
      sheet: {
        kind: 'general',
        medicalHistory: 'RAS. Pas de traitement en cours.',
        dentalHistory: 'Dernier détartrage il y a 2 ans. Extraction de 38 en 2021.',
        exam: 'Carie occluso-distale sur 46, test au froid positif. Hygiène correcte.',
        diagnosis: 'Carie dentinaire profonde 46, pulpe vitale.',
        plan: 'Obturation composite 46 puis contrôle à 6 mois. Détartrage.',
      },
      createdAt: past(now, 20, 9, 0).toISOString(),
      updatedAt: past(now, 20, 9, 50).toISOString(),
    },
    {
      id: SEED_IDS.dossiers.mohamedGeneral,
      patientId: SEED_IDS.patients.mohamed,
      specialty: 'general',
      doctorId: SEED_IDS.doctors.ahmed,
      reason: 'Contrôle et détartrage avant orthodontie',
      sheet: {
        kind: 'general',
        medicalHistory: 'Allergie à la pénicilline.',
        dentalHistory: 'Aucun soin antérieur.',
        exam: 'Tartre modéré, pas de carie. Encombrement antérieur.',
        diagnosis: 'Gingivite tartrique légère.',
        plan: 'Détartrage puis orientation en orthodontie.',
      },
      createdAt: past(now, 45, 10, 0).toISOString(),
      updatedAt: past(now, 45, 10, 40).toISOString(),
    },
    {
      id: SEED_IDS.dossiers.mohamedOrtho,
      patientId: SEED_IDS.patients.mohamed,
      specialty: 'ortho',
      doctorId: SEED_IDS.doctors.fatimetou,
      reason: 'Encombrement antérieur et dents en avant',
      sheet: {
        kind: 'ortho',
        medicalHistory: "Allergie à la pénicilline. Pas d'antécédent ORL.",
        habits: 'Respiration buccale nocturne.',
        angleClass: 'II',
        overjet: 6,
        overbite: 4,
        crowding: 'Encombrement maxillaire 5 mm, mandibulaire 3 mm.',
        midline: 'Déviation mandibulaire 1 mm à droite.',
        diagnosis: 'Classe II division 1 avec encombrement bimaxillaire.',
        appliance: 'Multi-attaches métalliques bimaxillaire.',
        durationMonths: 24,
        plan: 'Alignement et nivellement, puis correction de la classe II par élastiques.',
      },
      createdAt: past(now, 30, 11, 0).toISOString(),
      updatedAt: past(now, 30, 12, 0).toISOString(),
    },
    {
      id: SEED_IDS.dossiers.souleymanePerio,
      patientId: SEED_IDS.patients.souleymane,
      specialty: 'perio',
      doctorId: SEED_IDS.doctors.ahmed,
      reason: 'Saignement des gencives au brossage',
      sheet: {
        kind: 'perio',
        medicalHistory: 'Diabète type 2 équilibré (HbA1c 7 %). Metformine.',
        smoker: false,
        brushingPerDay: 1,
        plaqueIndex: 60,
        bleedingIndex: 45,
        pockets: '16 MV 5 mm, 26 D 6 mm, 36 L 5 mm, 46 MV 5 mm.',
        mobility: 'Mobilité 1 sur 31 et 41.',
        recession: 'Récessions 2 à 3 mm secteur antérieur mandibulaire.',
        diagnosis: 'Parodontite chronique modérée généralisée.',
        plan: "Motivation à l'hygiène, détartrage et surfaçage par secteur, réévaluation à 8 semaines.",
      },
      createdAt: past(now, 10, 9, 0).toISOString(),
      updatedAt: past(now, 10, 10, 0).toISOString(),
    },
  ];

  const aliFirst = past(now, 20, 9, 10);
  const mohamedScaling = past(now, 45, 10, 5);
  const mohamedBraces = past(now, 30, 11, 10);
  const souleymaneFirst = past(now, 10, 9, 5);

  const receipt = (
    n: number,
    at: string,
    amount: number,
    method: PaymentMethod,
    consultationFee: number,
    treatmentAmount: number | null,
  ): Payment => ({
    id: `payment-${n}`,
    number: `R-${String(n).padStart(6, '0')}`,
    at,
    amount,
    method,
    methodDetail: null,
    receivedBy: 'Mariem Mint Ahmed',
    consultationFee,
    treatmentAmount,
    paidBefore: 0,
  });

  const consultations: Consultation[] = [
    {
      id: 'consult-ali-1',
      patientId: SEED_IDS.patients.ali,
      dossierId: SEED_IDS.dossiers.aliGeneral,
      specialty: 'general',
      doctorId: SEED_IDS.doctors.ahmed,
      arrivedAt: aliFirst.toISOString(),
      startedAt: shift(aliFirst, 15),
      finishedAt: shift(aliFirst, 45),
      status: 'done',
      reason: 'Douleur dent 46',
      acts: [{ id: 'act-1', tooth: 46, label: 'Obturation composite occluso-distale' }],
      notes: 'Anesthésie locale. Curetage complet, fond de cavité, composite. Occlusion vérifiée.',
      prescription: 'Paracétamol 1 g : 1 comprimé toutes les 6 heures si douleur, 3 jours.',
      consultationFee: 500,
      treatmentAmount: 3000,
      paid: 3500,
      payments: [receipt(1, shift(aliFirst, 55), 3500, 'cash', 500, 3000)],
      createdBy: SEED_IDS.users.reception,
    },
    {
      id: 'consult-mohamed-1',
      patientId: SEED_IDS.patients.mohamed,
      dossierId: SEED_IDS.dossiers.mohamedGeneral,
      specialty: 'general',
      doctorId: SEED_IDS.doctors.ahmed,
      arrivedAt: mohamedScaling.toISOString(),
      startedAt: shift(mohamedScaling, 10),
      finishedAt: shift(mohamedScaling, 40),
      status: 'done',
      reason: 'Contrôle et détartrage',
      acts: [{ id: 'act-2', tooth: null, label: 'Détartrage complet' }],
      notes: 'Conseils de brossage. Orientation vers Dr Fatimetou.',
      prescription: '',
      consultationFee: 500,
      treatmentAmount: 2000,
      paid: 2500,
      payments: [receipt(2, shift(mohamedScaling, 45), 2500, 'bankily', 500, 2000)],
      createdBy: SEED_IDS.users.reception,
    },
    {
      id: 'consult-mohamed-2',
      patientId: SEED_IDS.patients.mohamed,
      dossierId: SEED_IDS.dossiers.mohamedOrtho,
      specialty: 'ortho',
      doctorId: SEED_IDS.doctors.fatimetou,
      arrivedAt: mohamedBraces.toISOString(),
      startedAt: shift(mohamedBraces, 5),
      finishedAt: shift(mohamedBraces, 75),
      status: 'done',
      reason: "Pose de l'appareil",
      acts: [{ id: 'act-3', tooth: null, label: 'Pose multi-attaches arcade supérieure' }],
      notes: 'Collage des brackets 16 à 26, arc NiTi 014. Consignes alimentaires données.',
      prescription: '',
      consultationFee: 1000,
      treatmentAmount: 59000,
      paid: 40000,
      payments: [receipt(3, shift(mohamedBraces, 80), 40000, 'bankily', 1000, 59000)],
      createdBy: SEED_IDS.users.reception,
    },
    {
      id: 'consult-souleymane-1',
      patientId: SEED_IDS.patients.souleymane,
      dossierId: SEED_IDS.dossiers.souleymanePerio,
      specialty: 'perio',
      doctorId: SEED_IDS.doctors.ahmed,
      arrivedAt: souleymaneFirst.toISOString(),
      startedAt: shift(souleymaneFirst, 10),
      finishedAt: shift(souleymaneFirst, 55),
      status: 'done',
      reason: 'Saignement des gencives',
      acts: [
        { id: 'act-4', tooth: null, label: 'Detartrage' },
        { id: 'act-5', tooth: null, label: 'Surfaçage radiculaire secteur 1' },
      ],
      notes: "Bilan parodontal réalisé. Motivation à l'hygiène, brosse souple et brossettes.",
      prescription: 'Bain de bouche chlorhexidine 0,12 % : 2 fois par jour pendant 10 jours.',
      consultationFee: 500,
      treatmentAmount: 5500,
      paid: 6000,
      payments: [receipt(4, shift(souleymaneFirst, 60), 6000, 'cash', 500, 5500)],
      createdBy: SEED_IDS.users.reception,
    },
    // Today's queue: one waiting (fee paid on arrival), one with the doctor (fee still due), one
    // finished whose treatment amount is still to collect.
    {
      id: 'consult-today-ali',
      patientId: SEED_IDS.patients.ali,
      // Registered by the desk: the doctor attaches the fiche when taking charge.
      dossierId: null,
      specialty: null,
      doctorId: SEED_IDS.doctors.ahmed,
      arrivedAt: minutesAgo(now, 25),
      startedAt: null,
      finishedAt: null,
      status: 'waiting',
      reason: 'Suite de soins dent 46',
      acts: [],
      notes: '',
      prescription: '',
      consultationFee: 500,
      treatmentAmount: null,
      paid: 500,
      payments: [receipt(5, minutesAgo(now, 24), 500, 'cash', 500, null)],
      createdBy: SEED_IDS.users.reception,
    },
    {
      id: 'consult-today-souleymane',
      patientId: SEED_IDS.patients.souleymane,
      dossierId: SEED_IDS.dossiers.souleymanePerio,
      specialty: 'perio',
      doctorId: SEED_IDS.doctors.ahmed,
      arrivedAt: minutesAgo(now, 50),
      startedAt: minutesAgo(now, 30),
      finishedAt: null,
      status: 'in-progress',
      reason: 'Surfaçage secteur 2',
      acts: [],
      notes: '',
      prescription: '',
      consultationFee: 500,
      treatmentAmount: null,
      paid: 0,
      payments: [],
      createdBy: SEED_IDS.users.reception,
    },
    {
      id: 'consult-today-mohamed',
      patientId: SEED_IDS.patients.mohamed,
      dossierId: SEED_IDS.dossiers.mohamedOrtho,
      specialty: 'ortho',
      doctorId: SEED_IDS.doctors.fatimetou,
      arrivedAt: minutesAgo(now, 120),
      startedAt: minutesAgo(now, 100),
      finishedAt: minutesAgo(now, 70),
      status: 'done',
      reason: "Activation de l'appareil",
      acts: [{ id: 'act-6', tooth: null, label: 'Activation et changement de ligatures' }],
      notes: 'Arc NiTi 016 en place. Bonne coopération, hygiène à renforcer autour des brackets.',
      prescription: '',
      consultationFee: 1000,
      treatmentAmount: 4000,
      paid: 1000,
      payments: [receipt(6, minutesAgo(now, 118), 1000, 'cash', 1000, null)],
      createdBy: SEED_IDS.users.reception,
    },
  ];

  const booked = (
    id: string,
    patientId: string,
    doctorId: string,
    date: Date,
    time: string,
    reason: string,
  ): Appointment => ({
    id,
    patientId,
    doctorId,
    startsAt: atTime(date, time),
    reason,
    status: 'planned',
    consultationId: null,
    createdBy: SEED_IDS.users.reception,
    createdAt: past(now, 3, 10, 0).toISOString(),
  });
  const appointments: Appointment[] = [
    {
      ...booked(
        'appt-ali-today',
        SEED_IDS.patients.ali,
        SEED_IDS.doctors.ahmed,
        now,
        '09:00',
        'Suite de soins dent 46',
      ),
      status: 'honored',
      consultationId: 'consult-today-ali',
    },
    booked(
      'appt-aminetou-today',
      SEED_IDS.patients.aminetou,
      SEED_IDS.doctors.ahmed,
      now,
      '17:30',
      'Première consultation, douleur en haut à gauche',
    ),
    booked(
      'appt-souleymane-tomorrow',
      SEED_IDS.patients.souleymane,
      SEED_IDS.doctors.ahmed,
      past(now, -1, 9, 0),
      '09:00',
      'Surfaçage secteur 3',
    ),
    booked(
      'appt-mohamed-next-week',
      SEED_IDS.patients.mohamed,
      SEED_IDS.doctors.fatimetou,
      past(now, -7, 10, 30),
      '10:30',
      "Contrôle de l'appareil",
    ),
  ];

  const { ali, souleymane } = SEED_IDS.patients;
  const chart = (
    id: string,
    patientId: string,
    toothFdi: number,
    recordedAt: Date,
    entry: Pick<ChartEntry, 'condition' | 'status'> & Partial<ChartEntry>,
  ): ChartEntry => ({
    id,
    patientId,
    toothFdi,
    surfaces: [],
    doctorId: SEED_IDS.doctors.ahmed,
    recordedAt: recordedAt.toISOString(),
    note: null,
    voided: false,
    ...entry,
  });
  const chartEntries: ChartEntry[] = [
    chart('chart-1', ali, 38, aliFirst, { condition: 'missing', status: 'existing' }),
    chart('chart-2', ali, 46, aliFirst, {
      condition: 'filling',
      status: 'completed',
      surfaces: ['O', 'D'],
    }),
    chart('chart-3', ali, 26, aliFirst, {
      condition: 'caries',
      status: 'existing',
      surfaces: ['O'],
    }),
    chart('chart-4', souleymane, 31, souleymaneFirst, {
      condition: 'mobility',
      status: 'existing',
    }),
    chart('chart-5', souleymane, 41, souleymaneFirst, {
      condition: 'mobility',
      status: 'existing',
    }),
  ];

  return {
    collections: {
      patients,
      doctors: DOCTORS,
      staffUsers: USERS,
      roles: SEED_ROLES,
      clinicSettings: [SETTINGS],
      dossiers,
      consultations,
      appointments,
      chartEntries,
      attachments: [],
      credentials: [],
    },
    counters: {
      patientFile: patients.length,
      receipt: consultations.flatMap((c) => c.payments).length,
    },
  };
}
