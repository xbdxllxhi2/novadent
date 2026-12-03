import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { MultiSelect } from 'primeng/multiselect';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { runsConsultations } from '../../core/auth/permission.model';
import { SPECIALTIES } from '../../domain/dossiers/dossier.model';
import {
  MIN_PASSWORD_LENGTH,
  StaffUser,
  USERNAME_PATTERN,
  doctorName,
} from '../../domain/staff/staff.model';
import { StaffStore } from '../../domain/staff/staff.store';
import { roleLabel } from './role-label';

export type UserDraft = Omit<StaffUser, 'id'> & { id?: string };

/** Without the characters people misread when copying by hand (0/O, 1/l/I). */
const PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Creates or edits one staff member: who, which role, how they sign in and, when the role runs
 * consultations, the doctor they are on visits and printed documents.
 */
@Component({
  selector: 'app-user-dialog',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    Dialog,
    InputText,
    MultiSelect,
    Select,
    ToggleSwitch,
  ],
  templateUrl: './user-dialog.html',
})
export class UserDialog {
  protected readonly staff = inject(StaffStore);
  private readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);
  private readonly transloco = inject(TranslocoService);

  readonly visible = model(false);
  readonly user = input.required<UserDraft>();

  protected readonly draft = signal<UserDraft>(emptyUser());
  protected readonly password = signal('');
  protected readonly submitted = signal(false);
  protected readonly minLength = MIN_PASSWORD_LENGTH;

  protected readonly isNew = computed(() => !this.draft().id);
  protected readonly canSetPassword = computed(
    () => this.isNew() || this.auth.can('user.password'),
  );
  /** Nobody changes their own role or switches themselves off. */
  protected readonly isSelf = computed(() => this.draft().id === this.auth.user()?.id);
  protected readonly roleOptions = computed(() =>
    this.staff
      .roles()
      .filter((r) => this.auth.canAll(...r.permissions))
      .map((r) => ({ id: r.id, label: roleLabel(r, (k) => this.transloco.translate(k)) })),
  );
  protected readonly specialtyOptions = computed(() =>
    this.visible()
      ? SPECIALTIES.map((id) => ({ id, label: this.transloco.translate('specialty.' + id) }))
      : [],
  );
  private readonly role = computed(() => this.staff.roleById().get(this.draft().roleId));
  /** A role that runs consultations makes the person a doctor: their name is then on visits. */
  protected readonly isDoctor = computed(() => {
    const role = this.role();
    return !!role && runsConsultations(role);
  });
  protected readonly shownAs = computed(() => doctorName(this.draft().displayName));
  protected readonly usernameValid = computed(() => USERNAME_PATTERN.test(this.draft().username));
  protected readonly passwordValid = computed(() =>
    this.isNew() || this.password() ? this.password().length >= MIN_PASSWORD_LENGTH : true,
  );
  private readonly valid = computed(
    () =>
      !!this.draft().displayName.trim() &&
      !!this.draft().roleId &&
      this.usernameValid() &&
      this.passwordValid(),
  );

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        this.draft.set({ ...this.user() });
        this.password.set('');
        this.submitted.set(false);
      });
    });
  }

  protected patch(patch: Partial<UserDraft>): void {
    this.draft.update((u) => ({ ...u, ...patch }));
  }

  protected generate(): void {
    const random = crypto.getRandomValues(new Uint32Array(12));
    this.password.set(
      [...random].map((n) => PASSWORD_ALPHABET[n % PASSWORD_ALPHABET.length]).join(''),
    );
  }

  protected submit(): void {
    this.submitted.set(true);
    if (!this.valid()) return;
    const u = this.draft();
    const save = () =>
      this.staff.saveUser(
        { ...u, displayName: u.displayName.trim() },
        this.password() || null,
        () => {
          this.visible.set(false);
          // Own name changed: the session shows it.
          if (this.isSelf()) void this.auth.restore();
        },
      );
    if (u.id) this.confirmSave.ask(save);
    else save();
  }
}

export function emptyUser(): UserDraft {
  return {
    username: '',
    displayName: '',
    roleId: '',
    nameArabic: '',
    specialties: [],
    active: true,
  };
}
