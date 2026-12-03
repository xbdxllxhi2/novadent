import { Component, input } from '@angular/core';

/** One labelled value: the label above, the projected value below. Lay several out in a flex row. */
@Component({
  selector: 'app-fact',
  template: `
    <span class="text-meta text-surface-400">{{ label() }}</span>
    <span class="text-caption font-medium text-surface-100"><ng-content /></span>
  `,
  host: { class: 'flex min-w-0 flex-col gap-0.5' },
})
export class Fact {
  readonly label = input.required<string>();
}
