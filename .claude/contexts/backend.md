# Backend & Integrations

## Overview
The application follows a "Backend-for-Frontend" (BFF) pattern using Next.js API routes. Since the core data resides locally (IndexedDB) or in the user's own cloud storage (Google Drive), the server's primary role is to act as a secure proxy for external APIs and a coordinator for identity and metadata.

## API Architecture
All server-side logic is implemented in `app/api/[route]/route.ts`.

- **Proxy Pattern**: To protect sensitive client secrets (e.g., Google OAuth Client Secret), the client never calls external APIs directly. Instead, it calls a Next.js API route, which appends the necessary secrets and forwards the request to the provider.
- **Statelessness**: API routes are designed to be stateless. Authentication is verified via tokens passed from the client or retrieved from the session.
- **Error Handling**: API routes return standard HTTP status codes and JSON error payloads to be handled by the client-side `toast` system.

## Authentication & OAuth2
The app utilizes two distinct authentication layers:

### 1. Primary Identity (Firebase Auth)
- **Purpose**: User account management, email verification, and global identity.
- **Flow**: Standard Firebase SDK flow (Google Sign-In).
- **State**: Managed via `AuthProvider` and synced to Redux.

### 2. External Service Auth (OAuth2)
Used specifically for the Google Drive integration.
- **Flow**: 
    1. Client requests an Auth URL from `/api/drive/auth-url`.
    2. User authorizes the app on Google's consent screen.
    3. Google redirects back to `/drive/callback` with an authorization code.
    4. The server exchanges this code for an `access_token` and `refresh_token` via `/api/drive/exchange-code`.
- **Token Management**: Tokens are stored on the client side (encrypted/securely) and refreshed via `/api/drive/refresh-token` when expired.

## Data Validation (Zod)
Zod is used as the single source of truth for data validation across the entire stack.

- **Schema Definition**: Schemas are centralized in `src/lib/validation/schemas/`.
- **Runtime Validation**: 
    - **Imports**: Every piece of data imported from a cloud backup is parsed through a Zod schema before entering the local database.
    - **Forms**: `react-hook-form` is integrated with Zod via `@hookform/resolvers` to ensure UI inputs match the database requirements.
- **Type Inference**: TypeScript types are inferred directly from Zod schemas using `z.infer<T>`, eliminating the need for duplicate interface definitions.

## Backend Services
- **Firebase Firestore**: Used for critical, small-scale global data (profiles, subscription status, backup metadata).
- **Google Drive API**: Used for bulk data storage in the `appDataFolder`.
- **Sentry/Analytics**: (If implemented) used for error tracking and usage metrics.
