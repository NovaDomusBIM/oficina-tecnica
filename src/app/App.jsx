import React, { Suspense, lazy, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { SplashLoad } from '../components/SplashLoad'
import { Dialogos, Layout, PageWrap, Loading, Btn } from '../components'
import { Login, ProtectedRoute } from '../features/auth'

// Cada pantalla se descarga cuando se abre (code-splitting por ruta).
// Si después de un deploy el navegador pide un archivo que ya no existe, se recarga una vez.
const RECARGA_KEY = 'nd_recarga_chunk'
const perezoso = (cargar, nombre) => lazy(() => cargar().then(m => {
  try { sessionStorage.removeItem(RECARGA_KEY) } catch (e) { /* nada */ }
  return { default: m[nombre] }
}).catch(err => {
  let ya = false
  try { ya = sessionStorage.getItem(RECARGA_KEY) === '1'; if (!ya) sessionStorage.setItem(RECARGA_KEY, '1') } catch (e) { ya = true }
  if (!ya) { window.location.reload(); return new Promise(() => {}) }
  throw err
}))

const Dashboard  = perezoso(() => import('../features/auth/Dashboard'), 'Dashboard')
const Timer      = perezoso(() => import('../features/timer'), 'Timer')
const Historial  = perezoso(() => import('../features/historial'), 'Historial')
const Calendario = perezoso(() => import('../features/calendario'), 'Calendario')
const Metricas   = perezoso(() => import('../features/metricas'), 'Metricas')
const Comparador = perezoso(() => import('../features/comparador'), 'Comparador')
const Reportes   = perezoso(() => import('../features/reportes'), 'Reportes')
const Proyectos   = perezoso(() => import('../features/proyectos'), 'Proyectos')
const Actividades = perezoso(() => import('../features/proyectos'), 'Actividades')
const Usuarios    = perezoso(() => import('../features/proyectos'), 'Usuarios')
const TiempoLibre = perezoso(() => import('../features/proyectos'), 'TiempoLibre')
const Perfil     = perezoso(() => import('../features/perfil'), 'Perfil')
const ReportesEjecutivos = perezoso(() => import('../features/reportes-ejecutivos'), 'ReportesEjecutivos')
const ProdComando     = perezoso(() => import('../features/prod/Comando'), 'ProdComando')
const ProdDashboard   = perezoso(() => import('../features/prod/Dashboard'), 'ProdDashboard')
const ProdAvance      = perezoso(() => import('../features/prod/Avance'), 'ProdAvance')
const ProdPlanos      = perezoso(() => import('../features/prod/Planos'), 'ProdPlanos')
const ProdImpresiones = perezoso(() => import('../features/prod/Impresiones'), 'ProdImpresiones')
const ProdPlanVsReal  = perezoso(() => import('../features/prod/PlanVsReal'), 'ProdPlanVsReal')
const ProdTareas      = perezoso(() => import('../features/prod/Tareas'), 'ProdTareas')
const ProdActividad   = perezoso(() => import('../features/prod/Actividad'), 'ProdActividad')
const ProdMaestro     = perezoso(() => import('../features/prod/Maestro'), 'ProdMaestro')
const ProdInforme     = perezoso(() => import('../features/prod/Informe'), 'ProdInforme')
const ProdComputos    = perezoso(() => import('../features/prod/Computos'), 'ProdComputos')

// Precarga: con la app ya abierta y el navegador libre, se bajan en segundo plano las pantallas
// más usadas y los gráficos. Así el arranque sigue liviano y cambiar de pantalla no espera.
const PRECARGA = [
  () => import('../features/auth/Dashboard'), () => import('../features/timer'), () => import('../features/historial'),
  () => import('../features/prod/Comando'), () => import('../features/prod/Planos'), () => import('../features/prod/Impresiones'),
  () => import('../features/prod/Tareas'), () => import('../features/prod/Computos'), () => import('../features/prod/Avance'),
  () => import('../features/prod/Dashboard'), () => import('../features/prod/Informe'), () => import('../features/calendario'),
  () => import('../features/metricas'), () => import('../features/comparador'), () => import('../features/reportes'),
  () => import('../features/prod/PlanVsReal'), () => import('../features/prod/Actividad'), () => import('../features/prod/Maestro'),
]
let precargado = false
function precargar() {
  if (precargado) return
  precargado = true
  if (navigator.connection?.saveData) return   // respeta el ahorro de datos
  const ocioso = window.requestIdleCallback || ((f) => setTimeout(f, 300))
  let i = 0
  const sigue = () => { if (i >= PRECARGA.length) return; PRECARGA[i++]().catch(() => {}).finally(() => ocioso(sigue)) }
  setTimeout(() => ocioso(sigue), 1500)
}

// Si una pantalla falla al dibujarse, se ve el error (y cómo seguir) en vez de una página en blanco.
class Barrera extends React.Component {
  constructor(p) { super(p); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('Pantalla con error:', error, info?.componentStack) }
  componentDidUpdate(prev) { if (prev.ruta !== this.props.ruta && this.state.error) this.setState({ error: null }) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="nd-page" style={{ maxWidth: 640 }}>
        <div className="nd-card" style={{ marginTop: 40, borderLeft: '2px solid var(--nd-amber)' }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>Esta pantalla tuvo un error</h2>
          <p style={{ fontSize: 13, color: 'var(--nd-ink-2)', lineHeight: 1.5, marginBottom: 12 }}>
            Los datos no se tocaron. Probá recargar; si vuelve a pasar, copiá este texto y pasalo para corregirlo.
          </p>
          <pre style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, background: 'var(--nd-bg)', padding: 10, borderRadius: 3, whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 160, overflow: 'auto', marginBottom: 14 }}>
            {String(this.state.error?.message || this.state.error)}{'\n'}{window.location.pathname}
          </pre>
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn onClick={() => window.location.reload()}>Recargar</Btn>
            <Btn variant="secondary" onClick={() => { window.location.href = '/dashboard' }}>Ir al inicio</Btn>
          </div>
        </div>
      </div>
    )
  }
}

const Cargando = () => <Layout><PageWrap><Loading/></PageWrap></Layout>
const P = ({ children }) => <ProtectedRoute><Suspense fallback={<Cargando/>}>{children}</Suspense></ProtectedRoute>

export default function App() {
  const cargando = useStore(s => s.cargando)
  const { pathname } = useLocation()
  const rol = useStore(s => s.usuarioActual?.rol)
  useEffect(() => { if (rol && rol !== 'visor') precargar() }, [rol])
  if (cargando) return <SplashLoad/>
  return (
    <Barrera ruta={pathname}>
    <Dialogos />
    <Routes>
      <Route path="/login"               element={<Login/>}/>
      <Route path="/dashboard"           element={<P><Dashboard/></P>}/>
      <Route path="/timer"               element={<P><Timer/></P>}/>
      <Route path="/historial"           element={<P><Historial/></P>}/>
      <Route path="/calendario"          element={<P><Calendario/></P>}/>
      <Route path="/metricas"            element={<P><Metricas/></P>}/>
      <Route path="/comparador"          element={<P><Comparador/></P>}/>
      <Route path="/reportes"            element={<P><Reportes/></P>}/>
      <Route path="/reportes-ejecutivos" element={<P><ReportesEjecutivos/></P>}/>
      <Route path="/proyectos"           element={<P><Proyectos/></P>}/>
      <Route path="/actividades"         element={<P><Actividades/></P>}/>
      <Route path="/usuarios"            element={<P><Usuarios/></P>}/>
      <Route path="/tiempo-libre"        element={<P><TiempoLibre/></P>}/>
      <Route path="/perfil"              element={<P><Perfil/></P>}/>
      <Route path="/prod/comando"        element={<P><ProdComando/></P>}/>
      <Route path="/prod/dashboard"      element={<P><ProdDashboard/></P>}/>
      <Route path="/prod/avance"         element={<P><ProdAvance/></P>}/>
      <Route path="/prod/planos"         element={<P><ProdPlanos/></P>}/>
      <Route path="/prod/impresiones"    element={<P><ProdImpresiones/></P>}/>
      <Route path="/prod/plan-vs-real"   element={<P><ProdPlanVsReal/></P>}/>
      <Route path="/prod/tareas"         element={<P><ProdTareas/></P>}/>
      <Route path="/prod/actividad"      element={<P><ProdActividad/></P>}/>
      <Route path="/prod/maestro"        element={<P><ProdMaestro/></P>}/>
      <Route path="/prod/informe"        element={<P><ProdInforme/></P>}/>
      <Route path="/prod/computos"       element={<P><ProdComputos/></P>}/>
      <Route path="*"                    element={<Navigate to="/login" replace/>}/>
    </Routes>
    </Barrera>
  )
}
