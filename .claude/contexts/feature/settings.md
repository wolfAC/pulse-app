# Settings Feature

## Overview
The Settings feature allows users to manage their local profile, customize the application's appearance and display density, configure notifications and session persistence, secure their account with a PIN, and manage their data (local JSON backup/restore and Google Drive sync). Since Zenso is local-first, most settings are stored either in Redux-persist or in the Dexie `users` table.

## File Structure

```
src/features/settings/
└── components/
    ├── settings.tsx                        # Root page component (SettingsPage)
    ├── settings-ui.tsx                     # Shared layout primitives: SettingsSection, SettingsRow
    └── sections/
        ├── profile-section.tsx             # Name/email display and edit
        ├── plan-section.tsx                # Premium plan status + upgrade CTA
        ├── appearance-section.tsx          # Colours, currency, display density, nav order
        ├── notifications-section.tsx       # Budget alerts toggle + Remember Me toggle
        ├── security-section.tsx            # PIN update form
        ├── data-management-section.tsx     # Google Drive card (premium-gated) + JSON export/import
        └── danger-zone-section.tsx         # Sign Out and Delete All Data dialogs
```

## UI Layout Primitives (`settings-ui.tsx`)

Two shadcn-based layout components are the building blocks for every section:

- **`SettingsSection`** — wraps a `Card` with `CardHeader` (icon + title + description) and `CardContent`. Accepts an optional `id` for anchor-scroll (`scroll-mt-20`).
- **`SettingsRow`** — a flex row with a left-side `Label` + optional hint text and right-side control child (Switch, Select, Button, etc.).

## Sections

### Profile
- Displays an `Avatar` (initials fallback) plus the user's current name and email.
- Editable fields for Full Name and Email, with a "Save Changes" button enabled only when the form is dirty.
- Persistence: `userRepo.updateProfile(email, { name })` — writes to Dexie `users` table. Does **not** use Redux.

### Appearance
Contains all visual customization in a single card:
- **Theme** — the Light/Dark switch in "Colours" (`theme-light`, `theme-dark`) changes to the matching pair; nothing else is saved. `theme.tsx` sets next-themes to dark for the pairs with a dark page.
- **Currency** — Default display currency (INR, etc.). Dispatches `setCurrency`.
- **Primary Color** — Eight color presets (Blue, Violet, Cyan, Green, Amber, Rose, Pink, Orange) stored as OKLCH strings. On change, dispatches `setPrimaryColor` and immediately writes the value to CSS variables `--primary`, `--ring`, `--accent`, `--sidebar-primary`, `--sidebar-ring`, `--chart-1` on `document.documentElement`.
- **Display Density** — See uiScale section below. Inline picker inside this card; dispatches `setUiScale`.
- **Navigation order / show-labels** — See Navigation section below. Inline in this card on mobile; dispatches `setNavItemOrder` / `setNavShowLabels`.

### Navigation
Nav reordering and show-labels toggle live inline inside `AppearanceSection` (not a standalone section — the previous standalone `preferences-section.tsx` and `navigation-section.tsx` duplicates were unused dead code and have been removed). The Dashboard (`/`) item is pinned and cannot be moved. Up/down chevron buttons swap adjacent items. Dispatches `setNavItemOrder(hrefs[])` and `setNavShowLabels(boolean)`.

The **Show Labels** toggle is `lg:hidden` inside `AppearanceSection`, meaning it is only rendered on mobile viewports.

### Notifications
- **Budget Alerts** — local React state toggle (no persistence layer currently).
- **Remember Me** — controls Firebase Auth session persistence mode. See Remember Me section below.

### Security
- Two `password` inputs: New PIN and Confirm PIN. Digits only, 4–6 characters.
- Submit is disabled until both fields match and are at least 4 digits.
- Persistence: `userRepo.updatePin(email, pin)` — writes to Dexie `users` table. **Not** Redux `auth` slice.

### Data Management
- **Google Drive** — premium-gated via `<FeatureGate feature={PREMIUM_FEATURES.DRIVE_SYNC}>`. Renders `<DriveConnectionCard />`. See Drive Sync section below.
- **Export** — serializes the full Redux store state (`store.getState()`) to a dated JSON file and triggers a browser download.
- **Import** — reads a JSON file and dispatches `{ type: "IMPORT_STATE", payload: parsed }` to merge the backup into Redux state.

### Danger Zone
- **Sign Out** — confirmation dialog → calls `signOut()` from `AuthProvider`, dispatches `logout()`, pushes to `/login`.
- **Delete All Data** — confirmation dialog with destructive styling → same sign-out sequence.

## uiScale (Display Density)

**Redux state**: `state.app.uiScale: UiScale` — one of `"compact" | "comfortable" | "large"`. Default: `"comfortable"`. Persisted via Redux-persist.

**Application**: `UiScaleApplicator` (`src/providers/ui-scale-applicator.tsx`) is a side-effect-only client component that adds exactly one class (`ui-scale-<value>`) to `document.documentElement` whenever `uiScale` changes. All previously set scale classes are removed first.

**CSS**: `app/globals.css` defines `html.ui-scale-*` rules that set `font-size` on `<html>`, causing rem-based spacing to scale globally:

| Scale | font-size (base) |
|-------|-----------------|
| compact | 82% |
| comfortable | 100% (default) |
| large | 112% |

The CSS also sets `--ui-spacing-scale` and `--ui-font-scale` custom properties that components can reference. Responsive overrides exist in a media query block.

**Setting it**: `dispatch(setUiScale(scale))` from `src/store/slices/app.tsx`.

## Drive Sync in Settings

The `DriveConnectionCard` component (`src/features/drive/components/drive-connection-card.tsx`) is embedded in `DataManagementSection` inside a `FeatureGate` for `PREMIUM_FEATURES.DRIVE_SYNC`.

States:
- **Not connected**: shows a "Connect" button → calls `connectDrive()` (OAuth flow via `useDrive` hook).
- **Connected**: shows four action rows — Backup, Restore, Sync Now, and Disconnect — plus a "Last Sync" summary block (inserted, updated, duplicates removed, conflicts resolved counts) when `syncSummary` is populated.
- A `ConflictDialog` is rendered when `activeConflict` is non-null, allowing the user to pick a conflict-resolution strategy.

All Drive operations are delegated to the `useDrive` hook (`src/features/drive/hooks/useDrive.ts`). The card is a purely presentational component.

## Remember Me (Firebase Persistence)

**What it controls**: Firebase Auth session persistence mode — whether the auth token survives a browser close.

**How it works**:
1. On mount, `SettingsPage` reads `localStorage.getItem("rememberMe")` to initialize the toggle (defaults to `true` if the key is absent or `"true"`).
2. On toggle change, `handleRememberMeChange` writes the new boolean to `localStorage` as the string `"true"` or `"false"`.
3. A `useEffect` watching `rememberMe` calls `setPersistence(auth, browserLocalPersistence)` when true, or `setPersistence(auth, browserSessionPersistence)` when false.

**Storage**: `localStorage` only. Not in Redux, not in Dexie.

**Login-time wiring**: The login page also reads this flag from `localStorage` and calls `setPersistence` before `signInWithEmailAndPassword` so the correct mode is active from the very first sign-in.

## PIN / Password Storage

PIN is stored in the Dexie `users` table, accessed exclusively via `userRepo`:

```ts
userRepo.updatePin(email: string, pin: string): Promise<boolean>
// → typedDb.users.update(user.id, { pin, updatedAt: Date.now() })
```

**Important**: PIN is NOT stored in or read from the Redux `auth` slice. The `auth` slice handles Firebase authentication state only. PIN validation at app-lock time reads from `userRepo.getUser(email)` and compares the `pin` field directly.

## State Management Summary

| Setting | Storage |
|---------|---------|
| Currency | Redux `app.currency` (persisted) |
| Primary Color | Redux `app.primaryColor` (persisted) + CSS vars on change |
| uiScale | Redux `app.uiScale` (persisted) + `html` class via UiScaleApplicator |
| Nav item order | Redux `app.navItemOrder` (persisted) |
| Nav show labels | Redux `app.navShowLabels` (persisted) |
| Profile name | Dexie `users.name` via `userRepo.updateProfile` |
| PIN | Dexie `users.pin` via `userRepo.updatePin` |
| Remember Me | `localStorage["rememberMe"]` + Firebase persistence call |
| Budget alerts | Local React state only (no persistence) |

## Technical Notes

- `SettingsPage` is the only component that calls repositories and dispatches Redux actions. All section components are presentational and receive handlers via props.
- Toast feedback for save/update/delete operations is owned by `SettingsPage`, not the section components, per the project's architecture rules.
- The `SettingsPage` uses `useCurrentEmail()` (from `useAuth`) and `useAuth().user` for the current user context rather than reading directly from Redux.
- Profile save calls `userRepo.updateProfile` and uses `useRef` to track dirty state — the email field is displayed but only `name` is currently persisted on save.

- "Colours" (`settings-colour`, `prefs.primaryColor`) picks one pair for the whole app: the upper plate and the page below. No
  background and no colour of its own for Work or Personal. `theme.tsx` sets the four `--pair-*`
  colours, `data-pair` and `data-top="light|dark"`; the list is `src/lib/prefs/accents.ts`, the tokens are in `app/plates.css`.
- "Menu" (`settings-nav-order`) orders the areas and switches them off (`prefs.hiddenAreas`, hrefs; default none). Home is
  always on and `MIN_AREAS` (4) stay on. `useAreaOn()` leaves an area that is off out of the menu, Home, insights and search.
  Its data, address and reminders stay. The assistant is not in this list.
