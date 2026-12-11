# Murasalaat

A Daeratul Aqeeq fleet app. Before changing anything, read in full:

1. https://www.daeratulaqeeq.org/fleet-app.md (the fleet contract; DA Core is the only front door)
2. `control.md` (how this app is deployed and run, and its open items)
3. The app's SRS (Claude Doc: "SRS — Istirshad, Manzoori & Office Notes Module (DA)")

Rules that matter most here:
- Work only on a local branch from `staging` (`feat/…`, `fix/…`). Never commit to, push to or reset `main` or `staging`. Commit and push only when asked.
- Every page and Server Action asks DA Core what the person may do (`lib/access.js`, `requireAccess`). Never decide rights in `proxy.js`.
- Read the envelope as `mods.<key>.res.<resource>` with `v`/`c`/`e`/`d`. Fail closed. `npm test` covers this.
- Every workflow change goes through `lib/workflow.js` (`ACTIONS`), inside a transaction, with an `audit()` entry.
- New tables or columns: add a file in `migrations/`, list it in `lib/migrate.js`, keep it backwards compatible.
- Next.js 16: `proxy.js` replaces `middleware.js`. Read `node_modules/next/dist/docs/` before relying on remembered APIs.
