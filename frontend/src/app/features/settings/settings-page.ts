import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth.store';
import { PageHeader } from '../../shared/ui/page-header';
import { SETTINGS_LINKS } from './settings-links';

@Component({
  selector: 'app-settings-page',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslocoModule, PageHeader],
  templateUrl: './settings-page.html',
  host: { class: 'block' },
})
export class SettingsPage {
  private readonly auth = inject(AuthStore);
  protected readonly links = computed(() =>
    SETTINGS_LINKS.filter((l) => this.auth.canAny(...l.anyOf)),
  );
}
