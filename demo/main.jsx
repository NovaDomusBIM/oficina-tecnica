// Modo demo: la app completa, con la capa de Firebase reemplazada por una base
// en memoria con datos inventados (test/fake-data.js). No necesita cuenta de
// Firebase ni conexión, y nada de lo que se cargue se guarda.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from '../src/app/App'
import '../src/index.css'
import { useStore } from '../src/store/useStore'

const ROLES = [['admin', 'Administrador'], ['usuario', 'Usuario de la oficina'], ['visor', 'Visor']]
const rolActual = new URLSearchParams(location.search).get('rol') || sessionStorage.getItem('nd_rol') || 'admin'
useStore.getState().initAuth()

function BarraDemo() {
  const cambiar = (rol) => { sessionStorage.clear(); location.href = `/login?rol=${rol}` }
  return (
    <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 9999, display: 'flex', gap: 8,
      alignItems: 'center', justifyContent: 'center', padding: '6px 10px', fontSize: 12,
      background: '#1c2628', color: '#fff', fontFamily: 'system-ui, sans-serif' }}>
      <b>DEMO</b><span>datos inventados, no se guarda nada · ver como:</span>
      <select value={rolActual} onChange={e => cambiar(e.target.value)} style={{ fontSize: 12 }}>
        {ROLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter><App /></BrowserRouter>
    <BarraDemo />
  </React.StrictMode>
)
