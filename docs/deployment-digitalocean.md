# Deploying the Pitlane API to DigitalOcean

The API is packaged in `apps/server/Dockerfile`. A DigitalOcean App Platform service or Droplet can run the image.

## Required environment variables

Set these as encrypted service variables; do not commit them:

```text
DATABASE_URL=<Neon pooled connection string>
DIRECT_DATABASE_URL=<Neon direct connection string>
JWT_SECRET=<random value at least 32 characters>
WEB_ORIGIN=<deployed TanStack Start URL>
PORT=4000
```

The server derives a direct endpoint from `DATABASE_URL` when `DIRECT_DATABASE_URL` is omitted, but production should set both values explicitly from Neon.

## Health check

Configure the service health path as:

```text
/health
```

Expected response:

```json
{"ok":true,"service":"pitlane-api"}
```

## Build and run locally

```powershell
docker build -f apps/server/Dockerfile -t pitlane-api .
docker run --env-file .env -p 4000:4000 pitlane-api
```

Before starting a production release, apply migrations from a controlled job:

```powershell
npx prisma migrate deploy --schema apps/server/prisma/schema.prisma
```

The mobile client should then use `EXPO_PUBLIC_API_URL` pointing to the deployed HTTPS API URL.

