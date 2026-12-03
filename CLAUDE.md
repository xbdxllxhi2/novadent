# Novadent

Dental clinic management system for one multi-doctor clinic in Mauritania. Languages fr (default),
ar (RTL), en. Currency MRU as integers, never decimals. Patient names are stored in both Latin and
Arabic script. Roles are named bundles of permissions; code checks permissions, never role names.

## Scope (kept deliberately small)

- Two kinds of work, clearly separated: **Accueil** (reception: demographics, appointments,
  register a visit, charge the consultation fee, collect payments) and **Medecin** (doctor: pick
  or open the fiche when taking charge, run the consultation, write the ordonnance, price the
  treatment, book the next appointment). The Owner holds both.
- **Professional secrecy**: `dossier.read` gates every piece of clinical content (fiches, acts,
  observations, prescriptions, medical alerts). The desk never holds it: the mock backend blanks
  those fields in what it returns, the desk registers a visit without choosing a fiche, and the
  desk's consultation view is the money card only.
- **Rendez-vous** are deliberately light: patient, doctor, `startsAt`, reason, status
  `planned | honored | cancelled`. No chairs, durations or conflicts. The desk checks a patient in
  from today's list (pre-filled registration marks the appointment honored). `/agenda` has day,
  week and month views with a doctor filter (doctors land on their own, the desk on everyone).
- Two amounts on a visit, two owners: `consultationFee` belongs to the desk (pre-filled from
  `ClinicSettings.consultationFee`, collectable on arrival) and `treatmentAmount` belongs to the
  doctor in charge, who alone can set or change it. The desk collects against the total.
- **Settings are admin-only**: each `/settings` page has its own permission (`settings.clinic`,
  `user.*`, `role.*`; see `features/settings/settings-links.ts`); there is no read-only view. The text is large by design, with no size setting.
- **Accounts**: an admin creates them (Users) with a role and a first password. There is no separate list of
  doctors: a role with `consultation.write` makes the user a doctor, whose `Doctor` record (what visits point to)
  the backend creates, renames and switches off with the account, never deletes. Only the Owner role (locked) may
  hold it without practising, and then acts on anyone's visits (`actsFor`). Rules enforced by the mock backend: unique usernames, 8+ characters, nobody grants or edits more
  rights than they hold, nobody changes their own role or switches themselves off. The mock keeps PBKDF2
  hashes in `credentials` (`backends/mock/passwords.ts`); there is no sign-in
  without a password.
  In production Keycloak owns passwords.
- **Historique** (`/history`): every visit, filtered by patient, period, doctor and payment (filters live in the
  URL). It is where the desk collects what is still owed from past days.
- **Receipts**: each payment is a `Payment` in `Consultation.payments` with its own number (`R-000001`) and the
  visit's amounts copied at that moment, so a reprint never changes. `/print/receipt/:id/:paymentId` needs
  `receipt.print` and shows amounts only, nothing clinical.
- A **patient** has demographics only. Clinical content lives in **dossiers** ("fiches"), one per
  specialty: `general` (soins dentaires / omnipraticien), `perio` (parodontologie), `ortho`
  (orthodontie). The same patient can hold several fiches, each with its own specialty sheet.
- `/patients/:id` is tabbed for clinicians (`?tab=`: overview, dossiers, chart,
  care, prescriptions, documents, visits, appointments), one aspect of the patient file each. Without `dossier.read` it is a single page.
- A **consultation** is one visit attached to a fiche: `waiting -> in-progress -> done`
  (or `cancelled` by the desk). It carries the acts, observations, prescription text and the money
  fields (`consultationFee`, `treatmentAmount`, `paid`, `payments`). Today's consultations are the queue shown on `/reception` and `/my-day`.
- **Schema dentaire**: append-only `ChartEntry` list folded by `domain/clinical/chart-derivation.ts`;
  mistakes are voided by the doctor who recorded them. `features/odontogram/tooth-chart` (select
  surfaces, one click on the observation) is a patient tab and a dialog on the consultation page.
- **Documents** (X-rays, scans, photos, PDF, STL, DICOM, 50 MB each) are clinical content too:
  `dossier.read`, `document.add`, `document.delete`, never the desk. The mock keeps the bytes in IndexedDB (`mock-files.ts`).
- Not in scope anymore (removed on purpose): scheduler, treatment plans, invoices and reports,
  tasks/messages, chairs, opening hours, procedure catalog.

## Layout

- `frontend/` : Angular 21 app. Currently the only part that exists. Built against mock backends.
  Also holds the `Dockerfile`, `nginx.conf`, `security-headers.inc` and `runtime-config.sh`.
- `charts/novadent-frontend/` : Helm chart (image tag required, `config.backend` mock|remote).
- `.github/workflows/` : `tests.yml` (format, vitest, build), `publish-image.yml` (GHCR image
  `sha-<short>` on main), `publish-chart.yml` (OCI chart on `charts/**` changes; bump `version`).
- `backend/` : Spring Boot 4 / Java 21 API (later). `desktop/` : Tauri 2 shell (later).
- Deployment lives in the separate ArgoCD repo `D:\projects\ai assistant project\ai-deploy`
  (`envs/dev/applications/stacks/novadent`, `envs/dev/values/novadent-frontend.yaml`,
  namespace `dev-novadent`, host `novadent.ould-abdellahi.com`).

## Runtime configuration

`public/config.js` is rewritten at container start from `BACKEND_MODE`, `API_BASE_URL`,
`KEYCLOAK_ISSUER`, `KEYCLOAK_CLIENT_ID`. `environment.ts` reads `window.__APP_CONFIG__.backend`
and selects the mock adapters when it is `mock`; the dev server uses
`environment.development.ts` instead. There is no demo content:
the seed is the three accounts (`ahmed` Owner and doctor, `fatimetou` doctor, `mariem` reception), their
roles and the consultation fee. Only password hashes are in `seed.ts`; never commit a password.
Changing `SEED_VERSION` erases everything entered in each browser, patients included.

## Frontend stack

- **Angular 21**, standalone components only, **zoneless**, signals everywhere (`signal`, `computed`,
  `effect`, `input()`, `output()`, `model()`), `inject()` only (no constructor parameters).
- **PrimeNG 21** with the Aura preset extended in `frontend/src/app/core/theme/novadent-preset.ts`.
  Dark mode is the `.dark` class on `<html>` (`darkModeSelector: '.dark'`).
- **Tailwind CSS v4**, CSS-first (`@theme` in `frontend/src/styles.css`, no `tailwind.config.js`),
  with `tailwindcss-primeui` so utilities alias PrimeNG tokens.
- **Transloco 8** for i18n, JSON files in `frontend/public/i18n/{en,fr,ar}.json`.
- **vitest** (jsdom) for unit tests, **Prettier** for formatting. npm with `legacy-peer-deps=true`
  in `frontend/.npmrc` (npm 10.9 fails on the vitest peer chain otherwise).

## Conventions (frontend)

- **Read `.claude/skills/novadent-theme/SKILL.md` before any UI work**: tokens, layout, how data is shown, asked for
  and changed. New UI preferences from the user go there.
- File names without `.component`: `patients-page.ts` + `patients-page.html`, class `PatientsPage`.
  Other suffixes carry meaning: `*.store.ts`, `*.service.ts`, `*.pipe.ts`, `*.model.ts`, `*.guard.ts`,
  `*-backend.ts`, `*.spec.ts`. `templateUrl` is always a separate file.
- Styling is Tailwind utilities in templates plus `styles.css`. Component CSS only for the
  odontogram SVG. Use `host: { class: '...' }` instead of wrapper divs.
- **Backend seams** (six: `AuthBackend`, `StaffBackend`, `PatientsBackend`, `DossiersBackend`,
  `ClinicalBackend`, `AppointmentsBackend`):
  `domain/<ctx>/<x>-backend.ts` is an `abstract class` (the DI token) whose methods return
  `Observable<T>`. `backends/mock/mock-<x>-backend.ts` and `backends/remote/remote-<x>-backend.ts`
  extend it. `app.config.ts` picks one per seam from `environment.backend`. Remote adapters are
  stubs until the backend phase.
- **Mock state** lives in `localStorage` under `novadent.mock.<collection>` through
  `backends/mock/mock-db.ts`, seeded by `seed.ts` (fixed data, versioned). Mock backends enforce
  permissions, status transitions and doctor ownership (a doctor only works their own visits)
  like the real API will.
- **Stores** (`*.store.ts`, `providedIn: 'root'`) wrap a seam, expose signals, subscribe with
  `{ next, error }`, and report every mutation through `NotifyService`.
- **Effects**: a store method called from an `effect` must read its own signals through `untracked`
  (otherwise the page reloads forever), and dialogs reset only on opening:
  `if (this.visible()) untracked(() => this.reset())`.
- **Permissions**: `core/auth/permission.model.ts` is the fixed list, one permission per action, in `PERMISSION_GROUPS`,
  with what each one depends on in `REQUIRES` (the role editor ticks and unticks accordingly, the backend refuses an
  incomplete role). A new action gets its own permission, three labels, a check in the mock and a gated button. Guard routes with
  `permissionGuard('x.y')`, hide UI with `*appHasPermission="'x.y'"` or `auth.can('x.y')`.
- **Colors**: the surface scale is inverted and shared by both schemes (950 = page background,
  0 = strongest text), so templates never use `dark:` for colors. In raw CSS or keyframes use
  `var(--p-*)` (PrimeNG runtime tokens); `var(--color-*)` does not exist at runtime.
- **Queues**: `visit-head` + `visit-row` (one `QUEUE_COLUMNS` grid, inside an `@container`) list the day on
  `/reception` and `/my-day`: same columns in every list, stacked when narrow, page buttons projected.
  Histories use `visit-table`.
- **Changing data takes intent, then confirmation**: recorded content reads as text (or disabled fields)
  until `Modifier`, or lives in a dialog; saving a change goes through `core/confirm/confirm-save.service`
  (`ask`, and `discard` before dropping typed text). Same for payments, fees, chart entries, uploads and
  starting a visit. A visit in progress with nothing recorded opens directly in edit mode.
- **Font**: IBM Plex Sans (Arabic: IBM Plex Sans Arabic) everywhere; `.num` only adds tabular digits.
- **Moments are instants**: stored as ISO timestamps with timezone (`startsAt`, `arrivedAt`), shown in the user's
  own timezone and always with it (`10:30 GMT+0`, from `appDate: 'time' | 'dateTime'`). "Today" is the user's
  local day turned into bounds by `localDays()`; backends filter on `from`/`to` instants. Only a birth date
  is a plain date.
- **Unsaved text**: a page that edits text calls `inject(UnsavedChanges).track(...)` and its route has
  `unsavedChangesGuard`; leaving, signing out and closing the tab then ask first.
- **Page identity**: detail pages start with `app-page-header` and its `crumbs` (Patients > patient > fiche >
  consultation); the title says what the page is, the patient card comes below it.
- The fiche sheet is described in `features/dossiers/sheet-sections.ts`: one card per section, each edited
  on its own.
- **Placeholders** name the field (`Numéro de dossier`), never a sample value.
- **French is written with its accents** everywhere: `fr.json`, `primeng-translations.ts`, the seed.
- **Patient search** takes one criterion per field (`PatientFilter`: name, phone, fileNumber), combined with
  AND. `features/patients/patient-search` is the picker used by the top bar and the dialogs.
- **Structured data**: never run values together on one unlabelled line. Use columns
  (`appointment-table`, `visit-table`), a `dl`, or `shared/ui/fact` (label above value); page headers
  use `features/patients/patient-facts`. The printed ordonnance shows the
  patient's name and age (no label, no file number) and the doctor's name under the signature space.
- **Type sizes** are role tokens: `text-fine`, `text-meta`, `text-caption`, `text-ui`, `text-ui-lg`,
  `text-body`. Never `text-[Npx]` except display one-offs.
- **i18n**: every user-facing string goes through Transloco, keys at depth 2 (`namespace.key`),
  all three files kept key-parallel (a spec enforces it). No emoji and no em dashes in UI strings.
  Use logical utilities (`ps-`, `ms-`, `start-0`, `text-start`) so Arabic mirrors correctly.
- **Money**: integer MRU, formatted by `money` pipe (no decimals). Dates/times: ISO strings in
  models, `Intl` formatting through `core/i18n/formats.ts` with `fr-MR`, `ar-MR-u-nu-latn`, `en-MR`.
  Months are always written in letters (`27 nov. 2026`), never numeric; the weekday comes first
  (`ven. 27 nov. 2026`) except on birth dates (`birth` style). Pickers use `D d M yy` (`d M yy` for a birth date).
- Future Tauri: no `window.open`, no hard reload on deep routes, printing is the
  `/print/prescription/:id` route.

## Verifying changes

- `npm test` covers the pure logic (consultation math, text normalization, formats, mock-db,
  i18n parity).
- Screens are checked in a real browser: start `npm start`, then drive http://localhost:4200 with a
  Playwright script (sign in with a username and password; ask the user for them, or write a
  known credential into `novadent.mock.credentials` of the headless profile), read console errors and look at the screenshots. No
  Playwright browsers are downloaded on this machine: launch with `channel: 'msedge'`. Each
  headless run starts from a fresh profile, so it starts with
  no patient: the script creates what it needs. PrimeNG button
  names do not match `exact: true` role queries; use the loose form.
- Run `npm test` from `D:\...` with an uppercase drive letter: from `d:\...` every file fails with
  "Vitest failed to find the runner".
- If the dev server stops picking up new files, kill the port 4200 listener and start it again.

## Commands

```powershell
cd frontend
Copy-Item src/environments/environment.development.ts.example src/environments/environment.development.ts  # once
npm install
npm start          # mock backend, http://localhost:4200
npm test           # vitest
npm run build      # production build
npm run format
```
