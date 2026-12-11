import React, { useState, useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, NumCell, Card, Btn, Select } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { SEED_PLAN_EJEMPLO } from '../../data/catalogoProd'
import { Scale, Download, AlertTriangle, CheckCircle2, Clock } from 'lucide-react'

const AREAS = ['Modelado', 'Documentacion', 'Computos']
// Normalizar nombre de área de los registros (con acento) al del plan (sin acento)
function normArea(a) {
  if (/model/i.test(a)) return 'Modelado'
  if (/document/i.test(a)) return 'Documentacion'
  if (/c[oó]mput/i.test(a)) return 'Computos'
  return a
}
// Extraer código corto de disciplina ("01-ARQ" → "ARQ")
function codDisc(codigo) {
  return (codigo || '').replace(/^\d+-/, '')
}

export function ProdPlanVsReal() {
  const { proyectos, registros, disciplinas, confirmar } = useStore()
  const { plan, initProd, setPlanFila, importarPlan } = useProdStore()
  const { usuarioActual } = useStore()
  const isAdmin = usuarioActual?.rol === 'admin'

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)

  useEffect(() => { initProd() }, [])

  const planP = useMemo(() => plan.filter(p => p.proyectoId === proyectoId), [plan, proyectoId])

  // Horas reales: registros del proyecto agrupados por area + disciplina(cod)
  const realPorClave = useMemo(() => {
    const out = {}
    const discMap = {}
    disciplinas.forEach(d => { discMap[d.id] = codDisc(d.codigo) })
    registros.filter(r => r.proyectoId === proyectoId).forEach(r => {
      const area = normArea(r.area || '')
      const disc = discMap[r.disciplinaId] || '?'
      const clave = `${area}_${disc}`
      out[clave] = (out[clave] || 0) + (r.horas || 0)
    })
    return out
  }, [registros, disciplinas, proyectoId])

  // Filas combinadas: plan + real
  const filas = useMemo(() => {
    return planP.map(pl => {
      const real = realPorClave[`${pl.area}_${pl.disciplina}`] || 0
      const plani = pl.horas || 0
      const ratio = plani > 0 ? real / plani : 0
      return { ...pl, real: +real.toFixed(1), plani, ratio }
    }).sort((a,b) => a.area.localeCompare(b.area) || a.disciplina.localeCompare(b.disciplina))
  }, [planP, realPorClave])

  // Totales por área
  const totalesArea = useMemo(() => {
    const out = {}
    AREAS.forEach(a => {
      const fs = filas.filter(f => f.area === a)
      out[a] = {
        plani: fs.reduce((s,f) => s + f.plani, 0),
        real: +fs.reduce((s,f) => s + f.real, 0).toFixed(1),
      }
    })
    return out
  }, [filas])

  const totalPlani = AREAS.reduce((s,a) => s + totalesArea[a].plani, 0)
  const totalReal = +AREAS.reduce((s,a) => s + totalesArea[a].real, 0).toFixed(1)

  const proyHasPlan = planP.length > 0

  return (
    <Layout><PageWrap>
      <Topbar title="Planificación vs Avance Real" subtitle="Horas planificadas (Project) contra horas reales (timer)">
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        {isAdmin && proyectoId && !proyHasPlan && (
          <Btn variant="secondary" onClick={async () => {
            const ok = await confirmar({ titulo: 'Cargar plan de ejemplo', textoOk: 'Cargar',
              mensaje: 'Se cargan horas planificadas de ejemplo para esta obra, para ver cómo funciona la comparación. Después se editan a mano.' })
            if (!ok) return
            await importarPlan(SEED_PLAN_EJEMPLO, proyectoId)
          }}><Download size={15}/>Cargar plan de ejemplo</Btn>
        )}
      </Topbar>

      {!proyHasPlan ? (
        <Card style={{padding:'48px',textAlign:'center'}}>
          <Scale size={28} color="var(--nd-ink-4)" style={{marginBottom:12}}/>
          <p style={{color:'var(--nd-ink-3)',fontSize:14}}>No hay horas planificadas cargadas para este proyecto.</p>
          {isAdmin && <p style={{color:'var(--nd-ink-4)',fontSize:12,marginTop:6}}>Cargá las horas planificadas por área y disciplina, o usá "Cargar plan de ejemplo" para probar.</p>}
        </Card>
      ) : (
        <>
          {/* Resumen total */}
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:14,marginBottom:18}}>
            <ResumenCard label="Planificado" valor={totalPlani} sufijo="h" color="#3d657b"/>
            <ResumenCard label="Consumido" valor={totalReal} sufijo="h" color="#ff6e42"/>
            <ResumenCard label="Restante" valor={+(totalPlani - totalReal).toFixed(1)} sufijo="h" color="var(--nd-ok)"/>
          </div>

          {/* Por área */}
          {AREAS.map(area => {
            const fs = filas.filter(f => f.area === area)
            if (!fs.length) return null
            const t = totalesArea[area]
            const ratioArea = t.plani > 0 ? t.real / t.plani : 0
            return (
              <Card key={area} style={{marginBottom:14,padding:0,overflow:'hidden'}}>
                <div style={{display:'flex',alignItems:'center',gap:10,padding:'12px 18px',background:'var(--nd-bg)',borderBottom:'0.5px solid var(--nd-border)'}}>
                  <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:14}}>{area}</span>
                  <span style={{marginLeft:'auto',fontSize:12,color:'var(--nd-ink-3)'}}>
                    <strong style={{color:'var(--nd-amber-ink)'}}>{t.real}h</strong> / {t.plani}h planificadas
                  </span>
                </div>
                <div style={{padding:'4px 18px 10px'}}>
                  <table style={{width:'100%',borderCollapse:'collapse',fontSize:12.5}}>
                    <thead>
                      <tr style={{color:'var(--nd-ink-3)',fontSize:10.5,textTransform:'uppercase',letterSpacing:'0.04em'}}>
                        <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600}}>Disciplina</th>
                        <th style={{textAlign:'right',padding:'8px 6px',fontWeight:600}}>Planificado</th>
                        <th style={{textAlign:'right',padding:'8px 6px',fontWeight:600}}>Real</th>
                        <th style={{textAlign:'right',padding:'8px 6px',fontWeight:600}}>Desvío</th>
                        <th style={{textAlign:'left',padding:'8px 16px',fontWeight:600,width:'30%'}}>Consumo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fs.map(f => {
                        const desvio = +(f.real - f.plani).toFixed(1)
                        const pct = Math.round(f.ratio * 100)
                        return (
                          <tr key={f.id} style={{borderTop:'0.5px solid var(--nd-border)'}}>
                            <td style={{padding:'8px 6px',fontWeight:600,color:'var(--nd-ink-2)'}}>{f.disciplina}</td>
                            <td style={{padding:'8px 6px',textAlign:'right',color:'var(--nd-ink-3)'}}>
                              {isAdmin ? (
                                <NumCell value={f.plani} entero={false} label={`Horas planificadas ${f.area} ${f.disciplina}`} style={{width:64,textAlign:'right',padding:'0 6px',fontWeight:500}}
                                  /* solo los campos del plan: antes se guardaban también real/plani/ratio, que son calculados */
                                  onCommit={v => setPlanFila(f.id, { id: f.id, proyectoId: f.proyectoId, area: f.area, disciplina: f.disciplina, horas: v })}/>
                              ) : `${f.plani}h`}
                            </td>
                            <td style={{padding:'8px 6px',textAlign:'right',fontWeight:700,color:'var(--nd-amber-ink)'}}>{f.real}h</td>
                            <td style={{padding:'8px 6px',textAlign:'right',fontWeight:600,color:desvio>0?'var(--nd-danger-ink)':desvio<0?'var(--nd-ok)':'var(--nd-ink-3)'}}>
                              {desvio>0?'+':''}{desvio}h
                            </td>
                            <td style={{padding:'8px 16px'}}>
                              <BarraConsumo pct={pct}/>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          })}

          <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:8,lineHeight:1.5}}>
            El desvío compara horas reales del timer contra las planificadas. Positivo (rojo) = te pasaste; negativo (verde) = vas por debajo de lo planificado. El consumo es independiente del avance real — cruzalo con el Dashboard de Avance para ver si el gasto acompaña al progreso.
          </p>
        </>
      )}
    </PageWrap></Layout>
  )
}

function ResumenCard({ label, valor, sufijo, color }) {
  return (
    <Card style={{padding:'18px 20px'}}>
      <p style={{fontSize:12.5,fontWeight:600,color:'var(--nd-ink-2)',marginBottom:8}}>{label}</p>
      <div style={{display:'flex',alignItems:'flex-end',gap:4}}>
        <span style={{fontFamily:'var(--font-title)',fontSize:30,fontWeight:700,color,lineHeight:1}}>{valor.toLocaleString('es-AR')}</span>
        <span style={{fontSize:14,color:'var(--nd-ink-3)',marginBottom:3}}>{sufijo}</span>
      </div>
    </Card>
  )
}

function BarraConsumo({ pct }) {
  // Verde hasta 100, ámbar 100-120, rojo +120
  const color = pct > 120 ? 'var(--nd-danger-ink)' : pct > 100 ? '#ff6e42' : 'var(--nd-ok)'
  const ancho = Math.min(pct, 100)
  const exceso = pct > 100 ? Math.min(pct - 100, 40) : 0
  return (
    <div style={{display:'flex',alignItems:'center',gap:8}}>
      <div style={{flex:1,height:7,background:'rgba(0,0,0,0.06)',borderRadius:4,overflow:'hidden',position:'relative',display:'flex'}}>
        <div style={{height:'100%',width:`${ancho}%`,background:color,borderRadius:4}}/>
        {exceso > 0 && <div style={{height:'100%',width:`${exceso}%`,background:'#dc2626',opacity:0.5}}/>}
      </div>
      <span style={{fontSize:11,fontWeight:700,color,minWidth:36,textAlign:'right'}}>{pct}%</span>
    </div>
  )
}
