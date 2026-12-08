# VINClearance — Service Lane Coverage Clearinghouse

Sleek, ultra-fast automotive service-lane VIN coverage lookup. Type or scan a
VIN at write-up and see every warranty and protection product on the car —
administrator, contract number, expiration, deductible, and claims route — in
one answer, before quoting a dollar out of pocket.

## Stack

- **Next.js (App Router)** + **Tailwind CSS** — Vercel auto-detects the
  framework; default build, no configuration needed.
- **Built-in mock data** (`lib/mock-data.js`): 5 sample vehicles with varied
  active / expiring / expired coverage, so the app works immediately with no
  external API keys. The "Load Sample VIN" button cycles 3 test VINs
  (active, mixed, expired).

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build check
```

## Deploy

Import this repo into Vercel — framework preset **Next.js**, default build
command and output. No environment variables required for the demo.

## Data model / Supabase (next step)

`schema.sql` and `seed.sql` define the production tables (`vehicles`,
`coverages`) for Supabase. Wiring the app to read from Supabase instead of
`lib/mock-data.js` comes after the demo link is live: create the project, run
`schema.sql` then `seed.sql` in the SQL editor, and swap the data source.
Never commit a `service_role` key; the browser only ever uses the anon key
with row-level security (public SELECT only).

## Demo data note

Vehicles, customers, contracts, and claims numbers in the mock data are
sample/illustrative. Live administrator and DMS feeds connect at pilot.
