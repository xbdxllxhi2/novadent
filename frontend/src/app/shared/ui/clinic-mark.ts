import { Component } from '@angular/core';

let next = 0;

/**
 * The mark of the clinic's logo: the tooth, the swoosh and the star. Inline, so its colours follow
 * the colour scheme (`--logo-*` in styles.css; a `.print-sheet` keeps the light ones, paper is
 * white). Size it with the host's height and width (the drawing is 316 by 212).
 */
@Component({
  selector: 'app-clinic-mark',
  templateUrl: './clinic-mark.html',
  host: { class: 'block' },
})
export class ClinicMark {
  // Each instance names its own gradients: two marks on a page must not share an id.
  private readonly id = next++;
  protected readonly tooth = `nd-tooth-${this.id}`;
  protected readonly swoosh = `nd-swoosh-${this.id}`;
}
