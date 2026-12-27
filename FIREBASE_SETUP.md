# ORDARK Systems — Firebase migration branch

This branch is a migration draft. The original `main` branch and Cloudflare deployment are unchanged.

## Services
- Firebase Hosting serves the Vite build from `dist`.
- Firebase Authentication handles administrator email/password sign-in.
- Cloud Firestore stores `products`, `demos`, and `audit_logs`.
- No Cloud Functions are used by this draft.

## Configure the web app
1. In Firebase Console → Project settings → General → Your apps → Web app, copy the Firebase web config.
2. Create a local `.env` file from `.env.example` and fill in the six `VITE_FIREBASE_*` values. Do not commit `.env`.
3. Confirm the administrator account exists in Firebase Authentication. The Firestore rules currently authorize only this UID:
   `kB3kdLKowxgjTXyVHrmWb9iY2WA2`.
4. Publish `firestore.rules` to the project's Cloud Firestore rules.

## Data migration
Before switching traffic, export the existing D1 `products` and `demos` tables and import them into Firestore collections with the same names. Convert `is_published` and `is_active` values to booleans (`true`/`false`), and preserve each row ID as the Firestore document ID. Do not delete or alter D1 data.

## Build and deploy
Install dependencies, then run `npm run build`. After a successful build, deploy Hosting with Firebase CLI after selecting the correct Firebase project. The project ID must be confirmed in Firebase Console; do not assume it from the display name.

## Important status
This is not yet a production-ready cutover. The migration still requires a successful local build, Firestore rules deployment, D1 data import, and end-to-end tests for public catalog, admin sign-in, product CRUD, demo CRUD, and sign-out. Keep Cloudflare live until all checks pass.
