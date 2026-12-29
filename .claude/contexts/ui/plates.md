# Plates: the design of every page behind the login

Two flat plates meet along the Z of the logo. The number that matters stands on the upper one; what follows is a plain
list on the page. No cards, no rounded corners, no shadows, no blur, no gradients, no icon tiles, no coloured icons.
Colour carries meaning only: blue (`primary`) is active or full, orange (`over`, `destructive`) is past a limit or
deletes something. Styles live in `app/plates.css`, tokens in `app/globals.css`. **Example to copy: Habits**
(`src/features/habits/components/{habits-tracker,habit-card,habit-dialog}.tsx`).

The cut is ONE line that fills the whole gap between the plates; never a thin line inside a wider band. Its colour differs
from both plates: blue on a navy plate in light mode, white in pop-ups and register.

## Page: `PlateScreen` (`src/components/layout/plate-screen.tsx`)
The shell (`app-shell.tsx`) stays while pages change and shows the area's name, search, bell, menu and nav. A page returns
only `<PlateScreen>` and its content:
- `lead={useXLead()}` the big number (`src/features/navigation/hooks/use-area-leads.ts`). A tab may have its own lead: pass
  another `{ value, label, note, progress, over }`. Short: value up to ~8 characters, label one line, note up to ~28 characters.
- `tabs`, `value`, `onValueChange`: only the open tab's content is rendered as `children`. On phones the notch shows its name.
- `add={{ label, onClick, dataCy: "habits" }}`: plus in the dock on phones (`habits-fab-button`), button on desktop
  (`habits-add-button`). There is no floating button any more, and no need to hide it for empty states.
- `tools`: icon buttons at the end of the tab row (filter, import). `heading`: text of the notch on a page without tabs.
- `single`: one column on desktop (one long list). `fill`: the page scrolls inside itself (chat).
- Loading: `<ScreenSkeleton />`. Nothing there: `<EmptyState icon title description action />`.
- Do not use `PageHeader`, `NavTabs` + `TabbedCarousel` for the page's tabs, FABs, `pb-dock`, `stagger-grid`, own scroll containers.

## Lists and figures (`src/components/ui/plate-parts.tsx`)
`Block` (heading + content; the first one of a tab is `lifted`), `Row` (icon, title, sub, value, valueSub, level, over,
done, onOpen, end), `Level`, `Tick`, `Stat` (one figure per line, large), `Bars` (up to ~12), `WeekGrid`, `Note`.
A card with several facts becomes ONE row: name, one line below it, the figure at the right, a `level` if it has a progress.
The rest is in the pop-up that opens on tap; edit and delete move there. Charts: recharts without grid, axis lines or
legend boxes where possible, flat fills, `var(--level)`, `var(--plate-rest)`, `var(--chart-2..5)`, stroke 5–6 px with
miter joins, `type="linear"`.

## Pop-ups (`ResponsiveDialog`, `AlertDialog`)
Two plates over the page. The title is a short question ("How much?", "When?", "What’s the habit?"), the description stands
beside the diagonal, at the lower right of the upper plate, like in onboarding (`.plate-pop-hint`; pages: `.plate-note`). Keep it
to 45 characters, three lines; a longer one goes to the lower plate (in forms it is then for screen readers only). `lead` = a word
in the notch and the low header (Premium). `asPage` = form,
`AlertDialog` asks yes or no: title `Delete Swiggy?`, description says what happens, `AlertDialogAction tone="danger"`,
`AlertDialogCancel` "Keep it".
A pop-up opened from a page has an address (`usePop`, `src/hooks/use-pop.ts`), so Back closes it.
Structure: `ResponsiveDialogContent` > `ResponsiveDialogHeader` (with `DialogTitle`, `DialogDescription`) + scrolling body
`className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5"` + `ResponsiveDialogFooter`. Width, height, padding and
borders come from the plates: pass no sizing classes. On desktop it is a 440px column, so one column of fields everywhere.
Fields: the main one is `BigInput` right under the header; the others stand in `FormCard` as `<div><Label/>control</div>`, which
turns into a row by itself (label left, answer right). `Segments` for 2–4 choices. A group that must stay as it is gets
`data-slot="plain"`. Save = `<Button size="lg" icon={<Check/>}>`; below it at most one or two `variant="ghost"` buttons (Delete).

## Small print
- `Button icon={...}` is the cut button: one per view, for the main action. Everything else `outline` or `ghost`.
- Text sizes: 17px rows and fields, 15px second line, 23px block headings. Nothing below 13px. Sentence case, no
  uppercase labels, no "·" chains, no badges where a word in the sub line does it.
- Two colours only, a pair picked in the settings: `on-blue` is the upper one (`--pair-top`), `on-pale` the lower one, which is also
  the page (`--pair-bottom`). Either class on an element recolours every token inside it. Seven pairs are light and seven dark, each with a match in the other list.
- A sideways scrolling strip needs `data-swipe-lock`, or it switches tabs.
- Animations always run. Never gate them on reduced motion. A switch must never blank or shift
  the page: the marker of the picked choice slides (`Glider`, in the page tabs and `Segments`), new content starts half
  visible and rises a little (`plate-in`), and `--brand` is a registered property on `html`, so a new accent blends in.
- Spacing: content starts about 1.1rem below the cut (`.plate-pop-up`, never extra `pt-*` in a pop-up), the big figure keeps
  clear of the edge and the upright line through `--fs`, and icon buttons in a heading line up by their icon.
- Dates in words: `formatDate` ("28 December", the year only when it is another one). A word at the right (a category) is
  muted, only figures are bold.
- Check 320px too: names, hints and switches get smaller below 22.5rem instead of being cut off.
- Errors: `app/error.tsx` and `app/not-found.tsx` are `CutScreen`s, `app/(app)/error.tsx` keeps the menu and shows a `Note`,
  `SectionErrorBoundary` puts a `Note` in place of one part, `app/global-error.tsx` draws the plates without the stylesheet.
  Waiting for a whole screen is `LogoLoader` or `ScreenSkeleton`, never a spinner alone.
- A pop-up may be taken away while open (`{open && <ResponsiveDialog open …>}`, Back, a page change): `useExitCopy` in
  `DialogContent` plays the closing with a copy. Nothing to do per pop-up.

## Custom colours

- `prefs.primaryColor` is the `top` of a listed pair, or `custom:#top/#below` (`customValue`, `pairOf` in `accents.ts`). The inks are black or
  white, whichever reads better (`inkOn`), and the page decides light or dark. `prefs.customColor` keeps the last custom pair.
- The picker (`components/ui/colour-picker.tsx`) is ours: field, hue bar and code. It saves when the finger is lifted, not while dragging.

## App icon and opening screen (Android)

- `prefs.iconFollowsColours` (off unless switched on; Colours pop-up, Android only) → `applyLook` (`src/lib/desktop/app-look.ts`) →
  `PulseNative.setAppLook(key)`. `AppLook.kt` sets the system splash at once and the icon in `onStop`, not under a running answer.
- One `activity-alias` per listed pair; a custom pair gets the nearest (`lookKey`). `MainActivity` itself has no launcher entry:
  `IconDefault` has it. After changing the pairs run `node scripts/android-looks.mjs` (icons, splash themes, aliases, `Looks.kt`).
- The page's own splash takes the same colours from `PulseNative.splashColours()` (inline script in `app/layout.tsx`).

## Light or dark

- `prefs.followSystem` (on at first) wears the picked pair in the device's own light or dark, live (`useWornColour`). Light, Dark or a custom pair
  switches it off; System in the Colours pop-up switches it on again. Read the colours from `useWornColour`, never from `prefs.primaryColor`.
- Tests start with a light device; `deviceTheme("dark")` changes it.
