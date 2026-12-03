import { Permission, ROLE_PERMISSIONS, USER_PERMISSIONS } from '../../core/auth/permission.model';

export interface SettingsLink {
  path: string;
  labelKey: string;
  icon: string;
  anyOf: Permission[];
}

export const SETTINGS_LINKS: SettingsLink[] = [
  {
    path: 'general',
    labelKey: 'settings.general',
    icon: 'pi-building',
    anyOf: ['settings.clinic'],
  },
  { path: 'users', labelKey: 'staff.users', icon: 'pi-users', anyOf: USER_PERMISSIONS },
  {
    path: 'roles',
    labelKey: 'staff.rolesAndPermissions',
    icon: 'pi-shield',
    anyOf: ROLE_PERMISSIONS,
  },
  { path: 'demo', labelKey: 'settings.demo', icon: 'pi-database', anyOf: ['settings.demo'] },
];

/** Any of these opens the settings. */
export const SETTINGS_PERMISSIONS = SETTINGS_LINKS.flatMap((l) => l.anyOf);
