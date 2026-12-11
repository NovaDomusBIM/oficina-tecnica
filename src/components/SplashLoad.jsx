import React from 'react'
import logoClaro from '../assets/logo-claro.png'

// Pantalla de carga: sobria, con una línea de cota que se va dibujando.
export function SplashLoad() {
  return (
    <div role="status" aria-label="Cargando" style={{ position: 'fixed', inset: 0, background: 'var(--nd-dark)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <img src={logoClaro} alt="Oficina Técnica" style={{ width: 220, marginBottom: 28, animation: 'fadeIn .5s ease-out' }}/>
      <svg width="220" height="14" viewBox="0 0 220 14" aria-hidden="true">
        <line x1="0" y1="7" x2="220" y2="7" stroke="rgba(255,255,255,0.14)" strokeWidth="0.5"/>
        <line x1="0.5" y1="2" x2="0.5" y2="12" stroke="rgba(255,255,255,0.5)" strokeWidth="0.75"/>
        <line x1="219.5" y1="2" x2="219.5" y2="12" stroke="rgba(255,255,255,0.5)" strokeWidth="0.75"/>
        <line x1="0" y1="7" x2="220" y2="7" stroke="var(--nd-amber)" strokeWidth="1.25" strokeDasharray="220" style={{ '--len': 220, animation: 'nd-trazo 1.6s ease-in-out infinite' }}/>
      </svg>
      <div style={{ marginTop: 22, fontFamily: 'var(--font-title)', fontSize: 12, fontWeight: 700, letterSpacing: '0.2em', color: '#fff' }}>
        OT<span style={{ color: 'var(--nd-light)' }}>TRACKER</span>
      </div>
      <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.45)', letterSpacing: '0.18em', marginTop: 6, textTransform: 'uppercase' }}>Oficina Técnica</div>
    </div>
  )
}
