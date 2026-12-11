// Stub de services/firebase para pruebas: todo en memoria, datos falsos (ver fake-data.js).
import { FAKE, USUARIOS_FAKE } from './fake-data.js'
const cols = JSON.parse(JSON.stringify(FAKE))
const subs = {}
let seq = 1
const emit = (n) => (subs[n] || []).forEach(cb => cb((cols[n] || []).map(d => ({ ...d }))))
window.__cols = cols
window.__escrituras = []
const log = (op, col, id) => window.__escrituras.push(`${op} ${col}/${id}`)
export const auth = {}, db = {}
const rol = new URLSearchParams(location.search).get('rol') || sessionStorage.getItem('nd_rol') || 'admin'
sessionStorage.setItem('nd_rol', rol)
const yo = USUARIOS_FAKE.find(u => u.rol === rol) || USUARIOS_FAKE[0]
export const loginFirebase = async (email) => ({ user: { uid: yo.id, email: yo.email, displayName: yo.nombre } })
export const logoutFirebase = async () => {}
export const onAuthChange = (cb) => { setTimeout(() => cb(rol === 'anon' ? null : { uid: yo.id, email: yo.email, displayName: yo.nombre }), 0); return () => {} }
export const getCol = async (n) => (cols[n] || []).map(d => ({ ...d }))
export const listenCol = (n, cb, onErr) => { (subs[n] = subs[n] || []).push(cb); setTimeout(() => cb((cols[n] || []).map(d => ({ ...d }))), 0); return () => { subs[n] = (subs[n] || []).filter(x => x !== cb) } }
export const addItem = async (n, data) => { const id = `auto_${seq++}`; (cols[n] = cols[n] || []).push({ ...data, id }); log('add', n, id); emit(n); return { id } }
export const setItem = async (n, id, data) => { cols[n] = (cols[n] || []).filter(d => d.id !== id); cols[n].push({ ...data, id }); log('set', n, id); emit(n) }
export const updateItem = async (n, id, data) => { const d = (cols[n] || []).find(x => x.id === id); if (!d) throw new Error(`No document to update: ${n}/${id}`); Object.assign(d, data); log('upd', n, id); emit(n) }
export const deleteItem = async (n, id) => { cols[n] = (cols[n] || []).filter(d => d.id !== id); log('del', n, id); emit(n) }
export const seedIfEmpty = async () => {}
