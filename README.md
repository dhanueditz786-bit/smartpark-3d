# SmartPark 3D — Full-stack starter

A real full-stack foundation for a college parking-management project:
- React + Vite responsive web/PWA frontend
- Express API with JWT authentication and role checks
- PostgreSQL database through Prisma (works with Supabase PostgreSQL)
- Razorpay order creation + server-side payment signature verification
- UPI intent/QR payment option (payment status must be confirmed by an authorised admin/webhook; never trust a screenshot)
- Customer booking, slot availability, Security QR check-in/check-out, Admin overview
- Capacitor wrapper configuration for generating an Android project

## Important truth about "real"
This is runnable application source, not a hosted service. To use it online you must create a PostgreSQL database, configure secrets, deploy the API and frontend, and create/approve a Razorpay merchant account. Razorpay test mode works before live KYC approval. Do not put secret keys in frontend code or share them in chat.

## Requirements
- Node.js 20+
- npm
- PostgreSQL database (Supabase project is a convenient hosted option)
- Razorpay account for payment gateway (test keys first)
- For Android APK: JDK 17 and Android SDK/Gradle build environment. Capacitor can generate the Android wrapper; building an APK may require Android SDK command-line tools. Android Studio is not required if the SDK/Gradle tools are installed separately.

## 1. Install
Open this folder in VS Code, open Terminal, then run:

```bash
npm install
```

Copy `server/.env.example` to `server/.env` and fill in values.
Copy `client/.env.example` to `client/.env`.

## 2. Configure database
Create a PostgreSQL database. In Supabase, open Project Settings → Database and copy the connection string. Put it in `DATABASE_URL` in `server/.env`. Use the pooler URL if recommended by Supabase for your deployment.

Example:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT.supabase.co:5432/postgres?sslmode=require"
```

Then:
```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed creates an initial admin account using `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Change the password immediately after first login. Never deploy with the sample password.

## 3. Start locally
```bash
npm run dev
```
Frontend: http://localhost:5173
API health: http://localhost:4000/api/health

## 4. Test accounts
The seed creates an admin account from your `.env` values. Customers and security staff can register through the app; new registrations are always CUSTOMER. Promote a trusted security account using the database/admin process, never by changing a browser request.

## 5. Razorpay
Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `server/.env` using TEST keys first. Set `VITE_RAZORPAY_KEY_ID` in `client/.env` to the matching public Key ID.
The backend creates the order and verifies the signature. Card/UPI credentials are handled by Razorpay Checkout; this app does not store card details.
For production, configure Razorpay webhooks and reconcile payment status server-side. Use HTTPS.

## 6. UPI option
The app can display a UPI payment intent using `UPI_ID` and `UPI_MERCHANT_NAME`. UPI intent/QR is not proof of payment. For production, confirm payments with a verified provider webhook or manual admin reconciliation before marking a booking paid. This starter intentionally does not mark UPI payments paid just because the user clicked a button.

## Password recovery and admin reports
Password recovery accepts a registered email or phone number. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` in `server/.env` to deliver the reset code to the account's registered email. Without SMTP, the API returns a demo OTP preview for local/college demonstrations; do not expose this mode in a public deployment.

The admin sidebar includes the user directory/login audit and monthly/yearly analytics. Apply the updated Prisma schema with `npm run db:migrate`, then regenerate the client with `npm run db:generate` before starting the API.

## 7. Android app / APK
The frontend is installable as a PWA from an HTTPS deployment. Open the site in Chrome on Android and tap **Install Mobile App** when the browser presents the install option. The service worker caches the app shell; live parking and account data still require a network connection.

This project also includes Capacitor setup. After deploying the web frontend (or setting a local reachable server URL), run:
```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init SmartPark3D com.smartpark3d.app --web-dir=dist
npx cap add android
npx cap sync android
```
Then build using Gradle from the generated `android` folder:
```bash
cd android
./gradlew assembleDebug
```
On Windows use `gradlew.bat assembleDebug`. The APK is created under `android/app/build/outputs/apk/debug/`.
For a phone to access your backend, deploy the API and set `VITE_API_URL` to its HTTPS URL (for example, `https://your-api.onrender.com/api`). The value may include `/api`; the frontend adds that prefix if it is omitted. Set the backend's `CLIENT_ORIGIN` to the deployed frontend origin (for example, `https://your-app.onrender.com`). Multiple frontend origins may be comma-separated. `localhost` on a phone means the phone itself, not your laptop.

For Render, set the frontend's `VITE_API_URL` as a build-time environment variable and the backend's `CLIENT_ORIGIN`, `DATABASE_URL`, and `JWT_SECRET` as service environment variables. `DATABASE_URL` must be a PostgreSQL connection string, matching the Prisma schema.

## Security checklist before public launch
- Use HTTPS and strong unique JWT_SECRET, ADMIN seed password, and database password.
- Configure CORS to your deployed frontend domain (`CLIENT_ORIGIN`).
- Configure Razorpay webhooks and verify webhook signatures.
- Add rate limiting, audit logs, backups, monitoring and privacy/terms pages.
- Promote Security users only through a trusted admin-only workflow.
- Review local legal/tax requirements and Razorpay merchant onboarding.
