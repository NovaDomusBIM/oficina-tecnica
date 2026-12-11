import React, { useState, useEffect } from 'react'
import { useNavigate, Navigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { SplashLoad } from '../../components/SplashLoad'
import { Btn } from '../../components'
import logoClaro from '../../assets/logo-claro.png'

export function Login() {
  const login = useStore(s => s.login)
  const usuarioActual = useStore(s => s.usuarioActual)
  const cargando = useStore(s => s.cargando)
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  // Navegar cuando Firebase confirme el login (el visor va directo a su única pantalla)
  useEffect(() => {
    if (usuarioActual) navigate(usuarioActual.rol === 'visor' ? '/reportes-ejecutivos' : '/dashboard', { replace: true })
  }, [usuarioActual])

  if (cargando) return <SplashLoad/>

  const handleLogin = async (e) => {
    e?.preventDefault()
    if (!email || !pass) { setError('Completá el email y la contraseña.'); return }
    setLoading(true); setError('')
    try {
      await login(email.trim(), pass)   // la navegación la hace el useEffect
    } catch (err) {
      const sinRed = /network/i.test(err?.code || err?.message || '')
      setError(sinRed ? 'No hay conexión. Revisá internet y probá de nuevo.' : 'Email o contraseña incorrectos.')
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px,5fr) 7fr', minHeight: '100vh' }}>
      {/* Panel de marca */}
      <div style={{ background: 'var(--nd-dark)', color: '#fff', display: 'flex', flexDirection: 'column', padding: '48px 48px 32px', position: 'relative', overflow: 'hidden' }}>
        {/* Trama de líneas finas, como las del brandbook */}
        <svg aria-hidden="true" width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.5 }} preserveAspectRatio="none">
          {[0, 1, 2, 3].map(i => <rect key={'r' + i} x={`${58 + i * 3}%`} y={`${62 + i * 3}%`} width="60%" height="60%" fill="none" stroke={i === 0 ? '#ff6e42' : 'rgba(255,255,255,0.22)'} strokeWidth="0.75"/>)}
        </svg>
        <img src={logoClaro} alt="Oficina Técnica" style={{ width: 200, position: 'relative' }}/>
        <div style={{ marginTop: 'auto', position: 'relative' }}>
          <div style={{ fontFamily: 'var(--font-title)', fontSize: 13, fontWeight: 700, letterSpacing: '0.2em' }}>OT<span style={{ color: 'var(--nd-light)' }}>TRACKER</span></div>
          <h2 style={{ fontSize: 30, lineHeight: 1.15, fontWeight: 700, margin: '12px 0 16px', maxWidth: 380 }}>Horas y producción de la Oficina Técnica</h2>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 1.6, maxWidth: 360 }}>Registro de horas, planos y revisiones, impresiones, cómputos y el informe mensual, en un solo lugar.</p>
          <div style={{ marginTop: 40, paddingTop: 14, borderTop: '0.5px solid rgba(255,255,255,0.18)', display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em' }}>
            <span>OFICINA TÉCNICA</span>
            <span>V6.61</span>
          </div>
        </div>
      </div>

      {/* Formulario */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--nd-bg)', padding: 24 }}>
        <form onSubmit={handleLogin} style={{ width: 340 }} noValidate>
          <p className="nd-card-title" style={{ marginBottom: 8 }}>Acceso interno</p>
          <h1 style={{ fontSize: 26, marginBottom: 24 }}>Iniciar sesión</h1>
          <label className="nd-label" htmlFor="nd-email">Email</label>
          <input id="nd-email" className="nd-input" style={{ height: 40, fontSize: 14, marginBottom: 16 }} type="email" autoComplete="username" placeholder="nombre@empresa.com" value={email} onChange={e => setEmail(e.target.value)} autoFocus/>
          <label className="nd-label" htmlFor="nd-pass">Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input id="nd-pass" className="nd-input" style={{ height: 40, fontSize: 14, paddingRight: 40 }} type={showPass ? 'text' : 'password'} autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)}/>
            <button type="button" className="nd-iconbtn" onClick={() => setShowPass(v => !v)} title={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              style={{ position: 'absolute', right: 6, top: 7 }}>{showPass ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
          </div>
          <p role="alert" style={{ fontSize: 12.5, color: 'var(--nd-danger-ink)', minHeight: 20, margin: '8px 0 8px' }}>{error}</p>
          <Btn type="submit" disabled={loading} style={{ width: '100%', height: 40, fontSize: 13.5 }}>{loading ? 'Ingresando…' : <>Ingresar <ArrowRight size={15}/></>}</Btn>
          <p className="nd-hint" style={{ marginTop: 20 }}>Si no tenés usuario, pedíselo al administrador de la oficina técnica.</p>
        </form>
      </div>
    </div>
  )
}

export function ProtectedRoute({ children }) {
  const usuarioActual = useStore(s => s.usuarioActual)
  const cargando = useStore(s => s.cargando)
  const location = useLocation()
  if (cargando) return <SplashLoad/>
  if (!usuarioActual) return <Navigate to="/login" replace/>
  // Visor: solo Reportes Ejecutivos
  const rutasVisor = ['/reportes-ejecutivos', '/login']
  if (usuarioActual.rol === 'visor' && !rutasVisor.some(r => location.pathname.startsWith(r))) {
    return <Navigate to="/reportes-ejecutivos" replace/>
  }
  // Administración (proyectos, actividades, usuarios, tiempo libre): solo admin, también por URL
  const rutasAdmin = ['/proyectos', '/actividades', '/usuarios', '/tiempo-libre']
  if (usuarioActual.rol !== 'admin' && rutasAdmin.some(r => location.pathname.startsWith(r))) {
    return <Navigate to="/dashboard" replace/>
  }
  return children
}
