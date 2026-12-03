import { describe, expect, it } from 'vitest';
import { SEED_ROLES } from '../../backends/mock/seed';
import { AuthSession, PERMISSIONS, actsFor, withRequired, without } from './permission.model';

describe('permission dependencies', () => {
  it('adds what a permission is useless without', () => {
    expect(withRequired(['prescription.write'])).toEqual([
      'patient.read',
      'dossier.read',
      'consultation.read',
      'consultation.write',
      'prescription.write',
    ]);
  });

  it('removes what depended on a removed permission, and nothing else', () => {
    const held = withRequired(['prescription.write', 'appointment.create']);
    expect(without(held, ['dossier.read'])).toEqual([
      'patient.read',
      'consultation.read',
      'appointment.read',
      'appointment.create',
    ]);
    expect(
      without(PERMISSIONS, ['patient.read']).every((p) => /^(settings|user|role)/.test(p)),
    ).toBe(true);
  });

  it('keeps the built-in roles complete, and clinical content away from the desk', () => {
    for (const r of SEED_ROLES)
      expect(withRequired(r.permissions)).toHaveLength(r.permissions.length);
    const desk = SEED_ROLES.find((r) => r.name === 'roles.reception')!;
    expect(desk.permissions).not.toContain('dossier.read');
    expect(desk.permissions).not.toContain('treatment.price');
  });
});

describe('whose visits one may work on', () => {
  const session = (doctorId: string | null, locked: boolean) =>
    ({ doctorId, role: { locked } }) as AuthSession;

  it('is their own for a doctor, anyone’s only for an Owner who does not practise', () => {
    expect(actsFor(session('a', false), 'a')).toBe(true);
    expect(actsFor(session('a', false), 'b')).toBe(false);
    expect(actsFor(session('a', true), 'b')).toBe(false);
    expect(actsFor(session(null, true), 'b')).toBe(true);
    expect(actsFor(session(null, false), 'b')).toBe(false);
  });
});
