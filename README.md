# Pitlane mobile

Expo SDK 58 and TypeScript. This first slice uses a local register and a development-only Preview control to exercise the manager and technician workflows.

Run `npm ci`, then `npm start`. Open the project in an Expo Go client that supports SDK 54, or use `npm run android` with an Android emulator.

Start as Manager in Detailing Centre. Check in a walk-in, record an approved estimate and assign Meera. In Preview, switch to Technician and finish the checklist. Switch to Manager for QC, Finance for invoice and payment, and Manager again for customer handover. Car Wash has a separate queue and checklist.

Job updates currently persist on the device. The platform foundation is documented in [docs/architecture.md](docs/architecture.md), [docs/database-schema.md](docs/database-schema.md), and [docs/api-contract.md](docs/api-contract.md). The shared Node.js backend and Neon database are the next implementation layer; the mobile service catalog will eventually come from that API rather than hard-coded values.
