# Optimization Task List

## 🔴 High Priority (Security & Core Architecture)
- [x] **Fix Payment Verification Auth**: Implement session verification in `/api/payment/verify` and remove `userId` from request body. (Effort: Med | Impact: High)
- [x] **Secure Subscription Rules**: Update `firestore.rules.txt` to prohibit client-side writes to `/subscriptions`. (Effort: Low | Impact: High)
- [x] **Admin SDK Migration**: Replace Client SDK with Admin SDK in all `/api` routes. (Effort: Med | Impact: High)
- [x] **Secure Order Creation**: Add authentication check to `/api/payment/create-order`. (Effort: Low | Impact: High)
- [x] **Decompose SettingsPage**: Extract `SettingsPage` logic into separate section components. (Effort: High | Impact: High)

## 🟡 Medium Priority (Performance & UX)
- [ ] **Split App Context**: Separate `AppContextProvider` into granular providers. (Effort: Med | Impact: Med)
- [ ] **Lazy Load Dashboard**: Use `next/dynamic` for `recharts` components. (Effort: Low | Impact: Med)
- [ ] **Optimize Layout**: Convert `app/(app)/layout.tsx` to a Server Component. (Effort: Med | Impact: Med)
- [ ] **Paginate Backups**: Add limit and pagination to `getBackups` in `firestoreUtils`. (Effort: Low | Impact: Med)
- [ ] **Enable Offline Persistence**: Initialize `enableIndexedDbPersistence` in Firebase config. (Effort: Low | Impact: Med)
- [ ] **Implement PWA**: Add `manifest.json` and service worker registration. (Effort: Med | Impact: Med)
- [ ] **Cache Pricing Plans**: Implement server-side caching in `/api/payment/create-order`. (Effort: Low | Impact: Med)

## 🔵 Low Priority (Code Quality & Refinement)
- [ ] **Granular Selectors**: Replace object destructuring in `useSelector` calls. (Effort: Low | Impact: Low)
