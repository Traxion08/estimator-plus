# Accessory Estimator Mobile

A starter Android mobile app for an Accessories Department with a Super Admin master-data concept.

## Tech
- React Native
- Expo
- TypeScript
- Expo Router

## Run on Windows
1. Install Node.js LTS.
2. Install VS Code.
3. Extract this project.
4. Open the project folder in VS Code terminal.
5. Run `npm install`
6. Run `npx expo start`
7. Install **Expo Go** on your Android phone.
8. Scan the QR code shown by Expo.

## Current prototype
- Super Admin home
- Vehicle master: add vehicles
- Accessory master: add accessories and pricing
- Estimate screen
- Vehicle compatibility filtering
- GST calculation
- Sample Mahindra data

## Important
The add/edit data is currently in-memory for this prototype. For production, connect the app to a secure NestJS/Node API and PostgreSQL database. The Super Admin should authenticate with a server-side role/permission system; do not store real admin credentials in the app.

## Next production modules
Auth/JWT, PostgreSQL, branches, users/roles, compatibility management, estimate persistence, PDF quotation, audit logs, approvals, reporting, backups and Android release build.
