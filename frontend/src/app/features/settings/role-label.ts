import type { Role } from '../../core/auth/permission.model';

/** Built-in roles carry a translation key as their name, custom ones plain text. */
export function roleLabel(role: Role | undefined, translate: (key: string) => string): string {
  if (!role) return '';
  return role.name.startsWith('roles.') ? translate(role.name) : role.name;
}
