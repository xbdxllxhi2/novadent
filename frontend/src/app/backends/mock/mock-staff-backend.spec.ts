import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Role } from '../../core/auth/permission.model';
import type { Doctor, DoctorProfile, StaffUser, UserInput } from '../../domain/staff/staff.model';
import { MockAuthBackend } from './mock-auth-backend';
import { MockDb } from './mock-db';
import { MockStaffBackend } from './mock-staff-backend';
import { Credential, createCredential } from './passwords';
import { SEED_IDS } from './seed';

const USER = { username: 'khadija', displayName: 'Khadija Ba', active: true };

describe('accounts and roles', () => {
  let auth: MockAuthBackend;
  let staff: MockStaffBackend;

  beforeEach(async () => {
    localStorage.clear();
    auth = TestBed.inject(MockAuthBackend);
    staff = TestBed.inject(MockStaffBackend);
    const owner = await createCredential(SEED_IDS.users.owner, 'motdepasse0');
    TestBed.inject(MockDb).collection<Credential>('credentials').upsert(owner);
    await signInAsOwner();
  });

  const signInAsOwner = () => firstValueFrom(auth.login('docteur', 'motdepasse0'));

  const save = (user: UserInput, password: string | null, doctor: DoctorProfile | null = null) =>
    firstValueFrom(staff.saveUser(user, password, doctor));
  const doctorOf = (u: StaffUser) =>
    u.doctorId ? TestBed.inject(MockDb).collection<Doctor>('doctors').get(u.doctorId) : undefined;
  const limitedRole = () =>
    firstValueFrom(
      staff.saveRole({
        name: 'RH',
        builtIn: false,
        locked: false,
        permissions: [
          'patient.read',
          'user.create',
          'user.update',
          'user.password',
          'role.create',
          'role.update',
        ],
      }),
    );

  it('signs in with the right password only, and never stores it', async () => {
    const u = await save({ ...USER, roleId: SEED_IDS.roles.reception }, 'motdepasse1');
    const session = await firstValueFrom(auth.login(' Khadija ', 'motdepasse1'));
    expect(session.user.id).toBe(u.id);
    await expect(firstValueFrom(auth.login('khadija', 'autre-chose'))).rejects.toMatchObject({
      code: 'badCredentials',
    });
    expect(JSON.stringify(localStorage)).not.toContain('motdepasse1');
  });

  it('refuses weak passwords, taken usernames and changes to your own access', async () => {
    const roleId = SEED_IDS.roles.reception;
    await expect(save({ ...USER, roleId }, 'court')).rejects.toMatchObject({
      code: 'weakPassword',
    });
    await expect(
      save({ ...USER, username: 'secretaire', roleId }, 'motdepasse1'),
    ).rejects.toMatchObject({ code: 'usernameTaken' });
    const me = TestBed.inject(MockDb)
      .collection<StaffUser>('staffUsers')
      .require(SEED_IDS.users.owner);
    await expect(save({ ...me, active: false }, null)).rejects.toMatchObject({
      code: 'ownAccount',
    });
  });

  it('never lets someone hand out, or take over, more rights than they hold', async () => {
    const role = await limitedRole();
    await save({ ...USER, roleId: role.id }, 'motdepasse1');
    await firstValueFrom(auth.login('khadija', 'motdepasse1'));
    const owner = TestBed.inject(MockDb)
      .collection<StaffUser>('staffUsers')
      .require(SEED_IDS.users.owner);
    const forbidden = { code: 'forbidden' };
    await expect(save({ ...owner }, 'nouveau-mdp')).rejects.toMatchObject(forbidden);
    await expect(
      save({ ...USER, username: 'x-user', roleId: SEED_IDS.roles.owner }, 'motdepasse1'),
    ).rejects.toMatchObject(forbidden);
    const wider: Role = { ...role, permissions: [...role.permissions, 'dossier.read'] };
    await expect(firstValueFrom(staff.saveRole(wider))).rejects.toMatchObject(forbidden);
  });

  it('refuses a role whose permissions miss what they depend on', async () => {
    const role = { name: 'X', builtIn: false, locked: false };
    await expect(
      firstValueFrom(staff.saveRole({ ...role, permissions: ['patient.update'] })),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('keeps creating, editing and resetting passwords apart', async () => {
    const role = await firstValueFrom(
      staff.saveRole({
        name: 'RH',
        builtIn: false,
        locked: false,
        permissions: ['user.update'],
      }),
    );
    const other = await save({ ...USER, username: 'other', roleId: role.id }, 'motdepasse1');
    await save({ ...USER, roleId: role.id }, 'motdepasse1');
    await firstValueFrom(auth.login('khadija', 'motdepasse1'));
    const forbidden = { code: 'forbidden' };
    await expect(save({ ...other }, 'nouveau-mdp')).rejects.toMatchObject(forbidden);
    await expect(
      save({ ...USER, username: 'third', roleId: role.id }, 'motdepasse1'),
    ).rejects.toMatchObject(forbidden);
    await expect(save({ ...other, displayName: 'Autre' }, null)).resolves.toMatchObject({
      displayName: 'Autre',
    });
  });

  it('makes a doctor of whoever runs consultations, and keeps the record afterwards', async () => {
    const profile: DoctorProfile = { nameArabic: 'د. خديجة با', specialties: ['perio', 'ortho'] };
    const roleId = SEED_IDS.roles.doctor;
    const u = await save({ ...USER, roleId }, 'motdepasse1', profile);
    expect(doctorOf(u)).toMatchObject({ nameLatin: 'Dr Khadija Ba', ...profile, active: true });
    const session = await firstValueFrom(auth.login('khadija', 'motdepasse1'));
    expect(session.doctorId).toBe(u.doctorId);

    await signInAsOwner();
    const moved = await save({ ...u, roleId: SEED_IDS.roles.reception }, null);
    expect(moved.doctorId).toBe(u.doctorId);
    expect(doctorOf(moved)).toMatchObject({ ...profile, active: false });
    const desk = await firstValueFrom(auth.login('khadija', 'motdepasse1'));
    expect(desk.doctorId).toBeNull();

    await signInAsOwner();
    const back = await save({ ...moved, roleId }, null, profile);
    expect(back.doctorId).toBe(u.doctorId);
    expect(doctorOf(back)?.active).toBe(true);
  });

  it('follows a role that starts running consultations', async () => {
    const role = await firstValueFrom(
      staff.saveRole({ name: 'X', builtIn: false, locked: false, permissions: ['patient.read'] }),
    );
    const u = await save({ ...USER, roleId: role.id }, 'motdepasse1');
    expect(u.doctorId).toBeNull();
    await firstValueFrom(
      staff.saveRole({
        ...role,
        permissions: ['patient.read', 'dossier.read', 'consultation.read', 'consultation.write'],
      }),
    );
    const now = TestBed.inject(MockDb).collection<StaffUser>('staffUsers').require(u.id);
    expect(doctorOf(now)).toMatchObject({ nameLatin: 'Dr Khadija Ba', active: true });
  });

  it('lets the Owner stop practising without losing the doctor', async () => {
    const me = TestBed.inject(MockDb)
      .collection<StaffUser>('staffUsers')
      .require(SEED_IDS.users.owner);
    const saved = await save(me, null, null);
    expect(saved.doctorId).toBe(SEED_IDS.doctors.owner);
    expect(doctorOf(saved)?.active).toBe(false);
  });

  it('deletes only custom roles nobody holds', async () => {
    const role = await limitedRole();
    const user = await save({ ...USER, roleId: role.id }, 'motdepasse1');
    await expect(firstValueFrom(staff.deleteRole(role.id))).rejects.toMatchObject({
      code: 'roleInUse',
    });
    await save({ ...user, roleId: SEED_IDS.roles.reception }, null);
    await firstValueFrom(staff.deleteRole(role.id));
    await expect(firstValueFrom(staff.deleteRole(SEED_IDS.roles.reception))).rejects.toMatchObject({
      code: 'forbidden',
    });
  });
});
