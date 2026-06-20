# Backend & Integrations

## Overview
Next.js API routes act as a secure BFF (Backend-for-Frontend) — proxying external API calls and protecting secrets. Core data lives locally (IndexedDB) or in the user's own Google Drive storage.

## API Architecture

All server-side logic in `app/api/[route]/route.ts`:
- **Proxy pattern**: Client never calls external APIs directly. API routes append secrets and forward requests.
- **Stateless**: No server-side session. Authentication verified via tokens passed from client.
- **Premium gating**: Sensitive routes call `hasPremiumFeatureServer()` before proceeding.

## Authentication & OAuth2

### Primary Identity (Firebase Auth)
- Google Sign-In via Firebase SDK
- State managed by `AuthProvider`, synced to Redux `auth` slice

### Google Drive OAuth2
1. Client requests auth URL from `/api/drive/auth-url`
2. User authorizes on Google consent screen
3. Google redirects to `/drive/callback` with authorization code
4. Server exchanges code for tokens via `/api/drive/exchange-code`
5. Tokens refreshed via `/api/drive/refresh-token` when expired; revoked via `/api/drive/revoke-token`

## Drive API Routes (`app/api/drive/`)

All 8 routes are **server-side premium-gated** via `hasPremiumFeatureServer(PREMIUM_FEATURES.DRIVE_SYNC)`:

| Route | Purpose |
|-------|---------|
| `auth-url` | Generate Google OAuth consent URL |
| `exchange-code` | Exchange auth code for access/refresh tokens |
| `refresh-token` | Refresh expired access token |
| `revoke-token` | Disconnect Google account |
| `backup-metadata` | Read last backup metadata from Drive |
| `upload-backup` | Write backup JSON to Drive `appDataFolder` |
| `download-backup` | Read backup JSON from Drive |
| `access-token` | Return current access token to client |

## Payment Routes (`app/api/payment/`)

| Route | Purpose |
|-------|---------|
| `create-order` | Create Razorpay order; returns `order_id` |
| `verify` | Verify Razorpay payment signature; write premium status to Firestore |
| `webhook` | HMAC-validated Razorpay webhook; grants premium for payments that close before the redirect handler fires. Requires `RAZORPAY_WEBHOOK_SECRET` env var. |

## Environment Variables

| Variable | Scope | Purpose |
|----------|-------|---------|
| `GOOGLE_DRIVE_CLIENT_ID` | Server | Drive OAuth client ID |
| `GOOGLE_DRIVE_CLIENT_SECRET` | Server | Drive OAuth client secret |
| `RAZORPAY_KEY_ID` | Server | Razorpay publishable key |
| `RAZORPAY_KEY_SECRET` | Server | Razorpay secret key |
| `RAZORPAY_WEBHOOK_SECRET` | Server | Razorpay webhook HMAC signing secret |
| `NEXT_PUBLIC_APP_URL` | Client | Production base URL |

**Rule**: No secrets prefixed `NEXT_PUBLIC_`. All payment and Drive secrets are server-only.

## Data Validation (Zod)

- Schemas in `src/lib/validation/schemas/` (10 schemas)
- Used in both form validation (`react-hook-form` + `@hookform/resolvers/zod`) and Drive import validation
- Every piece of data imported from a cloud backup is parsed through its Zod schema before entering Dexie

## Backend Services Summary

- **Firebase Auth**: Google Sign-In, session management
- **Firebase Firestore**: User profiles, premium status (`planExpiresAt`), backup metadata
- **Google Drive API**: Bulk data storage in `appDataFolder` — `pulse-backup.json`
- **Razorpay**: Payment orders, verification, webhook
