import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import {
  AutoComplete,
  AutoCompleteCompleteEvent,
  AutoCompleteSelectEvent,
} from 'primeng/autocomplete';
import { LocaleStore } from '../../core/i18n/locale.store';
import {
  PATIENT_SEARCH_FIELDS,
  Patient,
  PatientSearchField,
} from '../../domain/patients/patient.model';
import { PatientsBackend } from '../../domain/patients/patients-backend';
import { PatientName, patientDisplayName } from '../../shared/ui/patient-name';
import { PhonePipe } from '../../shared/ui/phone.pipe';

const MIN_LENGTH: Record<PatientSearchField, number> = { name: 2, phone: 3, fileNumber: 1 };

/** Finds one patient by one criterion at a time: name, phone or file number. */
@Component({
  selector: 'app-patient-search',
  imports: [FormsModule, TranslocoModule, AutoComplete, PatientName, PhonePipe],
  templateUrl: './patient-search.html',
  host: {
    class:
      'flex min-w-0 flex-wrap items-center rounded-lg sm:h-[42px] sm:flex-nowrap border border-[var(--p-inputtext-border-color)] bg-[var(--p-inputtext-background)] focus-within:border-primary',
  },
})
export class PatientSearch {
  private readonly backend = inject(PatientsBackend);
  private readonly locale = inject(LocaleStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly autofocus = input(false);
  readonly picked = output<Patient>();

  protected readonly field = signal<PatientSearchField>('name');
  protected readonly query = signal<string | Patient | null>(null);
  protected readonly suggestions = signal<Patient[]>([]);
  protected readonly minLength = computed(() => MIN_LENGTH[this.field()]);
  protected readonly fields = PATIENT_SEARCH_FIELDS;
  protected readonly patientLabel = (p: Patient): string =>
    patientDisplayName(p, this.locale.lang());

  protected setField(field: PatientSearchField): void {
    this.field.set(field);
    this.clear();
    const box = this.host.nativeElement.querySelector('input');
    if (!box) return;
    // PrimeNG does not rewrite text that was typed but never selected.
    box.value = '';
    box.focus();
  }

  protected search(event: AutoCompleteCompleteEvent): void {
    const field = this.field();
    this.backend.search({ [field]: event.query }, { limit: 8 }).subscribe({
      next: (list) => {
        if (this.field() === field) this.suggestions.set(list);
      },
      error: () => this.suggestions.set([]),
    });
  }

  protected pick(event: AutoCompleteSelectEvent): void {
    this.clear();
    this.picked.emit(event.value as Patient);
  }

  private clear(): void {
    this.query.set(null);
    this.suggestions.set([]);
  }
}
