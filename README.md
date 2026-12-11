# Murasalaat (مراسلات)

Istirshad, Manzoori, Report and Office Note workflow for Daeratul Aqeeq, as a DA Core fleet app.

Draft on the real letterhead → HOD proof check (loops with editorial notes) → office signatories in order,
Executive Head last → print and hand over (QR on every copy) → Araz to Saadat Kiram (Taslimaat) or
Saadat Kiram then Hazrat Imamiyah (Sajadaat) → Jawab recorded by the Araz Karnar or Operations →
Idarah referrals → filed with its shelf location. Office Notes go to Saadat Kiram, an Idarah,
respected personnel or internal circulation, sent by Operations.

## Run it locally

```bash
npm ci
# a Postgres you can reach, e.g. a local one:
export DATABASE_URL=postgresql://murasalaat_staging_user:<pw>@localhost:5432/murasalaat_staging_db
# a fake DA Core with test people (local only):
node scripts/dev-dacore.mjs &
export DA_CORE_URL=http://localhost:4000 MODULE_KEY=murasalaat
npm run dev   # http://localhost:3000 → sends you to the fake DA Core to pick a person
```

Then set who sits in each signing seat (Admin → Signing seats) using the test ITS IDs printed on the
fake DA Core sign-in page.

## Where things are

| Path | What |
|---|---|
| `proxy.js`, `da-module-gate.js` | Step 1 of the gate (signed in?), DA Core discovery, cookie verification |
| `lib/access.js` | Step 2: the envelope, `can()`, scope helpers |
| `lib/workflow.js` | Every transition, who may do it, and the audit entry it writes |
| `lib/queries.js` | Inbox, tracker, records search |
| `migrations/` | Schema, run on start |
| `components/Letter.js` | The letterheads (Sajadaat, Taslimaat, Office Note) |
| `components/DraftEditor.js` | The Word-style editor on the letterhead (TipTap) |
| `app/.well-known/` | Access manifest and scope values for DA Core |

Deploying: `control.md` and FLEET-APP.md Part F.
