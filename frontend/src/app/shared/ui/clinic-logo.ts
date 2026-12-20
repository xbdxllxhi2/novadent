import { Component } from '@angular/core';
import { ClinicMark } from './clinic-mark';

/**
 * The clinic's full logo, as drawn in the "Novadent logo" design: the Arabic name, the mark, the
 * wordmark and the lines under it. Its words are artwork, the same in every language, so they are
 * not translated. Every size is in `em`: set the host's font-size (10px = the drawing's own size).
 * Its colours follow the colour scheme (`logo-*` tokens); show it on `bg-logo-ground`.
 */
@Component({
  selector: 'app-clinic-logo',
  imports: [ClinicMark],
  templateUrl: './clinic-logo.html',
  host: {
    class: 'inline-flex flex-col items-center font-logo-text text-logo-navy',
    role: 'img',
    'aria-label': 'Novadent, Clinique Dentaire',
  },
})
export class ClinicLogo {}
