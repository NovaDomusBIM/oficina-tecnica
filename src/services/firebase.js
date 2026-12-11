import { db, auth } from '../firebase'
import {
  collection, doc, getDocs, setDoc, addDoc,
  updateDoc, deleteDoc, onSnapshot, writeBatch
} from 'firebase/firestore'
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth'

export const loginFirebase  = (email, pass) => signInWithEmailAndPassword(auth, email, pass)
export const logoutFirebase = () => signOut(auth)
export const onAuthChange   = (cb) => onAuthStateChanged(auth, cb)

export const getCol    = async (nombre) => {
  const snap = await getDocs(collection(db, nombre))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}
// onErr: sin esto, un "Missing or insufficient permissions" quedaba solo en la consola.
export const listenCol = (nombre, cb, onErr) =>
  onSnapshot(collection(db, nombre),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    err => { console.error(`listenCol(${nombre})`, err); onErr && onErr(err) }
  )
export const addItem    = (col, data)     => addDoc(collection(db, col), data)
export const setItem    = (col, id, data) => setDoc(doc(db, col, id), data)
export const updateItem = (col, id, data) => updateDoc(doc(db, col, id), data)
export const deleteItem = (col, id)       => deleteDoc(doc(db, col, id))

export async function seedIfEmpty(disciplinas, proyectos, usuarios, tiempoLibre, areas) {
  const snap = await getDocs(collection(db, 'disciplinas'))
  if (!snap.empty) return
  const batch = writeBatch(db)
  disciplinas.forEach(d => batch.set(doc(db, 'disciplinas', d.id), d))
  proyectos.forEach(p   => batch.set(doc(db, 'proyectos',   p.id), p))
  usuarios.forEach(u    => batch.set(doc(db, 'usuarios',    u.id), u))
  batch.set(doc(db, 'config', 'tiempoLibre'), tiempoLibre)
  batch.set(doc(db, 'config', 'areas'), { lista: areas })
  await batch.commit()
}
