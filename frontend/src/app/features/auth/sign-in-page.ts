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

const LANG_LABELS: Record<AppLang, string> = { fr: 'Français', ar: 'العربية', en: 'English' };

/** Username and password. Replaced by the Keycloak redirect in the backend phase. */
@Component({
  selector: 'app-sign-in-page',
  imports: [FormsModule, TranslocoModule, Button, InputText, Password, Select, ThemeToggle],
  templateUrl: './sign-in-page.html',
  host: { class: 'flex min-h-full items-center justify-center bg-surface-950 p-6' },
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
