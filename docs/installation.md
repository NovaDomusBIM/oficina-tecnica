# Installation

[Versión en español](instalacion.md)

## 1. Firebase project

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. Enable **Firestore Database** and **Authentication** with the **Email/Password** method.
3. In Project settings > Your apps, add a **Web** app and copy its configuration.

## 2. Local configuration

```bash
cp .env.example .env.local
```

Fill in `.env.local` with the web app's values. This configuration is not secret (it ships to the browser); the rules in step 3 are what protect the data.

## 3. Rules

Edit `firestore.rules` and list your office's emails, in lowercase, in `cuentas()`. Paste the file into Firestore > Rules and publish.

Only those accounts can read and write. Add each new person to the list and publish again.

## 4. First admin

1. Authentication > Users > Add user: your email (the same one you put in the rules) and a password.
2. Sign in to the app with that user. The first time, with an empty database, it loads sample disciplines, areas, projects and users (`src/data/mock.js`) and creates you as a regular user.
3. In Firestore > collection `usuarios`, open your document and change `rol` to `"admin"`. Reload the app.

Then, from the app: **Proyectos** to add your projects and delete the sample ones, **Usuarios** for the rest of the team (remember to add them to the rules too) and **Maestro** for the drawing trades and sub-trades. The sample users (`@empresa.com`) can be deleted.

## 5. Deploy

Any static host works. With Vercel: import the repository, add the same `VITE_FIREBASE_*` variables in Settings > Environment Variables and deploy. `vercel.json` already routes every path to `index.html`.
