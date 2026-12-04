import { Location } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';

/** An ancestor page. The page itself is not a crumb: it is the title, repeated last. */
export interface Crumb {
  label: string;
  link: string[];
}

/**
 * Page title strip: where the page sits (crumbs), what it is (title). Action buttons are plain
 * content; `headerTags` goes beside the title and `headerFacts` under it.
 *
 * Pages with crumbs (the detail pages) also get an arrow before the title, Retour: back to wherever the person came from in
 * the app, or up to the parent page when they arrived from outside (a link, a new tab), so it never
 * leaves the app. The desktop shell has no browser bar, so this is its only way back.
 */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, TranslocoModule, Button, Tooltip],
  templateUrl: './page-header.html',
  // No box of its own: the sticky crumbs must stay inside the page, not just inside this strip.
  host: { class: 'contents' },
})
export class PageHeader {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly crumbs = input<Crumb[]>([]);

  protected back(): void {
    // The router numbers its navigations in the history entry: above 1, the previous entry is ours.
    const navigationId = (history.state as { navigationId?: number } | null)?.navigationId ?? 1;
    if (navigationId > 1) {
      this.location.back();
      return;
    }
    void this.router.navigate(this.crumbs().at(-1)?.link ?? ['/']);
  }
}
