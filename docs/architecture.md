# How it is built

[Versión en español](arquitectura.md)

A single-page app (React + Vite) that talks directly to Firebase. There is no backend of its own.

## Folders

| Folder | Contents |
|---|---|
| `src/app` | Routes and overall layout |
| `src/features` | One folder per screen: timer, history, calendar, metrics, comparison, reports, executive reports, projects, profile, auth and `prod` (BIM production) |
| `src/store` | State with Zustand: `useStore` (hours, users, projects) and `useProdStore` (drawings, prints, progress, take-offs, plan) |
| `src/services/firebase.js` | Reads and writes to Firestore |
| `src/data` | Sample data (`mock.js`) and production catalogs (`catalogoProd.js`: trades, sub-trades, people and sample seeds) |
| `src/utils/publicados.js` | Pure logic for loading issued PDFs, with its tests in `test/` |
| `demo/` | Demo entry point: replaces Firebase with an in-memory database (`test/stub-firebase.js`) |

## Data in Firestore

- Hours: `registros`, `usuarios`, `proyectos`, `disciplinas`, `areas`, `config`, `tiempoLibre`, `vistas_ejecutivas`.
- BIM production: collections prefixed with `ndprod_` (drawings, prints, progress, take-offs, plan, tasks and constraints).

The rules (`firestore.rules`) only let the accounts in the `cuentas()` list read and write. Role permissions (admin, user, viewer) are applied by the interface.

## Tests

`npm test` runs the tests for loading issued PDFs. GitHub CI (`.github/workflows/ci.yml`) installs, tests and builds the app and the demo on every push.
