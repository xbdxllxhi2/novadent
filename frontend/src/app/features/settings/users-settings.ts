import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { AuthStore } from '../../core/auth/auth.store';
import { isDoctor } from '../../core/auth/permission.model';
import type { Specialty } from '../../domain/dossiers/dossier.model';
import type { StaffUser } from '../../domain/staff/staff.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { SpecialtyTag } from '../dossiers/specialty-tag';
import { StatusTag } from '../../shared/ui/status-tag';
import { roleLabel } from './role-label';
import { UserDialog, UserDraft, emptyUser } from './user-dialog';

/** Sign-in accounts. An account is switched off rather than deleted: its name stays on records. */
@Component({
  selector: 'app-users-settings',
  imports: [TranslocoModule, Button, TableModule, SpecialtyTag, StatusTag, UserDialog],
  templateUrl: './users-settings.html',
  host: { class: 'block' },
})
export class UsersSettings implements OnInit {
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);
  private readonly transloco = inject(TranslocoService);

  protected readonly canCreate = computed(() => this.auth.can('user.create'));
  protected readonly open = signal(false);
  protected readonly editing = signal<UserDraft>(emptyUser());

  ngOnInit(): void {
    this.staff.loadRolesAndUsers();
  }

  protected roleName(u: StaffUser): string {
    return roleLabel(this.staff.roleById().get(u.roleId), (k) => this.transloco.translate(k));
  }

  protected specialties(u: StaffUser): Specialty[] {
    return isDoctor(u, this.staff.roleById().get(u.roleId)) ? u.specialties : [];
  }

  /** Accounts holding more rights than the reader are not theirs to manage. */
  protected canEdit(u: StaffUser): boolean {
    return this.auth.canAll(
      'user.update',
      ...(this.staff.roleById().get(u.roleId)?.permissions ?? []),
    );
  }

  protected edit(u?: StaffUser): void {
    this.editing.set(u ?? emptyUser());
    this.open.set(true);
  }
}
