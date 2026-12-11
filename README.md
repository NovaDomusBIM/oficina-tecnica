# Oficina Técnica

[![CI](https://github.com/NovaDomusBIM/oficina-tecnica/actions/workflows/ci.yml/badge.svg)](https://github.com/NovaDomusBIM/oficina-tecnica/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A web app for the **technical office of a construction company or an architecture studio**: it tracks the team's hours and follows each project's BIM production (drawings, revisions, prints, progress, quantity take-offs and planning). The interface is in Spanish.

[Versión en español](README.es.md)

## What it does

**Hours**
- Timer by project, discipline and area (modeling, documentation, take-offs), with a lunch break deducted.
- History, a calendar with holidays and non-working days, hours per m² and project comparison.
- Configurable reports and executive views, with PDF and Excel export.

**BIM production**
- Drawing register with codes `project-trade-subtrade-number` (for example `10-ARQ-PA-05`), revisions and issue status. Trades and sub-trades are edited in the **Maestro** screen.
- Loading a folder of issued PDFs: it detects new revisions and builds the batch that updates the register.
- Print control (what was printed, who received it, what is current).
- Modeling and documentation progress by system, take-offs and budget status by item.
- 4-week look-ahead planning, planned vs. actual hours, constraints and a monthly report.

**Users**: admin, user and viewer.

## Try it without setting up Firebase

```bash
npm ci
npm run demo
```

This opens the app with an in-memory database and invented data. A bar at the bottom lets you view it as each role. Nothing you enter is saved.

## Install it

See [docs/installation.md](docs/installation.md). In short: a Firebase project (Firestore and Authentication), a `.env.local` file with its configuration, the rules in `firestore.rules` with your office's emails, and static hosting (Vercel, for example).

## Development

```bash
npm run dev          # real app (needs .env.local)
npm run demo         # app with invented data
npm test             # tests for loading issued PDFs
npm run build        # production build in dist/
```

How it is built: [docs/architecture.md](docs/architecture.md).

Stack: React 18, Vite, Zustand, React Router, Firebase (Firestore and Auth), Recharts, react-grid-layout, jsPDF and SheetJS.

## License

[MIT](LICENSE).
