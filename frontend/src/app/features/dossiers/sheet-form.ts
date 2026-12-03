import {
  DestroyRef,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { InputText } from 'primeng/inputtext';
import { SelectButton } from 'primeng/selectbutton';
import { Textarea } from 'primeng/textarea';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { ConfirmSave } from '../../core/confirm/confirm-save.service';
import { UnsavedChanges } from '../../core/confirm/unsaved-changes.service';
import type { Sheet } from '../../domain/dossiers/dossier.model';
import { SHEET_SECTIONS, SheetSection } from './sheet-sections';

/**
 * The specialty sheet of a dossier, one card per section. Cards read as text; one section at a
 * time is edited on a local draft, confirmed, and the whole sheet is emitted.
 */
@Component({
  selector: 'app-sheet-form',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    InputNumber,
    InputText,
    SelectButton,
    Textarea,
    ToggleSwitch,
  ],
  templateUrl: './sheet-form.html',
  host: { class: 'grid gap-4 xl:grid-cols-2' },
})
export class SheetForm {
  private readonly confirmSave = inject(ConfirmSave);
  private readonly transloco = inject(TranslocoService);

  readonly sheet = input.required<Sheet>();
  readonly readonly = input(false);
  readonly saving = input(false);
  readonly save = output<Sheet>();

  protected readonly editing = signal<SheetSection | null>(null);
  protected readonly draft = signal<Record<string, unknown>>({});
  protected readonly sections = computed(() => SHEET_SECTIONS[this.sheet().kind]);
  protected readonly values = computed(() => this.sheet() as unknown as Record<string, unknown>);
  protected readonly dirty = computed(
    () => JSON.stringify(this.draft()) !== JSON.stringify(this.sheet()),
  );

  constructor() {
    inject(UnsavedChanges).track(() => !!this.editing() && this.dirty(), inject(DestroyRef));
    // A new sheet means loaded or saved: back to reading.
    effect(() => {
      this.draft.set(structuredClone(this.values()));
      this.editing.set(null);
    });
  }

  protected edit(section: SheetSection): void {
    this.draft.set(structuredClone(this.values()));
    this.editing.set(section);
  }

  protected patch(key: string, value: unknown): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected cancel(): void {
    if (this.dirty()) this.confirmSave.discard(() => this.editing.set(null));
    else this.editing.set(null);
  }

  protected submit(section: SheetSection): void {
    if (!this.dirty()) return;
    this.confirmSave.ask(() => this.save.emit(this.draft() as unknown as Sheet), {
      message: 'confirm.saveList',
      params: { list: this.transloco.translate(section.titleKey) },
    });
  }
}
