# Cut screens: welcome, login and register

Design "Cut", chosen 2026-12-28. Every screen before the dashboard is two flat plates that meet along the Z of the logo.
Welcome, login, each question of register and its last screen are one `CutScreen` each.

| Part | Where |
|---|---|
| Shell, title, hint, back arrow, buttons | `src/components/layout/cut-screen.tsx` |
| Shape, colours, all motion | `app/globals.css`, section "Cut screens" |
| Move from one screen to the next | `src/lib/cut-transition.ts` |
| Number pad | `src/components/ui/pin-pad.tsx` |
| Type that fits its text | `src/utils/fit-text.ts` |
| Screens | `src/features/{welcome,login,onboarding}` |

## Layout
- One layout unit (`--cut-u`) is a pixel of a 390px wide phone, or of a 1280px wide window (the `wide:` variant). The whole
  composition scales with the window. Inside `.cut` Tailwind's spacing counts in this unit: `h-64` is 64 units, not 16rem.
- `data-cut` picks where the cut sits (`--cut-at`) and how much height the content needs (`--cut-need`). Place things from
  the cut: `--u1`/`--u2` end the upper plate, `--l1`/`--l2` start the lower one.
- Text sizes take a floor (`max(13px,--spacing(15))`), so they stay readable on small screens.
- Colours are the brand's own and don't follow the primary colour or background settings. Only the gap turns black for AMOLED.

## Moving between screens
- Call `cutAway()` (forward) or `cutAway("back")` right before leaving. It lays a still copy of the screen over the page,
  which opens along the cut, or waits below while the next screen closes over it. The copy is `[data-still]`, inert and has
  no ids, names or `data-cy`.
- `CutButtonLink` and `CutTextLink` do this themselves. Give each screen its own `key`.
- After the launch splash only the content moves (`data-enter="under"`), because the splash has just opened along the same cut.
  The splash keeps looping until there is a screen to open onto (`#app-content` or an `h1`, `src/providers/splash-screen.tsx`).

## Register
- One question per screen: name, email, PIN, income, savings, goals. A Google account isn't asked for its email, and savings
  only come up after an income.
- Each question has a browser history entry (`use-step-history.ts`), so Back and Android's back gesture go one question
  back. A reload starts again.
- Nothing is saved before "Get started". The profile then gets `monthlyIncome` and `monthlySavingsGoal` as well.

## Login
- The PIN is checked with its last digit; there is no button. Its length follows the profile, because Settings accepts 4 to 6 digits.
- The profile's name is a native select when the device has more than one.
- The number pad's hidden field takes the focus by itself only without a touch screen. Android leaves its own keyboard open
  when the focus goes straight from one field to another, even with `inputMode="none"` (seen from the email question to the PIN).

## Status bar
`CutScreen` marks each end of the screen on `<html>` (`data-bar-top`, `data-bar-bottom`: `light` or `dark`).
`src/lib/desktop/system-bars.ts` passes both to Android (`PulseNative.setLightBars(top, bottom)`). Pages without the marks
follow the theme.

## Tests
`createProfile` and `createAndLoginUser` (`cypress/support/constants.ts`) write to the app's storage and skip these screens.
Only `welcome`, `login` and `onboarding.cy.ts` go through them. A tap in the first 380ms of a question is ignored (double taps),
so wait for the button's opacity before clicking it.
