# CRM monorepo

Phase 0 contains an Expo Router mobile app, an Express API, and a Prisma/MySQL setup.

## Prerequisites

- Node.js 20 or later
- A local or development MySQL database

## Install

```bash
npm install
copy .env.example .env
```

Update `DATABASE_URL` in `.env` with credentials for your MySQL instance. The API reads the root `.env` file when run from this repository.

## Run the API

```bash
npm run dev
```

The API listens on `http://localhost:4000`. Verify it at `GET /api/health`; it returns `{ "status": "ok" }`.

## Run the mobile app

In another terminal:

```bash
cd apps/mobile
npx expo start
```

The home screen fetches the live health endpoint. For an Android/iOS physical device, set `EXPO_PUBLIC_API_URL` in the root `.env` to `http://YOUR_COMPUTER_LAN_IP:4000`, then restart Expo. `localhost` works for the iOS simulator; Android emulators commonly use `http://10.0.2.2:4000`.

## Prisma migrations

After configuring `DATABASE_URL`, create/apply the initial migration:

```bash
npm run prisma:migrate --workspace=@crm/api -- --name init
```

The schema currently has a small placeholder model so Prisma can create an initial migration. It can be replaced as domain models are added in later phases.

## Phase 1 seed data

Once MySQL is running and `DATABASE_URL` is configured, apply the schema and seed the test hierarchy:

```bash
npm run prisma:migrate --workspace=@crm/api -- --name phase1
npm run prisma:seed --workspace=@crm/api
```

The seed creates `admin@crm.local`, two managers, four agents, 15 leads, two scripts, a sample call, and a callback. All seeded accounts use `Password123!` for local development only.

Open the data browser with:

```bash
npx prisma studio --schema apps/api/prisma/schema.prisma
```
"# CRM-APP-2" 
"# CRM-APP-2" 
"# CRM-APP-2" 
