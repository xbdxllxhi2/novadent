import { beforeEach, describe, expect, it } from 'vitest';
import type { StaffUser } from '../../domain/staff/staff.model';
import { MockDb } from './mock-db';
import { SEED_IDS, SEED_VERSION } from './seed';

describe('MockDb', () => {
  beforeEach(() => localStorage.clear());

  it('starts with the staff, each with a password, and no patient', () => {
    const db = new MockDb();
    expect(db.meta()?.seedVersion).toBe(SEED_VERSION);
    expect(db.collection('roles').all()).toHaveLength(3);
    expect(db.collection('doctors').all()).toHaveLength(1);
    const users = db.collection('staffUsers').all();
    expect(users).toHaveLength(2);
    for (const u of users) expect(db.collection('credentials').get(u.id)).toBeDefined();
    for (const name of ['patients', 'dossiers', 'consultations', 'appointments'] as const)
      expect(db.collection(name).all()).toEqual([]);
  });

  it('persists writes and returns clones', () => {
    const users = new MockDb().collection<StaffUser>('staffUsers');
    const id = SEED_IDS.users.reception;
    users.require(id).displayName = 'mutated copy';
    expect(users.get(id)?.displayName).not.toBe('mutated copy');
    users.update(id, { displayName: 'saved' });
    expect(new MockDb().collection<StaffUser>('staffUsers').get(id)?.displayName).toBe('saved');
  });

  it('counts sequences from one, across reloads', () => {
    expect(new MockDb().nextSequence('patientFile')).toBe(1);
    expect(new MockDb().nextSequence('patientFile')).toBe(2);
  });

  it('starts over when the stored version differs', () => {
    new MockDb().collection('staffUsers').remove(SEED_IDS.users.reception);
    localStorage.setItem(
      'novadent.mock.meta',
      JSON.stringify({ seedVersion: -1, seededAt: '2020-01-01' }),
    );
    expect(new MockDb().collection('staffUsers').all()).toHaveLength(2);
  });
});
