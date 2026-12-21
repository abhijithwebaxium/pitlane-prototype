# Pitlane Platform

Pitlane is a workshop operations platform with an Expo mobile client, a web operations console, a Fastify API, PostgreSQL/Prisma persistence, and S3-compatible photo storage.

## Development

Install dependencies with `npm ci`.

- Mobile: `npm start`
- API: `npm run server:dev`
- Web: `npm run web:dev`
- All type checks: `npm run typecheck:all && npm run typecheck:web`
- Web production build: `npm run web:build`
- API acceptance suite: `npm --workspace @pitlane/server test`

The API acceptance suite uses the configured database and creates test records. Use a dedicated empty database for shared or CI environments.

## Architecture

The backend is the source of truth for authentication, shop permissions, jobs, transitions, checklists, approvals, invoices, payments, inventory, procurement, notifications, tickets, and subscriptions. Mobile and web clients consume the API; they do not own operational records locally.

See [docs/architecture.md](docs/architecture.md), [docs/database-schema.md](docs/database-schema.md), [docs/api-contract.md](docs/api-contract.md), and [docs/deployment-digitalocean.md](docs/deployment-digitalocean.md).
