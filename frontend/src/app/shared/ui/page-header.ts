import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';

/** An ancestor page. The page itself is not a crumb: it is the title, repeated last. */
export interface Crumb {
  label: string;
  link: string[];
}

/**
 * Page title strip: where the page sits (crumbs), what it is (title). Action buttons are plain
 * content; `headerTags` goes beside the title and `headerFacts` under it.
 */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, TranslocoModule],
  templateUrl: './page-header.html',
  // No box of its own: the sticky crumbs must stay inside the page, not just inside this strip.
  host: { class: 'contents' },
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly crumbs = input<Crumb[]>([]);
}
