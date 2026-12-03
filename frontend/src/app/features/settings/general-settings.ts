import { DestroyRef, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { AuthStore } from '../../core/auth/auth.store';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { UnsavedChanges } from '../../core/confirm/unsaved-changes.service';
import type { ClinicSettings } from '../../domain/staff/staff.model';
import { ClinicSettingsStore } from '../../domain/staff/clinic-settings.store';

@Component({
  selector: 'app-general-settings',
  imports: [FormsModule, TranslocoModule, Button, InputNumber, InputText],
  templateUrl: './general-settings.html',
  host: { class: 'flex flex-col gap-4' },
})
export class GeneralSettings {
  protected readonly settings = inject(ClinicSettingsStore);
  protected readonly auth = inject(AuthStore);
  private readonly confirmSave = inject(ConfirmSave);

  protected readonly name = signal('');
  protected readonly address = signal('');
  protected readonly phone = signal('');
  protected readonly consultationFee = signal<number | null>(null);
  protected readonly canManage = computed(() => this.auth.can('settings.clinic'));
  protected readonly editing = signal(false);

  constructor() {
    inject(UnsavedChanges).track(() => this.editing() && this.changed(), inject(DestroyRef));
    effect(() => this.fill(this.settings.settings()));
  }

  protected cancel(): void {
    this.fill(this.settings.settings());
    this.editing.set(false);
  }

  private changed(): boolean {
    const s = this.settings.settings();
    return (
      !!s &&
      (s.name !== this.name() ||
        s.address !== this.address() ||
        s.phone !== this.phone() ||
        s.consultationFee !== this.consultationFee())
    );
  }

  private fill(s: ClinicSettings | null): void {
    if (!s) return;
    this.name.set(s.name);
    this.address.set(s.address);
    this.phone.set(s.phone);
    this.consultationFee.set(s.consultationFee);
  }

  protected save(): void {
    const s = this.settings.settings();
    if (!s) return;
    const next = {
      ...s,
      name: this.name().trim(),
      address: this.address().trim(),
      phone: this.phone().trim(),
      consultationFee: this.consultationFee() ?? 0,
    };
    this.confirmSave.ask(() => this.settings.save(next, () => this.editing.set(false)));
  }
}
