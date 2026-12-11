# control.md: how Murasalaat is deployed and run

Murasalaat is the DA Core fleet app for drafting Istirshad, Manzoori, Report and Office Note
documents on the letterhead, routing them through the HOD and the office signatories, tracking
the paper through print, Araz and Jawab, and filing the record. It follows
[FLEET-APP.md](https://www.daeratulaqeeq.org/fleet-app.md); read that first.

## 1. Overview

```
work branch → PR → staging → (PR) → main
   staging push → ghcr.io/daeratul-aqeeq/murasalaat:staging → murasalaat-staging (127.0.0.1:3202) → murasalaat.dawoodibohrawomen.com
   main push    → ghcr.io/daeratul-aqeeq/murasalaat:main    → murasalaat         (127.0.0.1:3102) → murasalaat.daeratulaqeeq.org
                                         both → Postgres 1Panel-postgresql-cibE (murasalaat_staging_db / murasalaat_db)
                                         both → R2 (murasalaat-staging / murasalaat)
                                         both → DA Core (staging / production) for sign-in and rights
```

## 2. Inventory

| Item | Production | Staging |
|---|---|---|
| Domain | murasalaat.daeratulaqeeq.org | murasalaat.dawoodibohrawomen.com |
| Container | `murasalaat`, 1 worker, 320m | `murasalaat-staging`, 1 worker, 320m |
| Port | 127.0.0.1:3102 | 127.0.0.1:3202 |
| Database / owner | murasalaat_db / murasalaat_user | murasalaat_staging_db / murasalaat_staging_user |
| Env file | /opt/secrets/murasalaat.env | /opt/secrets/murasalaat-staging.env |
| R2 bucket | murasalaat | murasalaat-staging |
| DA Core | https://www.daeratulaqeeq.org | https://dacore.dawoodibohrawomen.com |

Port slot 02 was the first free row in the FLEET-APP registry when this was written. Confirm
it is still free, and update the registry table by PR to `core-module` after go-live.

## 3. CI/CD

- Pull request into `staging` or `main`: tests (`npm test`) and `npm run build`.
- Push to `staging` / `main`: image tagged `staging` / `main` and `sha-<commit>`; the server picks it up within about 3 minutes.
- Rollback: put `MURASALAAT_TAG=sha-xxxxxxx` in `/opt/1panel/docker/compose/murasalaat/.env`, then Compose → Edit → Save.

## 4. Environment variables

See `.env.example`. `WEB_CONCURRENCY`, `DB_POOL_MAX` and `NODE_OPTIONS` live in the compose files.
Staging differs in `DATABASE_URL`, `DA_CORE_URL` and `R2_BUCKET`, and sends no messages.

## 5. Database

- Migrations are JS files in `migrations/` (each exports `name` and `sql`) listed in `lib/migrate.js`.
  They run automatically when a server process starts (`instrumentation.js`), under an advisory lock,
  and are recorded in `schema_migrations`. Run on staging first; keep every change backwards compatible.
- `audit_log` is append-only (a trigger refuses UPDATE and DELETE) and hash-chained per document.
- Backups: covered by the server's nightly `backup-db.sh` (no setup needed).

## 6. DA Core

- Module key: `murasalaat`. Register in staging DA Core first, then production (Admin → Modules → Apps).
- Manifest: `/.well-known/access-manifest.json` (public). Resources: document, template, review,
  signature, matrix, araz, jawab, referral, dms. Scope dimensions it publishes: `doc_type`, `idarah`.
- Who signs, and in what order, is set in the app (Admin → Signing seats, Who signs what). The person
  must also hold Office signatures → Approve and sign in DA Core for that document type.

## 7. Common tasks

- Add an env var: edit the env file in 1Panel Files, then Compose → Edit → Save, and check the uptime restarted.
- Change memory or workers: edit the compose file (A6/A7 rules), save.
- Logs: Containers → murasalaat → Logs; `/var/log/app-update.log` for deploys.

## 8. Gotchas and open items

- `da-module-gate.js` is a stand-in written from FLEET-APP.md. Replace it with the official file
  from `core-module/contrib/` before going live; the exports are the same.
- `components/icons` holds placeholder glyphs. Regenerate from the al-Rayhaanat catalogue:
  `python3 design/theme/icons/build.py icon-map.json components/icons`.
- The primary colour in `app/globals.css` is PROVISIONAL until the office assigns one from the DA palette.
- The design does not yet use the shadcn/al-Rayhaanat registry (`@rayhanat/*`); it copies its tokens by hand.
- Signing in the app is a confirm step, not a code: apps never show a code box. When DA Core 2 adds
  "recent sign-in for risky actions", use it for Approve and sign.
- Signatures and the log keep the signer's display name as it was at the moment of signing (a frozen
  record). Everywhere else people are keyed by ITS ID only.
- Hijri dates use the tabular islamic-civil calendar; swap in the Dawat calendar when DA provides it.
- Kanz-al-Marjaan / Kanz al-Lulu font files are not bundled yet; Noto Naskh Arabic stands in.
- Local testing: `node scripts/dev-dacore.mjs` runs a fake DA Core on :4000 with test people. Never deploy it.
