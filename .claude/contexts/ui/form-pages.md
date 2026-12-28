# Add/edit form pages: design recipe

Established on the Goals form (`src/features/goals/components/goal-dialog.tsx`), to be reused by the other
trackers. Every add/edit screen is a `ResponsiveDialog` with `asPage`.

## 1. Integrated page (shell)
- Pass `integrated` next to `asPage`: `<ResponsiveDialog open onOpenChange asPage integrated>`.
- It portals into `#app-content` (id set in `src/components/layout/app-layout-client.tsx`), so the top navbar, and the
  sidebar on desktop, stay visible, like the list pages. Non-modal, so the sidebar still navigates; outside clicks do not dismiss.
- Phones: the floating dock is hidden while the page is open (`data-hide-dock` on `<html>`, rule in `app/globals.css`),
  so the form uses the full height; content only clears the home indicator (`env(safe-area-inset-bottom)`).
- `DialogContent` takes a `container` prop (portal target) in `src/components/ui/dialog.tsx`.
- Header (`ResponsiveDialogHeader`) renders a list-page style title block: 44px round back button, `text-[1.75rem] md:text-3xl`
  bold title, muted description. Optional `actions` slot shows at the end of the title row on integrated pages.

## 2. Layout
- Form padding `px-4 md:px-6`; page content max width `max-w-6xl` (applied by the shell).
- Group fields in cards with `FormCard` (and `FormColumns` for the two-column wrapper), from
  `src/components/ui/form-card.tsx`: `rounded-xl bg-foreground/4 p-4`, inputs/textarea sit on `bg-background`,
  optional `title`. Two columns at `lg` (`items-stretch`, so both cards end at the same height); stacked on phones.
  To wrap an existing flat form, put its field blocks into 2 groups; make a textarea fill the card where it helps
  (`lg:field-sizing-fixed lg:flex-1 lg:resize-none`).
- The form is a flex column (`flex flex-col`); a tab that must fill the height uses `flex min-h-0 flex-1 flex-col`.
  Bottom gap to the footer equals the side gap (`pb-4` on phones, `lg:pb-6`).
  Flex columns do not collapse margins: use `max-md:mt-0` where a wrapper also has `mt-4`.
- Required field marked with a red `*` plus `sr-only` "(required)"; optional fields labelled "Optional"; description gets a `n/max` counter.

## 3. Controls
- All controls that sit beside or near buttons are 44px (`h-11`): default `Button`, tab switch, segmented choices, context options.
- Tab switch (`NavTabs`/`TabsList`) is `h-11` app-wide. On desktop, move it into the header via `actions`;
  on phones keep it full width above the form (`useIsMobile`).
- Short fixed choices (e.g. priority) are a segmented toggle (`role="group"`, `aria-pressed` buttons, colour dot), not a `Select`.
- `ContextPicker` (shared) is a compact segmented Work | Personal toggle at input height. It is always the FIRST field of the
  FIRST card, in every form, so it sits in the same place everywhere. Give every first card a `title` so the offset matches.
- Every category field (transaction, recurring, budget, learning, events) and the currency field in Settings use `OptionPicker`
  (register has its own full-screen layout, see `cut-screens.md`);
  compact toolbar filters ("All categories") stay plain selects.
- Long option lists (e.g. Learning category, 15 types) use `OptionPicker` (`src/components/ui/option-picker.tsx`): a select-looking
  trigger that opens a grouped, searchable list (dialog on desktop, bottom sheet on phones). No "View more" links.
- List inputs (add item) use the Performance "highlights" pattern: input with the add button embedded at the right,
  items as tinted chips with a remove cross. Goal steps are chips that act as checkboxes (`role="checkbox"`).

## 3b. Shell-level (applies to every `integrated` form, no per-form work)
- Scroll body gutters: use `px-4 md:px-6` on the form/body element (do not hard-code `px-6`).
- Footer: `px-4` on phones, buttons `min-w-44` and right-aligned on desktop (CSS on the shell content, see
  `responsive-dialog.tsx`), so forms keep a plain `<Button className="flex-1">Save</Button>`.

- Two-way choices (e.g. Income / Expense) are a full-width tab switch: `NavTabs` with `fullWidth`.
- Free-text notes are always a `Textarea` (never a single-line `Input`).
- Every confirmation (delete, sign out, clear data) uses `AlertDialog` from `src/components/ui/alert-dialog.tsx`, which is built on the
  app modal: centred dialog on desktop, bottom sheet on phones, `role="alertdialog"`. Do not reintroduce a Radix alert dialog.

- Lists of short tags use `TagInput` (`src/components/ui/tag-input.tsx`): the Performance "highlights" pattern (input with the add button inside,
  tinted chips with a cross). Enter or a comma adds a tag; whatever is typed is added when the field loses focus. Optional suggestions.
- Amount fields show the selected currency inside the field: `CurrencyInput` draws it (an icon for INR, USD, EUR, GBP, JPY; the symbol for others).
  For a plain number `Input` holding money, wrap it with `CurrencySymbol` and `CURRENCY_FIELD_PADDING`.
- Placeholders never start with "e.g.": write the example itself ("Morning Yoga", "3600").
- A form's primary two-way switch (Income / Expense, They owe me / I owe them) sits in the page header, to the right of the title (above the cards on phones).

## 4. Footer
- `px-4 md:px-6`, column on phones, row on desktop: hint left (desktop only), primary button right
  (`md:ml-auto md:w-auto md:min-w-44`). Label is specific: "Create goal" / "Save changes".
- Disabled Save explains itself on desktop (`data-cy="<x>-save-hint"`); no hint on phones.

## 5. Data
- Keep stored shapes unchanged. Goals merge milestones and tasks into one "Steps" list in the form only
  (`kind: "milestone" | "task"`), split back on save. Do not migrate data for a UI change.

## 6. Testing
- Keep existing `data-cy` hooks where possible. Update the specs that used removed controls (e.g. `Select` options).
- Check each screen at 1400x800 and 390x844; measure heights and the bottom gap instead of eyeballing.
- Date fields are 16px on phones (same as inputs): never put two `DateFilter`s side by side below `sm` (`grid-cols-1 sm:grid-cols-2`),
  or the label clips.
- Dev server (Turbopack) can serve a stale stylesheet after a CSS edit; re-save `globals.css` if a new rule does not apply.

## Rollout status
| Screen | Shell (`integrated`, footer, gutters) | Tabs in header | Cards + 2 columns |
|---|---|---|---|
| Goals | yes | yes | yes (+ Steps list) |
| Habits, Events, Performance | yes | n/a | yes |
| Finance: transaction, savings, budget | yes | n/a | yes |
| Finance: recurring payment + loan (one page, Recurring / Loan switch) | yes | yes (switch) | yes |
| Finance: money owed (They owe me / I owe them switch) | yes | yes (switch) | yes |
| Learning | yes | yes | yes (Item + Details; Progress + Notes; type-specific fields untouched) |
| Health: workout, medicine, vital | yes | yes | no (own layout) |
Not page-style (left as modals): post-recurring, link-payments, record-debt-payment, split, statement import.
