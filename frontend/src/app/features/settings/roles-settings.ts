import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ConfirmationService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import {
  PERMISSION_GROUPS,
  Permission,
  PermissionGroup,
  Role,
  permissionLabelKey,
  withRequired,
  without,
} from '../../core/auth/permission.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { roleLabel } from './role-label';

type RoleDraft = Omit<Role, 'id'> & { id?: string };

interface PermissionGroupView {
  group: PermissionGroup;
  permissions: readonly Permission[];
}

const GROUPS = Object.entries(PERMISSION_GROUPS).map(([group, permissions]) => ({
  group,
  permissions,
})) as PermissionGroupView[];

@Component({
  selector: 'app-roles-settings',
  imports: [FormsModule, TranslocoModule, Button, Checkbox, Dialog, InputText],
  templateUrl: './roles-settings.html',
  host: { class: 'flex flex-col gap-4' },
})
export class RolesSettings implements OnInit {
  protected readonly staff = inject(StaffStore);
  protected readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly transloco = inject(TranslocoService);
  private readonly confirm = inject(ConfirmationService);

  protected readonly groups = GROUPS;
  protected readonly labelKey = permissionLabelKey;

  protected readonly canCreate = computed(() => this.auth.can('role.create'));
  protected readonly roleOpen = signal(false);
  protected readonly role = signal<RoleDraft>(emptyRole());

  ngOnInit(): void {
    this.staff.loadRolesAndUsers();
  }

  protected roleName(role: Role | undefined): string {
    return roleLabel(role, (k) => this.transloco.translate(k));
  }

  protected editRole(r?: Role): void {
    this.role.set(
      r ? { ...r, permissions: [...r.permissions], name: this.roleName(r) } : emptyRole(),
    );
    this.roleOpen.set(true);
  }

  protected userCount(r: Role): number {
    return this.staff.users().filter((u) => u.roleId === r.id).length;
  }

  protected canEdit(r: Role): boolean {
    return !r.locked && this.auth.canAll('role.update', ...r.permissions);
  }

  protected canDelete(r: Role): boolean {
    return !r.builtIn && !this.userCount(r) && this.auth.canAll('role.delete', ...r.permissions);
  }

  protected askDelete(r: Role): void {
    this.confirm.confirm({
      header: this.transloco.translate('staff.deleteRole'),
      message: this.transloco.translate('confirm.deleteRole', { name: this.roleName(r) }),
      icon: 'pi pi-exclamation-triangle',
      accept: () => this.staff.deleteRole(r.id),
    });
  }

  protected hasPermission(p: Permission): boolean {
    return this.role().permissions.includes(p);
  }

  protected heldIn(g: PermissionGroupView): number {
    return g.permissions.filter((p) => this.hasPermission(p)).length;
  }

  /** Ticking brings what the permissions need; unticking takes away what needed them. */
  protected toggle(permissions: readonly Permission[], checked: boolean): void {
    this.role.update((r) => ({
      ...r,
      permissions: checked
        ? withRequired([...r.permissions, ...permissions])
        : without(r.permissions, permissions),
    }));
  }

  protected saveRole(): void {
    const r = this.role();
    if (!r.name.trim() || r.locked) return;
    // Built-in roles keep their translation key as name unless renamed.
    const original = r.id ? this.staff.roles().find((x) => x.id === r.id) : undefined;
    const name =
      original && original.name.startsWith('roles.') && this.roleName(original) === r.name.trim()
        ? original.name
        : r.name.trim();
    const save = () => this.staff.saveRole({ ...r, name }, () => this.roleOpen.set(false));
    if (r.id) this.confirmSave.ask(save);
    else save();
  }
}

function emptyRole(): RoleDraft {
  return {
    name: '',
    builtIn: false,
    locked: false,
    permissions: ['patient.read'],
  };
}
