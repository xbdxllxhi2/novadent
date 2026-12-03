import { Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import type { Specialty } from '../../domain/dossiers/dossier.model';
import { StatusTag, StatusTone } from '../../shared/ui/status-tag';

export const SPECIALTY_TONE: Record<Specialty, StatusTone> = {
  general: 'primary',
  perio: 'success',
  ortho: 'info',
};

export const SPECIALTY_ICON: Record<Specialty, string> = {
  general: 'pi-briefcase',
  perio: 'pi-heart',
  ortho: 'pi-sliders-h',
};

@Component({
  selector: 'app-specialty-tag',
  imports: [TranslocoModule, StatusTag],
  template: `<app-status-tag [tone]="tone()">{{
    'specialty.' + specialty() | transloco
  }}</app-status-tag>`,
  host: { class: 'inline-flex' },
})
export class SpecialtyTag {
  readonly specialty = input.required<Specialty>();
  protected readonly tone = computed(() => SPECIALTY_TONE[this.specialty()]);
}
