import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

// La configuración sale de variables de entorno (ver .env.example).
const env = import.meta.env || {}
const firebaseConfig = {
  apiKey:            env.VITE_FIREBASE_API_KEY || 'sin-configurar',
  authDomain:        env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         env.VITE_FIREBASE_PROJECT_ID || 'demo-oficina-tecnica',
  storageBucket:     env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             env.VITE_FIREBASE_APP_ID,
}
if (!env.VITE_FIREBASE_API_KEY) {
  console.error('[oficina-tecnica] Falta la configuración de Firebase: copiá .env.example a .env.local y completalo, o usá npm run demo.')
}

const app  = initializeApp(firebaseConfig)
export const db   = getFirestore(app)
export const auth = getAuth(app)
