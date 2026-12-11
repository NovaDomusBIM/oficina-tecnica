// Sistema de componentes de la app. Todo lo visual compartido vive acá
// (los estilos están en index.css como clases .nd-*). Los gráficos, en ./charts.
import React, { useEffect, useId, useRef } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../store/useStore'
import logoClaro from '../assets/logo-claro.png'
import {
  Home, Play, List, Calendar, BarChart2, GitCompare, FileDown, Building2, Users, Umbrella, Layers, LogOut, User,
  LayoutDashboard, Clock, FileStack, FileText, TrendingUp, Printer, Scale, CalendarClock, History, Calculator,
  X, Search, ArrowUpDown, ArrowUp, ArrowDown,
} from 'lucide-react'

const cx = (...a) => a.filter(Boolean).join(' ')

// ── Navegación ──────────────────────────────────────────────────────────────
function NavItem({ to, icon: Icon, label }) {
  return <NavLink to={to} className={({ isActive }) => cx('nd-nav', isActive && 'active')}><Icon size={15}/>{label}</NavLink>
}

export function Layout({ children }) {
  const usuarioActual = useStore(s => s.usuarioActual)
  const logout = useStore(s => s.logout)
  const navigate = useNavigate()
  const location = useLocation()
  const isAdmin = usuarioActual?.rol === 'admin'
  const isVisor = usuarioActual?.rol === 'visor'
  // El módulo activo se deduce de la ruta
  const modulo = location.pathname.startsWith('/prod') ? 'produccion' : 'horas'
  const handleLogout = async () => {
    try { await logout() } catch (e) { /* igual salimos */ }
    navigate('/login', { replace: true })
  }
  return (
    <div className="nd-app">
      <nav className="nd-side" aria-label="Navegación principal">
        <button className="nd-side-brand" onClick={() => navigate(isVisor ? '/reportes-ejecutivos' : '/dashboard')} title="Ir al inicio">
          <img src={logoClaro} alt="Oficina Técnica"/>
          <div className="nd-side-app">OT<span>TRACKER</span></div>
          <div className="nd-side-sub">Oficina Técnica</div>
        </button>

        {!isVisor && (
          <div className="nd-modsw" role="group" aria-label="Módulo">
            <button aria-pressed={modulo === 'horas'} onClick={() => navigate('/dashboard')}><Clock size={13}/>Horas</button>
            <button aria-pressed={modulo === 'produccion'} onClick={() => navigate('/prod/comando')}><FileStack size={13}/>Producción</button>
          </div>
        )}

        {!isVisor && modulo === 'horas' && <>
          <p className="nd-nav-sec">Registro</p>
          <NavItem to="/dashboard"  icon={Home}     label="Resumen"/>
          <NavItem to="/timer"      icon={Play}     label="Timer"/>
          <NavItem to="/historial"  icon={List}     label="Historial"/>
          <NavItem to="/calendario" icon={Calendar} label="Calendario"/>
          <p className="nd-nav-sec">Análisis</p>
          <NavItem to="/metricas"   icon={BarChart2}  label="Productividad HH/m²"/>
          <NavItem to="/comparador" icon={GitCompare} label="Comparar obras"/>
          <NavItem to="/reportes"   icon={FileDown}   label="Exportar horas"/>
        </>}

        {!isVisor && modulo === 'produccion' && <>
          <p className="nd-nav-sec">Seguimiento</p>
          <NavItem to="/prod/comando"      icon={LayoutDashboard} label="Tablero"/>
          <NavItem to="/prod/tareas"       icon={CalendarClock}   label="Planificación"/>
          <NavItem to="/prod/dashboard"    icon={BarChart2}       label="Avance"/>
          <NavItem to="/prod/avance"       icon={TrendingUp}      label="Avance general"/>
          <NavItem to="/prod/computos"     icon={Calculator}      label="Cómputos y presup."/>
          <NavItem to="/prod/plan-vs-real" icon={Scale}           label="Planif. vs Avance"/>
          <p className="nd-nav-sec">Documentación</p>
          <NavItem to="/prod/planos"       icon={FileText}  label="Planos"/>
          <NavItem to="/prod/impresiones"  icon={Printer}   label="Impresiones"/>
          <NavItem to="/prod/maestro"      icon={FileStack} label="Maestro"/>
          <p className="nd-nav-sec">Control</p>
          <NavItem to="/prod/informe"      icon={FileDown}  label="Informe mensual"/>
          <NavItem to="/prod/actividad"    icon={History}   label="Actividad"/>
        </>}

        {/* Visor: solo reportes ejecutivos */}
        {isVisor && <NavItem to="/reportes-ejecutivos" icon={LayoutDashboard} label="Rep. Ejecutivos"/>}

        {isAdmin && <>
          <p className="nd-nav-sec">Administración</p>
          <NavItem to="/proyectos"    icon={Building2} label="Proyectos"/>
          <NavItem to="/actividades"  icon={Layers}    label="Actividades"/>
          <NavItem to="/usuarios"     icon={Users}     label="Usuarios"/>
          <NavItem to="/tiempo-libre" icon={Umbrella}  label="Tiempo libre"/>
        </>}

        <div className="nd-side-user">
          <button onClick={() => !isVisor && navigate('/perfil')} title={isVisor ? undefined : 'Mi perfil'} style={{ cursor: isVisor ? 'default' : 'pointer' }}>
            <Avatar iniciales={usuarioActual?.iniciales} color={usuarioActual?.color} size={26}/>
            <span>{usuarioActual?.nombre?.split(' ')[0]}</span>
          </button>
          <button onClick={handleLogout} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={14}/></button>
        </div>
      </nav>
      <main className="nd-main">{children}</main>
    </div>
  )
}

export function PageWrap({ children }) { return <div className="nd-page">{children}</div> }

export function Topbar({ title, subtitle, children }) {
  const usuarioActual = useStore(s => s.usuarioActual)
  const navigate = useNavigate()
  const isVisor = usuarioActual?.rol === 'visor'
  return (
    <header className="nd-top">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="nd-top-sub">{subtitle}</p>}
      </div>
      <div className="nd-top-actions">
        {children}
        {/* El click al perfil va solo en el avatar (si no, los botones hijos navegan al perfil) */}
        <button className="nd-top-user" onClick={() => !isVisor && navigate('/perfil')} title={isVisor ? 'Visor' : 'Mi perfil'}>
          {usuarioActual?.rol && usuarioActual.rol !== 'usuario' && <span className="nd-top-rol">{usuarioActual.rol}</span>}
          <Avatar iniciales={usuarioActual?.iniciales} color={usuarioActual?.color} size={30}/>
        </button>
      </div>
    </header>
  )
}

export function Avatar({ iniciales, color, size = 32 }) {
  return <div className="nd-avatar" style={{ width: size, height: size, background: color || 'var(--nd-mid)', fontSize: Math.max(9, size * 0.34) }}>{iniciales}</div>
}

// ── Etiquetas ───────────────────────────────────────────────────────────────
const TONOS = {
  mid:    { background: 'var(--nd-mid)', color: '#fff' },
  soft:   { background: 'var(--nd-info-bg)', color: 'var(--nd-mid)' },
  info:   { background: 'var(--nd-info-bg)', color: 'var(--nd-mid)' },
  amber:  { background: 'var(--nd-warn-bg)', color: 'var(--nd-amber-ink)' },
  warn:   { background: 'var(--nd-warn-bg)', color: 'var(--nd-amber-ink)' },
  red:    { background: 'var(--nd-danger-bg)', color: 'var(--nd-danger-ink)' },
  danger: { background: 'var(--nd-danger-bg)', color: 'var(--nd-danger-ink)' },
  ok:     { background: 'var(--nd-ok-bg)', color: 'var(--nd-ok)' },
  neutral:{ background: 'var(--nd-neutral-bg)', color: 'var(--nd-ink-3)' },
}
// Tono de una etiqueta: par fondo/texto que pasa AA. Úsese siempre con texto.
export const tono = (t) => TONOS[t] || TONOS.neutral
// Tono por % de avance (misma regla en Planos, Avance y Cómputos)
export const tonoPct = (p) => p >= 100 ? 'ok' : p >= 50 ? 'warn' : p > 0 ? 'danger' : 'neutral'

export function Badge({ children, color = 'mid', title }) {
  return <span className="nd-badge" style={tono(color)} title={title}>{children}</span>
}
// Etiqueta de % (número + símbolo, color de apoyo)
export function Pct({ value, title }) {
  if (value == null) return <span className="nd-badge" style={tono('neutral')} title={title}>—</span>
  return <span className="nd-badge" style={{ ...tono(tonoPct(value)), minWidth: 44, justifyContent: 'center' }} title={title}>{value}%</span>
}
export function DiscBadge({ disc }) {
  if (!disc) return null
  const c = disc.color || '#7F8C8D'
  return <span className="nd-tag" style={{ borderLeft: `3px solid ${c}`, background: 'var(--nd-neutral-bg)', color: 'var(--nd-ink)', fontWeight: 600 }} title={disc.nombre}>{disc.codigo}</span>
}
// Siglas de persona (documenta / imprime)
export function Sigla({ children }) {
  return children ? <span className="nd-tag">{children}</span> : <span style={{ color: 'var(--nd-ink-4)' }}>—</span>
}
export function Mono({ children, style }) { return <span className="nd-mono" style={style}>{children}</span> }

// ── Superficies ─────────────────────────────────────────────────────────────
export function Card({ children, style, className, ...rest }) {
  return <div className={cx('nd-card', className)} style={style} {...rest}>{children}</div>
}
export function CardTitle({ children, color, right }) {
  if (right) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
    <p className="nd-card-title" style={{ color, marginBottom: 0 }}>{children}</p>{right}
  </div>
  return <p className="nd-card-title" style={{ color }}>{children}</p>
}
// Indicador: etiqueta, número grande en negro, detalle. `color` es solo un filete de apoyo.
export function Kpi({ label, value, unit, sub, color, icon: Icon, title, onClick }) {
  return (
    <div className="nd-kpi" title={title} onClick={onClick} style={{ borderTop: color ? `2px solid ${color}` : undefined, cursor: onClick ? 'pointer' : undefined }}>
      <div className="nd-kpi-label">{Icon && <Icon size={12}/>}{label}</div>
      <div className="nd-kpi-value">{value}{unit && <small>{unit}</small>}</div>
      {sub && <div className="nd-kpi-sub">{sub}</div>}
    </div>
  )
}
export function MetricCard({ label, value, sub, color }) { return <Kpi label={label} value={value} sub={sub} color={color}/> }
export function Grid({ cols = 4, min, gap = 12, children, style }) {
  return <div className="nd-grid" style={{ gridTemplateColumns: min ? `repeat(auto-fit,minmax(${min}px,1fr))` : `repeat(${cols},minmax(0,1fr))`, gap, ...style }}>{children}</div>
}
export function EmptyState({ icon: Icon, children, hint, style }) {
  return <div className="nd-empty" style={style}>{Icon && <div><Icon size={24}/></div>}<p>{children}</p>{hint && <p>{hint}</p>}</div>
}
export function Loading({ texto = 'Cargando' }) {
  return <div className="nd-loading"><span>{texto}</span><span className="nd-loadbar"/></div>
}
export function Bar({ value, max = 100, color = 'var(--nd-mid)', height = 6, style }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return <div className="nd-bar" style={{ height, ...style }}><i style={{ width: `${w}%`, background: color }}/></div>
}

// Lista ordenada con barra: reparto por disciplina, persona, obra. filas: [{label, valor, color, sub}]
export function Ranking({ filas, unit = 'h', decimales = 1, total, vacio = 'Sin datos', labelWidth = 64, max }) {
  if (!filas?.length) return <p className="nd-hint" style={{ padding: '12px 0' }}>{vacio}</p>
  const tot = total ?? filas.reduce((a, f) => a + (f.valor || 0), 0)
  const mx = max ?? Math.max(...filas.map(f => f.valor || 0), 0.0001)
  const fmt = (v) => (+v || 0).toLocaleString('es-AR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
  return (
    <div role="list">
      {filas.map(f => (
        <div role="listitem" key={f.label} title={f.title} style={{ display: 'grid', gridTemplateColumns: `${labelWidth}px minmax(40px,1fr) auto 38px`, gap: 10, alignItems: 'center', padding: '5px 0', fontSize: 12.5, opacity: f.apagado ? 0.45 : 1 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--nd-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {f.color && <i style={{ width: 8, height: 8, borderRadius: 1, background: f.color, flexShrink: 0 }}/>}{f.label}
          </span>
          <Bar value={f.valor} max={mx} color={f.color || 'var(--nd-mid)'}/>
          <span style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{f.valor > 0 ? `${fmt(f.valor)} ${unit}` : '—'}</span>
          <span style={{ textAlign: 'right', color: 'var(--nd-ink-3)', fontSize: 11.5 }}>{tot > 0 && f.valor > 0 ? `${Math.round((f.valor / tot) * 100)}%` : ''}</span>
        </div>
      ))}
    </div>
  )
}

// ── Controles ───────────────────────────────────────────────────────────────
export function Btn({ children, onClick, variant = 'primary', size, style, disabled, title, type = 'button', ...rest }) {
  return <button type={type} className={cx('nd-btn', `nd-btn-${variant}`, size === 'sm' && 'nd-btn-sm')} style={style} onClick={onClick} disabled={disabled} title={title} {...rest}>{children}</button>
}
// Botón de solo ícono: `title` es obligatorio (tooltip + nombre accesible)
export function IconBtn({ icon: Icon, title, onClick, danger, size = 14, disabled, style }) {
  return <button type="button" className={cx('nd-iconbtn', danger && 'danger')} title={title} aria-label={title} onClick={onClick} disabled={disabled} style={style}><Icon size={size}/></button>
}

export function Field({ label, children, style, htmlFor }) {
  return <div className="nd-field" style={style}>{label && <label className="nd-label" htmlFor={htmlFor}>{label}</label>}{children}</div>
}
export function Input({ label, style, wrapStyle, className, ...props }) {
  const id = useId()
  return <Field label={label} htmlFor={id} style={wrapStyle}>
    <input id={id} className={cx('nd-input', className)} style={style} aria-label={label ? undefined : props.placeholder || props.title} {...props}/>
  </Field>
}
export function Select({ label, children, style, wrapStyle, className, ...props }) {
  const id = useId()
  return <Field label={label} htmlFor={id} style={wrapStyle}>
    <select id={id} className={cx('nd-input', className)} style={style} aria-label={label ? undefined : props.title} {...props}>{children}</select>
  </Field>
}
// Select / input sueltos (sin margen), para barras de filtros y Topbar
export function Sel({ label, children, style, width, ...props }) {
  return <select className="nd-input nd-input-sm" aria-label={label} title={label} style={{ width: width || 'auto', ...style }} {...props}>{children}</select>
}
// Selector de obra de las pantallas de Producción
export function ProyectoSelect({ value, onChange, proyectos }) {
  return <Sel label="Obra" value={value} onChange={e => onChange(e.target.value)} style={{ minWidth: 150, fontWeight: 600 }}>
    {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
  </Sel>
}
export function SearchInput({ value, onChange, placeholder = 'Buscar…', style, width }) {
  return <div className="nd-search" style={{ width, ...style }}>
    <Search size={14}/>
    <input className="nd-input nd-input-sm" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}/>
    {value && <button type="button" className="nd-iconbtn" onClick={() => onChange('')} title="Limpiar búsqueda" aria-label="Limpiar búsqueda"><X size={13}/></button>}
  </div>
}
// Opciones excluyentes (vistas, modos)
export function Segmented({ value, onChange, options, label }) {
  return <div className="nd-seg" role="group" aria-label={label}>
    {options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}
  </div>
}
// Chip de filtro con contador opcional y punto de color de apoyo
export function Chip({ active, onClick, children, count, color, title }) {
  return <button type="button" className="nd-chip" aria-pressed={!!active} onClick={onClick} title={title}>
    {color && <span className="dot" style={{ background: color }}/>}{children}{count != null && <span className="n">{count}</span>}
  </button>
}

// Celda numérica editable: se escribe libre y se guarda al salir o con Enter (Escape descarta).
// Evita una escritura a Firestore (y una línea en Actividad) por cada tecla.
export function NumCell({ value, onCommit, min = 0, max, entero = true, label, className = 'nd-pct-in', style }) {
  const [v, setV] = React.useState(String(value ?? 0))
  useEffect(() => { setV(String(value ?? 0)) }, [value])
  const guardar = () => {
    let n = entero ? parseInt(v) : parseFloat(v)
    if (isNaN(n)) n = 0
    if (min != null) n = Math.max(min, n)
    if (max != null) n = Math.min(max, n)
    setV(String(n))
    if (n !== (value ?? 0)) onCommit(n)
  }
  return <input type="number" min={min} max={max} className={className} aria-label={label} title={label} value={v}
    onChange={e => setV(e.target.value)} onBlur={guardar}
    onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') { setV(String(value ?? 0)); const t = e.target; setTimeout(() => t.blur(), 0) } }}
    style={style}/>
}

// Encabezado de columna ordenable
export function SortTh({ col, orden, onSort, className, children, style }) {
  const activo = orden.col === col
  const Icon = !activo ? ArrowUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <th className={cx('nd-th-sort', className)} style={style} onClick={() => onSort(col)} aria-sort={activo ? (orden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <span>{children}<Icon size={11} style={{ opacity: activo ? 0.9 : 0.4 }}/></span>
    </th>
  )
}

// ── Modal ───────────────────────────────────────────────────────────────────
export function Modal({ children, onClose, title, width = 460 }) {
  // Bloquear el scroll de la página de fondo mientras el modal está abierto
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  // Escape cierra (salvo que haya un diálogo de confirmación encima)
  const cerrarRef = useRef(onClose)
  cerrarRef.current = onClose
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !useStore.getState()._dialogo) cerrarRef.current?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // El overlay cierra SOLO si el click empezó y terminó en el overlay mismo.
  // Así, si arrastrás una selección de texto desde adentro y soltás afuera, no se cierra.
  const mouseDownEnOverlay = useRef(false)
  return (
    <div className="nd-overlay"
      onMouseDown={e => { mouseDownEnOverlay.current = (e.target === e.currentTarget) }}
      onClick={e => { if (e.target === e.currentTarget && mouseDownEnOverlay.current) onClose() }}>
      <div className="nd-modal" role="dialog" aria-modal="true" aria-label={title} style={{ width }}
        onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
        {title && <div className="nd-modal-head"><h2>{title}</h2><IconBtn icon={X} title="Cerrar" onClick={onClose} size={16}/></div>}
        <div className="nd-modal-body">{children}</div>
      </div>
    </div>
  )
}
export function ModalActions({ children }) {
  return <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>{children}</div>
}

// Barra flotante de selección múltiple
export function FloatingBar({ count, singular, plural, children, onCancel }) {
  if (!count) return null
  return (
    <div className="nd-float" role="toolbar" aria-label="Acciones sobre la selección">
      <span className="nd-float-n">{count} {count === 1 ? singular : plural}</span>
      {children}
      <Btn variant="ghost" onClick={onCancel}>Cancelar</Btn>
    </div>
  )
}

// ── Diálogos globales (confirmación y aviso, reemplazan alert/confirm) + avisos breves ──
export function Dialogos() {
  const _dialogo = useStore(s => s._dialogo)
  const _cerrarDialogo = useStore(s => s._cerrarDialogo)
  const _avisos = useStore(s => s._avisos)
  useEffect(() => {
    if (!_dialogo) return
    const onKey = (e) => {
      if (e.key === 'Escape') _cerrarDialogo(false)
      if (e.key === 'Enter')  _cerrarDialogo(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [_dialogo])
  const esConfirm = _dialogo?.tipo === 'confirmar'
  return (
    <>
      {_dialogo && (
        <div className="nd-overlay" style={{ zIndex: 10000 }} onClick={() => _cerrarDialogo(false)}>
          <div className="nd-modal" role="alertdialog" aria-modal="true" aria-label={_dialogo.titulo || 'Aviso'} style={{ width: 420 }} onClick={e => e.stopPropagation()}>
            <div className="nd-modal-body" style={{ paddingTop: 20 }}>
              {_dialogo.titulo && <h2 style={{ fontSize: 15, marginBottom: 8 }}>{_dialogo.titulo}</h2>}
              <p style={{ fontSize: 13, color: 'var(--nd-ink-2)', lineHeight: 1.55, whiteSpace: 'pre-line', maxHeight: '60vh', overflowY: 'auto' }}>{_dialogo.mensaje}</p>
              <ModalActions>
                {esConfirm && <Btn variant="secondary" onClick={() => _cerrarDialogo(false)}>Cancelar</Btn>}
                <Btn variant={_dialogo.peligro ? 'danger' : 'primary'} onClick={() => _cerrarDialogo(true)} autoFocus>
                  {esConfirm ? (_dialogo.textoOk || 'Confirmar') : 'Entendido'}
                </Btn>
              </ModalActions>
            </div>
          </div>
        </div>
      )}
      {_avisos?.length > 0 && (
        <div className="nd-toasts" role="status" aria-live="polite">
          {_avisos.map(a => <div key={a.id} className={cx('nd-toast', a.tipo === 'error' && 'error')}>{a.texto}</div>)}
        </div>
      )}
    </>
  )
}
