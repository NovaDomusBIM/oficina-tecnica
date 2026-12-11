# Instalación

[English version](installation.md)

## 1. Proyecto de Firebase

1. Crear un proyecto en la [consola de Firebase](https://console.firebase.google.com/).
2. Activar **Firestore Database** y **Authentication** con el método **Correo electrónico/contraseña**.
3. En Configuración del proyecto > Tus apps, agregar una app **Web** y copiar su configuración.

## 2. Configuración local

```bash
cp .env.example .env.local
```

Completar `.env.local` con los valores de la app web. Esa configuración no es secreta (viaja en el navegador); lo que protege los datos son las reglas del paso 3.

## 3. Reglas

Editar `firestore.rules` y poner en `cuentas()` los emails de la oficina, en minúsculas. Pegar el archivo en Firestore > Reglas y publicar.

Solo esas cuentas pueden leer y escribir. Cada persona nueva se agrega a la lista y se vuelve a publicar.

## 4. Primer administrador

1. Authentication > Usuarios > Agregar usuario: tu email (el mismo que pusiste en las reglas) y una contraseña.
2. Entrá a la app con ese usuario. La primera vez, con la base vacía, carga disciplinas, áreas, obras y usuarios de ejemplo (`src/data/mock.js`) y te crea como usuario común.
3. En Firestore > colección `usuarios`, abrí tu documento y cambiá `rol` a `"admin"`. Recargá la app.

Después, desde la app: **Proyectos** para cargar tus obras y borrar las de ejemplo, **Usuarios** para el resto del equipo (recordá sumarlos también a las reglas) y **Maestro** para los rubros y subrubros de los planos. Los usuarios de ejemplo (`@empresa.com`) se pueden borrar.

## 5. Publicarla

Cualquier hosting estático sirve. Con Vercel: importar el repositorio, cargar las mismas variables `VITE_FIREBASE_*` en Settings > Environment Variables y desplegar. `vercel.json` ya redirige todas las rutas a `index.html`.
