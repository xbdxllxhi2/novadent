import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Password } from 'primeng/password';
import { Select } from 'primeng/select';
import { AuthStore } from '../../core/auth/auth.store';
import { APP_LANGS, AppLang, LocaleStore } from '../../core/i18n/locale.store';
import { ThemeToggle } from '../../core/theme/theme-toggle';
import { ClinicLogo } from '../../shared/ui/clinic-logo';

const LANG_LABELS: Record<AppLang, string> = { fr: 'Français', ar: 'العربية', en: 'English' };

/** Username and password. */
@Component({
  selector: 'app-sign-in-page',
  imports: [
    FormsModule,
    TranslocoModule,
    Button,
    InputText,
    Password,
    Select,
    ThemeToggle,
    ClinicLogo,
  ],
  templateUrl: './sign-in-page.html',
  host: { class: 'grid min-h-full bg-surface-950 lg:grid-cols-2' },
})
export class SignInPage {
  protected readonly auth = inject(AuthStore);
  protected readonly locale = inject(LocaleStore);

  /** Bound from the query string by withComponentInputBinding. */
  readonly returnUrl = input<string>('/');

  protected readonly langOptions = APP_LANGS.map((code) => ({ code, label: LANG_LABELS[code] }));

  protected readonly username = signal('');
  protected readonly password = signal('');

  protected submit(): void {
    if (!this.username().trim() || !this.password()) return;
    this.auth.login(this.username(), this.password(), this.returnUrl() || '/');
  }
}
