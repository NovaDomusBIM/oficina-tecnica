import React, { useMemo, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, CardTitle, Kpi, Grid, Bar, Ranking, EmptyState, Loading, Btn, tono } from '../../components'
import { COLOR_AREA } from '../../components/charts'
import { useProdStore, calcularComputos } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { RUBROS } from '../../data/catalogoProd'
import { calcularHHm2 } from '../../utils'
import { TrendingUp, Clock, Ruler, AlertTriangle, FileText, Printer, CheckCircle2, ArrowRight, Box, Edit2, Trash2, Plus, Layers, User, CalendarClock } from 'lucide-react'

// Estilo visual por entidad/acción del audit trail
function estiloActividad(a) {
  if (a.accion === 'borrar') return { Icon: Trash2, color: 'var(--nd-danger-ink)', bg: 'rgba(220,38,38,0.1)' }
  if (a.accion === 'editar') return { Icon: Edit2, color: '#3d657b', bg: 'rgba(61,101,123,0.1)' }
  if (a.accion === 'avance') return { Icon: TrendingUp, color: 'var(--nd-amber-ink)', bg: 'rgba(255,110,66,0.12)' }
  switch (a.tipo) {
    case 'impresion': return { Icon: Printer, color: '#60a2ca', bg: 'rgba(96,162,202,0.1)' }
    case 'avance':    return { Icon: Box, color: '#3d657b', bg: 'rgba(61,101,123,0.1)' }
    case 'revision':  return { Icon: FileText, color: 'var(--nd-ok)', bg: 'rgba(74,92,63,0.1)' }
    default:          return { Icon: Plus, color: 'var(--nd-ok)', bg: 'rgba(74,92,63,0.1)' }
  }
}

function normArea(a) {
  if (/model/i.test(a)) return 'Modelado'
  if (/document/i.test(a)) return 'Documentacion'
  if (/c[oó]mput/i.test(a)) return 'Computos'
  return a
}
function codDisc(codigo) { return (codigo || '').replace(/^\d+-/, '') }

export function ProdComando() {
  const { proyectos, registros, disciplinas } = useStore()
  const { avance, planos, plan, impresiones, revisiones, actividad, tareas, computosRubro, prodListo, initProd } = useProdStore()
  const navigate = useNavigate()
  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)

  useEffect(() => { initProd() }, [])

  const proyecto = proyectos.find(p => p.id === proyectoId)
  const filasAvance = useMemo(() => avance.filter(a => a.proyectoId === proyectoId), [avance, proyectoId])
  const compObra = useMemo(() => calcularComputos(computosRubro.filter(r => r.proyectoId === proyectoId)), [computosRubro, proyectoId])
  const planosP = useMemo(() => planos.filter(p => p.proyectoId === proyectoId), [planos, proyectoId])
  const planP = useMemo(() => plan.filter(p => p.proyectoId === proyectoId), [plan, proyectoId])
  const impP = useMemo(() => impresiones.filter(i => i.proyectoId === proyectoId), [impresiones, proyectoId])

  // ── Documentación por rubro (desde planos) ──
  const docPorSistema = useMemo(() => {
    const out = {}
    RUBROS.forEach(r => {
      const del = planosP.filter(p => p.rubro === r.cod)
      if (del.length) out[r.id] = Math.round(del.reduce((a,p)=>a+(p.avance||0),0)/del.length)
    })
    return out
  }, [planosP])

  // ── KPI 1: Avance general ──
  const avanceGeneral = useMemo(() => {
    const prom = arr => arr.length ? Math.round(arr.reduce((a,b)=>a+b,0)/arr.length) : 0
    const mod = prom(filasAvance.map(f=>f.modelado||0))
    const doc = prom(Object.values(docPorSistema))
    const com = compObra.pct   // pestaña Cómputos (null = sin rubros)
    const partes = [mod,doc,com].filter(x=>x>0)
    return { mod, doc, com, total: partes.length ? Math.round(partes.reduce((a,b)=>a+b,0)/partes.length) : 0 }
  }, [filasAvance, docPorSistema, compObra])

  // ── KPI 2: HH/m² real vs planificado ──
  const hhm2 = useMemo(() => {
    const m = calcularHHm2(registros, proyectos, disciplinas)
    return m[proyectoId]?.hhm2Bruto || 0
  }, [registros, proyectos, disciplinas, proyectoId])
  // HH/m² planificado: horas planificadas totales / m² bruto
  const planTotal = useMemo(() => planP.reduce((s,p)=>s+(p.horas||0),0), [planP])
  const hhm2Plan = useMemo(() => proyecto?.m2Bruto > 0 ? +(planTotal / proyecto.m2Bruto).toFixed(3) : 0, [planTotal, proyecto])

  // ── KPI 3: Horas consumidas ──
  const horasReales = useMemo(() => registros.filter(r=>r.proyectoId===proyectoId).reduce((a,r)=>a+(r.horas||0),0), [registros, proyectoId])

  // ── Consumo real por área+disciplina ──
  const realPorClave = useMemo(() => {
    const out = {}
    const discMap = {}
    disciplinas.forEach(d => { discMap[d.id] = codDisc(d.codigo) })
    registros.filter(r => r.proyectoId === proyectoId).forEach(r => {
      const clave = `${normArea(r.area||'')}_${discMap[r.disciplinaId]||'?'}`
      out[clave] = (out[clave]||0) + (r.horas||0)
    })
    return out
  }, [registros, disciplinas, proyectoId])

  // ── ALERTAS ──
  const alertas = useMemo(() => {
    const out = []

    // 1) Disciplinas que se pasaron de horas vs avance
    planP.forEach(pl => {
      const real = realPorClave[`${pl.area}_${pl.disciplina}`] || 0
      const plani = pl.horas || 0
      if (plani <= 0) return
      const consumo = real / plani
      // avance de esa disciplina (modelado de la grilla o doc de planos; cómputos va por rubro CPO, no por disciplina)
      let avanceDisc = null
      if (pl.area === 'Documentacion') {
        const r = RUBROS.find(x => x.id === pl.disciplina)
        avanceDisc = r ? docPorSistema[r.id] : null
      } else if (pl.area === 'Modelado') {
        const fs = filasAvance.filter(f => f.sistema === pl.disciplina)
        if (fs.length) avanceDisc = Math.round(fs.reduce((a,f)=>a+(f.modelado||0),0)/fs.length)
      }
      // Alerta si consumió >70% de horas pero el avance está 20+ puntos por debajo
      if (consumo > 0.7 && avanceDisc != null && (consumo*100 - avanceDisc) > 20) {
        out.push({
          tipo: 'horas',
          severidad: consumo >= 1 ? 'alta' : 'media',
          texto: `${pl.area} · ${pl.disciplina}: consumió ${Math.round(consumo*100)}% de las horas pero el avance es ${avanceDisc}%`,
        })
      }
    })

    // 2) Planos a entregar hace tiempo
    const aEntregar = impP.filter(i => /ENTREGAR/i.test(i.estado))
    if (aEntregar.length > 0) {
      out.push({
        tipo: 'impresion',
        severidad: aEntregar.length > 10 ? 'alta' : 'media',
        texto: `${aEntregar.length} ${aEntregar.length===1?'plano impreso pendiente':'planos impresos pendientes'} de entregar a obra`,
      })
    }

    // 3) Disciplinas de documentación muy atrasadas (<60% cuando el promedio es alto)
    const docVals = Object.values(docPorSistema)
    if (docVals.length >= 3) {
      const promDoc = docVals.reduce((a,b)=>a+b,0)/docVals.length
      RUBROS.forEach(r => {
        const v = docPorSistema[r.id]
        if (v != null && v < 60 && promDoc - v > 25) {
          out.push({
            tipo: 'atraso',
            severidad: 'media',
            texto: `Documentación ${r.id} al ${v}% — bastante por debajo del promedio (${Math.round(promDoc)}%)`,
          })
        }
      })
    }

    // 4) Proyección de horas: si hay plan y avance general bajo pero consumo alto
    if (planTotal > 0 && avanceGeneral.total > 0) {
      const consumoGlobal = horasReales / planTotal
      if (consumoGlobal > 0.5 && (consumoGlobal*100 - avanceGeneral.total) > 15) {
        const proyeccion = Math.round(horasReales / (avanceGeneral.total/100))
        out.push({
          tipo: 'proyeccion',
          severidad: proyeccion > planTotal * 1.1 ? 'alta' : 'media',
          texto: `Al ritmo actual, el proyecto proyecta ~${proyeccion.toLocaleString('es-AR')}h vs ${planTotal.toLocaleString('es-AR')}h planificadas`,
        })
      }
    }

    return out.sort((a,b) => (a.severidad==='alta'?0:1) - (b.severidad==='alta'?0:1))
  }, [planP, realPorClave, docPorSistema, filasAvance, impP, planTotal, avanceGeneral, horasReales])

  // ── Datos para gráfico de avance por área ──
  const chartAvance = [
    { area: 'Modelado', valor: avanceGeneral.mod, color: '#3d657b' },
    { area: 'Documentación', valor: avanceGeneral.doc, color: '#60a2ca' },
    { area: 'Cómputos', valor: avanceGeneral.com, color: '#a8918a' },
  ]

  // Contadores de planos
  const planosVigentes = planosP.filter(p => p.estado === 'VIGENTE').length
  const planosImpresos = impP.filter(i => /VIGENTE/i.test(i.estado)).length

  // ── Actividad reciente: audit trail (con fallback a revisiones+impresiones) ──
  const actividadReciente = useMemo(() => {
    const fmt = (ts) => {
      if (!ts) return ''
      const d = new Date(ts)
      if (isNaN(d)) return ''
      return d.toLocaleDateString('es-AR', { day:'2-digit', month:'2-digit', year:'2-digit' }) +
             ' ' + d.toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' })
    }
    // Audit trail real del proyecto
    const log = actividad
      .filter(a => !a.proyectoId || a.proyectoId === proyectoId)
      .map(a => ({ tipo: a.entidad, accion: a.accion, ts: a.creadoEl || 0,
        fecha: fmt(a.creadoEl), texto: a.texto, usuario: a.usuario }))
      .sort((a,b) => b.ts - a.ts)
      .slice(0, 8)
    if (log.length) return log

    // Fallback: reconstruir desde revisiones + impresiones (proyectos pre-V6.9)
    const planosById = {}
    planosP.forEach(p => { planosById[p.id] = p })
    const revs = revisiones
      .filter(r => planosById[r.planoId])
      .map(r => ({ tipo:'revision', accion:'emitir', ts: r.creadoEl||0, fecha: fmt(r.creadoEl),
        texto: `Rev ${r.rev} · ${planosById[r.planoId]?.titulo || r.planoId}` }))
    const imps = impP
      .map(i => ({ tipo:'impresion', accion:'crear', ts: i.creadoEl||0, fecha: fmt(i.creadoEl),
        texto: `Impresión ${i.registro||''} · ${i.titulo||i.planoId}` }))
    return [...revs, ...imps].sort((a,b) => b.ts - a.ts).slice(0, 8)
  }, [actividad, revisiones, impP, planosP, proyectoId])

  // ── Próximos vencimientos: tareas no terminadas, ordenadas por fecha ──
  const proximosVenc = useMemo(() => {
    const hoy = new Date(); hoy.setHours(0,0,0,0)
    const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}-${String(hoy.getDate()).padStart(2,'0')}`
    return tareas
      .filter(t => t.proyectoId === proyectoId && t.estado !== 'hecha' && t.fecha)
      .map(t => ({ ...t, vencida: t.fecha < hoyISO, esHoy: t.fecha === hoyISO }))
      .sort((a,b) => a.fecha.localeCompare(b.fecha))
      .slice(0, 6)
  }, [tareas, proyectoId])

  // ── Distribución de planos por rubro ──
  const distribPlanos = useMemo(() => {
    const out = {}
    planosP.forEach(p => {
      const r = RUBROS.find(x => x.cod === p.rubro)
      const k = r ? r.id : (p.rubro || '?')
      out[k] = (out[k] || 0) + 1
    })
    return Object.entries(out).map(([rubro, cantidad]) => ({ rubro, cantidad })).sort((a,b) => b.cantidad - a.cantidad)
  }, [planosP])

  const sinDatos = filasAvance.length === 0 && planosP.length === 0 && compObra.total === 0

  const aEntregar = impP.filter(i => /ENTREGAR/i.test(i.estado)).length
  const aRetirar = impP.filter(i => /RETIRAR/i.test(i.estado)).length
  const consumoPlan = planTotal > 0 ? Math.round(horasReales / planTotal * 100) : null
  const difHHm2 = hhm2Plan > 0 && hhm2 > 0 ? Math.round((hhm2 / hhm2Plan - 1) * 100) : null
  const fmtDia = (f) => `${f.slice(8, 10)}/${f.slice(5, 7)}`
  // Documentación por rubro: cantidad de planos + % de avance del rubro
  const docRubros = distribPlanos.map(x => ({ rubro: x.rubro, cantidad: x.cantidad, pct: docPorSistema[x.rubro] ?? null }))
  const ALTO = 300   // alto fijo de las tres tarjetas de abajo: quedan parejas y con scroll propio
  const lista = { listStyle: 'none', overflowY: 'auto', flex: 1, minHeight: 0, margin: '0 -4px', padding: '0 4px' }
  const tarjeta = { height: ALTO, display: 'flex', flexDirection: 'column' }
  const Dato = ({ icon: Icon, valor, label, sub, tonoSub, onClick, title }) => (
    <button onClick={onClick} title={title} style={{ textAlign: 'left', background: 'none', border: 'none', borderTop: '0.5px solid var(--nd-border)', padding: '10px 0 8px', cursor: onClick ? 'pointer' : 'default', minWidth: 0 }}>
      <div className="nd-kpi-label"><Icon size={12}/>{label}</div>
      <div style={{ fontFamily: 'var(--font-title)', fontSize: 24, fontWeight: 700, lineHeight: 1.15, marginTop: 4, color: 'var(--nd-ink)' }}>{valor}</div>
      <div style={{ fontSize: 11.5, marginTop: 2, color: tonoSub || 'var(--nd-ink-3)' }}>{sub}</div>
    </button>
  )

  return (
    <Layout><PageWrap>
      <Topbar title="Tablero" subtitle={`${proyecto ? `${proyecto.codigo} · ${proyecto.nombre}` : 'Obra'} · estado de la producción`}>
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
      </Topbar>

      {!prodListo ? <Loading/> : sinDatos ? (
        <Card><EmptyState icon={Layers} hint="Cargá planos, el avance general o los rubros de cómputo para ver el tablero.">Esta obra todavía no tiene datos de producción.</EmptyState></Card>
      ) : (<>
        {/* 1 · Avance y horas */}
        <Grid cols={4} style={{ marginBottom: 12 }}>
          <Kpi label="Modelado" value={avanceGeneral.mod} unit="%" color={COLOR_AREA.modelado} sub="Grilla sistema × nivel" onClick={() => navigate('/prod/avance')} title="Abrir Avance general"/>
          <Kpi label="Documentación" value={avanceGeneral.doc} unit="%" color={COLOR_AREA.documentacion} sub={`${planosP.length} planos · promedio por rubro`} onClick={() => navigate('/prod/planos')} title="Abrir Planos"/>
          <Kpi label="Cómputos" value={avanceGeneral.com ?? '—'} unit={avanceGeneral.com != null ? '%' : ''} color={COLOR_AREA.computos}
            sub={compObra.total ? `${compObra.contados} rubros · presupuesto ${compObra.presPct ?? '—'}%` : 'Sin rubros cargados'} onClick={() => navigate('/prod/computos')} title="Abrir Cómputos y presupuesto"/>
          <Kpi label="Horas consumidas" value={Math.round(horasReales).toLocaleString('es-AR')} unit="h" color="var(--nd-black)"
            sub={consumoPlan != null
              ? `${consumoPlan}% del plan (${Math.round(planTotal).toLocaleString('es-AR')} h) · HH/m² ${hhm2 || '—'}`
              : `HH/m² ${hhm2 || '—'} · esta obra no tiene plan de horas`}
            onClick={() => navigate('/prod/plan-vs-real')} title={difHHm2 != null ? `HH/m² real ${hhm2} contra ${hhm2Plan} planificado. Abrir Planif. vs Avance` : 'Abrir Planif. vs Avance'}/>
        </Grid>

        {/* 2 · Documentación por rubro + planos, impresiones y avance por área (misma altura) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,3fr) minmax(0,2fr)', gap: 12, marginBottom: 12, alignItems: 'stretch' }}>
          <Card>
            <CardTitle right={<Btn variant="ghost" size="sm" onClick={() => navigate('/prod/planos')}>Ver planos</Btn>}>Documentación por rubro</CardTitle>
            {docRubros.length === 0 ? <p className="nd-hint">Sin planos cargados.</p> : (
              <div role="list">
                <div style={{ display: 'grid', gridTemplateColumns: '52px minmax(60px,1fr) 44px 76px', gap: 12, padding: '0 0 4px', fontFamily: 'var(--font-title)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--nd-ink-3)' }}>
                  <span>Rubro</span><span>Avance</span><span style={{ textAlign: 'right' }}>%</span><span style={{ textAlign: 'right' }}>Planos</span>
                </div>
                {docRubros.map(x => (
                  <div role="listitem" key={x.rubro} style={{ display: 'grid', gridTemplateColumns: '52px minmax(60px,1fr) 44px 76px', gap: 12, alignItems: 'center', padding: '5px 0', fontSize: 12.5, borderTop: '0.5px solid var(--nd-border)' }}>
                    <span style={{ fontWeight: 600 }}>{x.rubro}</span>
                    <Bar value={x.pct || 0} max={100} color={x.pct >= 100 ? 'var(--nd-ok)' : COLOR_AREA.documentacion} height={7}/>
                    <span style={{ textAlign: 'right', fontWeight: 600 }}>{x.pct != null ? `${x.pct}%` : '—'}</span>
                    <span style={{ textAlign: 'right', color: 'var(--nd-ink-3)' }}>{x.cantidad}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card style={{ display: 'flex', flexDirection: 'column' }}>
            <CardTitle>Planos e impresiones</CardTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 20 }}>
              <Dato icon={FileText} label="Planos" valor={planosP.length} sub={`${planosVigentes} vigentes`} onClick={() => navigate('/prod/planos')} title="Abrir Planos"/>
              <Dato icon={CheckCircle2} label="Copias vigentes en obra" valor={planosImpresos} sub="Impresas y entregadas" onClick={() => navigate('/prod/impresiones')} title="Abrir Impresiones"/>
              <Dato icon={Printer} label="Impresos a entregar" valor={aEntregar} sub={aEntregar ? 'Todavía en la oficina' : 'Nada pendiente'} tonoSub={aEntregar ? 'var(--nd-amber-ink)' : undefined} onClick={() => navigate('/prod/impresiones')} title="Abrir Impresiones"/>
              <Dato icon={AlertTriangle} label="Superados a retirar" valor={aRetirar} sub={aRetirar ? 'Copias viejas que siguen en obra' : 'Nada para retirar'} tonoSub={aRetirar ? 'var(--nd-danger-ink)' : undefined} onClick={() => navigate('/prod/impresiones')} title="Abrir Impresiones"/>
            </div>
            <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '0.5px solid var(--nd-border)' }}>
              <p className="nd-card-title" style={{ marginBottom: 6 }}>Avance por área</p>
              {[...chartAvance, ...(compObra.total ? [{ area: 'Presupuesto', valor: compObra.presPct, color: COLOR_AREA.presupuesto }] : [])].map(a => (
                <div key={a.area} style={{ display: 'grid', gridTemplateColumns: '104px 1fr 44px', gap: 10, alignItems: 'center', padding: '5px 0', fontSize: 12.5 }}>
                  <span style={{ fontWeight: 600 }}>{a.area}</span>
                  <Bar value={a.valor || 0} max={100} color={a.color} height={7}/>
                  <span style={{ textAlign: 'right', fontWeight: 600 }}>{a.valor != null ? `${a.valor}%` : '—'}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* 3 · Para hacer y lo último que pasó: tres tarjetas del mismo alto */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}>
          <Card style={tarjeta}>
            <CardTitle right={<span className="nd-badge" style={tono(alertas.length ? 'warn' : 'ok')}>{alertas.length ? `${alertas.length} para revisar` : 'Sin alertas'}</span>}>Alertas</CardTitle>
            {alertas.length === 0 ? <p className="nd-hint">No hay desvíos de horas, atrasos de documentación ni planos pendientes de entregar.</p> : (
              <ul style={lista}>
                {alertas.map((a, i) => (
                  <li key={i} style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: 10, alignItems: 'baseline', padding: '7px 0', borderTop: i ? '0.5px solid var(--nd-border)' : 'none', fontSize: 12.5, lineHeight: 1.4 }}>
                    <span className="nd-badge" style={{ ...tono(a.severidad === 'alta' ? 'danger' : 'warn'), justifyContent: 'center' }}>{a.severidad === 'alta' ? 'Alta' : 'Media'}</span>
                    <span>{a.texto}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card style={tarjeta}>
            <CardTitle right={<Btn variant="ghost" size="sm" onClick={() => navigate('/prod/tareas')}>Planificación</Btn>}>Próximos vencimientos</CardTitle>
            {proximosVenc.length === 0 ? <p className="nd-hint">No hay tareas pendientes con fecha en esta obra. Se cargan en Planificación.</p> : (
              <ul style={lista}>
                {proximosVenc.map((t, i) => (
                  <li key={t.id} style={{ display: 'grid', gridTemplateColumns: '44px 1fr auto', gap: 8, alignItems: 'baseline', padding: '7px 0', borderTop: i ? '0.5px solid var(--nd-border)' : 'none', fontSize: 12.5 }}>
                    <span className="nd-mono" style={{ color: t.vencida ? 'var(--nd-danger-ink)' : 'var(--nd-ink-2)', fontWeight: t.vencida || t.esHoy ? 600 : 400 }}>{fmtDia(t.fecha)}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={t.titulo}>{t.titulo}</span>
                    {t.vencida ? <span className="nd-badge" style={tono('danger')}>Vencida</span> : t.esHoy ? <span className="nd-badge" style={tono('warn')}>Hoy</span> : <span style={{ fontSize: 11.5, color: 'var(--nd-ink-3)' }}>{t.responsable || ''}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card style={tarjeta}>
            <CardTitle right={<Btn variant="ghost" size="sm" onClick={() => navigate('/prod/actividad')}>Ver todo</Btn>}>Actividad reciente</CardTitle>
            {actividadReciente.length === 0 ? <p className="nd-hint">Sin actividad registrada.</p> : (
              <ul style={lista}>
                {actividadReciente.map((a, i) => {
                  const { Icon } = estiloActividad(a)
                  return (
                    <li key={i} style={{ display: 'grid', gridTemplateColumns: '16px 1fr', gap: 8, padding: '6px 0', borderTop: i ? '0.5px solid var(--nd-border)' : 'none', fontSize: 12.5 }}>
                      <Icon size={13} style={{ marginTop: 3, color: a.accion === 'borrar' ? 'var(--nd-danger-ink)' : 'var(--nd-ink-3)' }}/>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.texto}>{a.texto}</div>
                        <div style={{ fontSize: 11, color: 'var(--nd-ink-3)' }}>{a.usuario ? `${a.usuario} · ` : ''}{a.fecha}</div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </>)}
    </PageWrap></Layout>
  )
}
