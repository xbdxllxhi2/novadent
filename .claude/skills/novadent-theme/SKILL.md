---
name: novadent-theme
description: "The Novadent design system: palette tokens, typography, layout and component idioms, how data is shown and changed, i18n/RTL rules, and how UI work is checked. Read BEFORE building or styling ANY UI in this repo, so every addition looks and behaves like the rest of the app."
---

# Novadent: the app's visual formula

Novadent is the management app of a dental clinic in Mauritania. Clinical teal on cool neutral
surfaces, large text, plain labels: people read it at a desk, between two patients. Everything below
is already wired. Reuse it, never restate hex values in templates.

Adapted from the `deyloul-theme` skill (same construction, different brand). Deyloul's gold palette,
Kufic marks, serif and mono fonts, charts, mobile and Keycloak themes do not apply here.
`CLAUDE.md` holds the product scope and code conventions; this file holds how the UI looks and behaves.

## Color: tokens only, never hex in templates

Source of truth: `frontend/src/app/core/theme/novadent-preset.ts` (PrimeNG Aura preset). The surface
scale is INVERTED and shared by both schemes: **950 = page background, 0 = strongest text**, so
templates never need scheme-conditional classes.

| Role | Utility | Light | Dark |
|---|---|---|---|
| Page | `bg-surface-950` | `#F7F9FA` | `#0F1417` |
| Card | `bg-surface-900` | `#F0F3F5` | `#151B20` |
| Hover, raised | `bg-surface-800` | `#E6EBEE` | `#1C2429` |
| Border | `border-surface-700` | `rgba(16,24,32,.12)` | `rgba(255,255,255,.12)` |
| Text | `text-surface-100` | `#1C252D` | `#E4E9ED` |
| Muted | `text-surface-400` | `#6F7D88` | `#83909A` |
| Primary | `bg-primary`, `text-primary` | `#237A78` | `#7CC8C2` |
| Status | `text-danger`, `-success`, `-warn`, `-info` | 500s | 400s |

- **Everything exists in both schemes, light and dark**, with no exception: pages, dialogs, the logo,
  images and illustrations. Nothing stays light in dark mode (no white panel, no white tile) except
  paper (print pages). Look at every change in both before calling it done.
- Dark mode is the `.dark` class on `<html>`. Never write `dark:` for a color.
- In raw CSS, keyframes and arbitrary values use `var(--p-primary-color)`, `var(--p-surface-700)`:
  `var(--color-*)` does not exist at runtime.
- Aura's stock light defaults assume a normal scale. A PrimeNG component used for the first time may
  paint a near-black background or unreadable text: re-point its tokens in the preset, not in the page.
- Status colors are for state only and always come with a label (`app-status-tag`). No decorative
  color: no dots or swatches beside a person's name.

## Typography

- **IBM Plex Sans everywhere** (IBM Plex Sans Arabic in Arabic), weights 400, 500, 600. No serif, no
  mono, nothing thinner than 400. The one exception is the clinic's logo, which keeps its own type
  (Montserrat, Cairo, Open Sans: `font-logo*` tokens) inside `app-clinic-logo` only.
- **Text is large by default**, with no size setting. Sizes are role tokens, never `text-[Npx]`:
  `text-fine` 11, `text-meta` 13, `text-caption` 15, `text-ui` 16, `text-ui-lg` 17, `text-body` 19
  (exact values in `styles.css`). Only page titles and print pages stay arbitrary.
- `.num` adds tabular digits. Use it for amounts, times and file numbers.
- Eyebrows: `text-meta uppercase tracking-[0.6px] text-surface-400`.

## Shape and layout

- Cards `rounded-xl border border-surface-700 bg-surface-900`, padding `p-4` or `p-5`. Fields and
  inner boxes `rounded-lg`, tags `rounded-md`. No shadow on cards. Space with flex or grid `gap`.
- **One filled button per area.** Secondary actions are outlined, quiet or destructive ones are text.
  Never show the same action twice on a page.
- **Controls on one row have exactly the same height** and border weight. Measure the boxes:
  `p-multiselect` and `p-selectbutton` do not match `p-select` by default.
- **Nothing moves.** Load data before opening a dialog, keep the same columns in every state, reserve
  space for what appears later. A placeholder must not be cut off by its neighbours.
- **Detail pages** start with `app-page-header`: a fixed breadcrumb (`crumbs`) and a title that says
  what the page is. The patient card comes below.
- **Long forms are split into section cards**, each edited on its own. No stacks of small, nearly
  empty cards.
- Long text inputs grow from one line to three: `rows="1" [autoResize]="true"` and `grow-3-lines`.
- Wide tables must fit at 1400px without hidden columns. If they do not, put secondary values under
  the main one in the same cell.

## Every screen is responsive

Every page and dialog must work from a phone (390px) to a wide desktop, in French and in Arabic.
Check new UI at 390, 768 and 1024 as well as on desktop.

- **Nothing scrolls sideways** and nothing is cut off. The one exception is the odontogram, which
  keeps its size and scrolls inside its own box so teeth stay big enough to tap.
- **Tables turn into cards** when they do not fit: `styleClass="table-stack"` (cards below 640px of
  table width) or `"table-stack table-stack-wide"` (below 800px, for many columns), and
  `[attr.data-label]="'key' | transloco"` on every cell under a column header (`data-label=""` for a
  value without a header). It is a container query, so it follows the room the table has, not the
  window. Keep `dir="auto"` on the text inside a cell, never on the `td`: it would flip the label.
- **Titles and names wrap**, never truncate: page titles, patient names, the Arabic name under the
  Latin one. File numbers and amounts do not break (`whitespace-nowrap`).
- Rows of tabs, segmented buttons and toolbars wrap (`flex-wrap`) instead of scrolling.
- The agenda: the week stacks its days below `md`; the month keeps its seven columns and shows how
  many rendez-vous a day holds instead of the chips.
- A control that has no room on a phone gets a way in that does: the top bar's patient search is
  a search icon linking to `/patients` below `md`.

## Showing data

- **Every value has a label or a column.** Use a table, a `dl`, or `app-fact`. Never run values
  together on one unlabelled line.
- **Money is separate numbers**: Total, Payé, Reste. Not a tag such as "Partiel (4 000 MRU)".
  Integer MRU through the `money` pipe.
- **Dates**: month in letters and weekday first (`ven. 27 nov. 2026`), no weekday on a birth date.
  **Times** always carry the timezone (`10:30 GMT+0`), in the reader's own. Use `appDate`.
- A patient shown anywhere is a link to their page.
- **Say nothing twice.** No banner, hint or label that repeats what the screen already shows: no
  "read only" notice on disabled fields, no "+222 is added" under a field that displays +222.
- **Print pages carry the minimum**: no label before an obvious name, no file number, no specialty.

## Asking for data

- **Placeholders name the field** (`Numéro de dossier`), never a sample value.
- **A select when the choices are known**, multiple when several can be true. Free text only
  otherwise. "Autre" opens a text field, which is then required.
- **One search field per criterion**, or a switch between criteria. Never one box that guesses.
- **Wherever a record is picked, a new one can be created** on the spot, and comes back selected.
- An existing value is always shown when editing, even when today's rules would not allow it.

## Changing data

- **Intention, then confirmation, for every action.** Recorded data reads as text until `Modifier`,
  or lives in a dialog. Saving goes through `ConfirmSave.ask`, which says what will change.
- **Typed text is never lost silently**: `UnsavedChanges.track` and `unsavedChangesGuard` on pages,
  `ConfirmSave.discard` on cancel.
- Confirmation messages put each sentence on its own line (`\n` in the translation).
- **A role sees only what it can use.** Hide the button and the section, do not disable them. Each
  action has its own permission, and the backend checks it too.
- Professional secrecy comes before convenience: the desk never sees clinical content.

## Icons, motion, marks

- PrimeIcons (`pi pi-*`). An icon-only button always has an `ariaLabel`. Directional icons already
  mirror in RTL (`styles.css`).
- Motion: `animate-fade-in-up` for content that appears. No new keyframes without need.
- **The logo is Novadent's**, from the user's design canvas "Novadent logo": a tooth in a navy to
  cyan gradient, crossed by a pink swoosh, with a star. `shared/ui/clinic-mark` is that mark alone,
  inline (sidebar, ordonnance, receipt); `shared/ui/clinic-logo` is the full lockup (Arabic name,
  mark, "Novadent", "Clinique Dentaire", taglines), sized by its font-size in `em`, on the sign-in
  page. Its words are artwork, not translated. Its colours are the `--logo-*` variables in
  `styles.css`: the design's colours in light, the same hues lightened in dark, and the light set on
  a `.print-sheet`. Its ground is `bg-logo-ground` (white in light, a card surface in dark).
  `favicon.svg` is the mark on a white tile, which reads on light and dark browser tabs. Copy the
  drawing, never redraw it.
- **Sign-in**: the form on the start side, the logo on a white panel on the end side. Below desktop
  width (`lg`) the logo panel is hidden: the form alone.

## i18n, RTL and copy

- Every string goes through Transloco, in `frontend/public/i18n/{fr,en,ar}.json`, all three at once
  (a spec checks parity). Remove the keys of what you remove.
- Arabic flips the page: logical utilities only (`ps-`, `ms-`, `start-0`, `text-start`), and
  `dir="auto"` on text people typed. An Arabic name inside a Latin block goes in a
  `<span dir="rtl" lang="ar">`, so the block keeps its own alignment.
- **French is written with its accents**, in the translations, the PrimeNG strings and the seed.
- NEVER use an em dash or an emoji in user-facing text. Use a comma, a period or a colon.

## Working on the UI

1. **Reproduce first, on the exact page of the screenshot**, with the same role. Do not explain a
   problem before seeing it happen.
2. "What is this for?" usually means the element must justify itself or go. Answer, then offer to
   remove it.
3. A correction on one screen is a rule: look for the same thing on the others.
4. Check in a real browser, for **every role** concerned, with an empty clinic and with data, in
   **light and dark**, and read the console. Look at the screenshot itself, not only at the script's
   result.
5. When the user states a new preference, add it here.
