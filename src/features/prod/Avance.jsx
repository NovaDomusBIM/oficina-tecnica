import React, { useState, useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, NumCell, Card, Btn, Input, Select, Modal } from '../../components'
import { useProdStore, calcularDocPorSistema, calcularComputos } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { NOMBRES_SISTEMA } from '../../data/catalogoProd'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, Plus, Trash2, Box, FileText, Calculator, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react'

function colorPct(p) {
  if (p >= 100) return { bg: 'rgba(74,92,63,0.12)', fg: 'var(--nd-ok)' }
  if (p >= 50)  return { bg: 'rgba(255,110,66,0.12)', fg: 'var(--nd-amber-ink)' }
  if (p > 0)    return { bg: 'rgba(220,38,38,0.10)', fg: 'var(--nd-danger-ink)' }
  return { bg: 'rgba(0,0,0,0.04)', fg: '#bbb' }
}

const SISTEMAS_SUGERIDOS = ['ARQ', 'EST', 'SAN', 'AFC', 'GAS', 'INC', 'ELE', 'CMA', 'VEN', 'MOB', 'BTE', 'FPT']

export function ProdAvance() {
  const { usuarioActual, proyectos, confirmar } = useStore()
  const { avance, planos, computosRubro, initProd, setAvanceFila, borrarAvanceFila } = useProdStore()
  const navigate = useNavigate()
  const isAdmin = usuarioActual?.rol === 'admin'
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección'].includes(usuarioActual?.rol) || isAdmin

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)
  const [modalFila, setModalFila] = useState(false)
  const [expandidos, setExpandidos] = useState({})
  const toggle = (k) => setExpandidos(e => ({ ...e, [k]: !e[k] }))
  const expandirTodo = (sistemas) => setExpandidos(Object.fromEntries(sistemas.map(s => [s, true])))
  const colapsarTodo = (sistemas) => setExpandidos(Object.fromEntries(sistemas.map(s => [s, false])))

  useEffect(() => { initProd() }, [])

  const filas = useMemo(
    () => avance.filter(a => a.proyectoId === proyectoId),
    [avance, proyectoId]
  )

  // Documentación por sistema (rubro) — calculado desde los planos
  const docPorSistema = useMemo(
    () => calcularDocPorSistema(planos.filter(p => p.proyectoId === proyectoId)),
    [planos, proyectoId])

  const porSistema = useMemo(() => {
    const out = {}
    filas.forEach(f => {
      out[f.sistema] = out[f.sistema] || []
      out[f.sistema].push(f)
    })
    return out
  }, [filas])

  // Cómputos: desde la pestaña Cómputos (rubros del índice CPO)
  const comp = useMemo(
    () => calcularComputos(computosRubro.filter(r => r.proyectoId === proyectoId)),
    [computosRubro, proyectoId])

  const resumen = useMemo(() => {
    const prom = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0
    return {
      modelado: prom(filas.map(f => f.modelado || 0)),
      documentacion: prom(Object.values(docPorSistema)),
    }
  }, [filas, docPorSistema])

  const setCelda = (fila, campo, valor) => {
    const v = Math.max(0, Math.min(100, parseInt(valor) || 0))
    setAvanceFila(fila.id, { ...fila, [campo]: v })
  }

  return (
    <Layout><PageWrap>
      <Topbar title="Avance general" subtitle="Modelado (se carga acá) · Documentación desde Planos · Cómputos desde Cómputos y presupuesto">
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        {filas.length > 0 && (() => {
          const sistemas = Object.keys(porSistema)
          const todoAbierto = sistemas.every(s => expandidos[s] !== false)
          return (
            <Btn variant="secondary" onClick={() => todoAbierto ? colapsarTodo(sistemas) : expandirTodo(sistemas)}>
              {todoAbierto ? <ChevronsDownUp size={15}/> : <ChevronsUpDown size={15}/>}
              {todoAbierto ? 'Colapsar todo' : 'Expandir todo'}
            </Btn>
          )
        })()}
        {puedeEditar && <Btn onClick={() => setModalFila(true)}><Plus size={15}/>Agregar fila</Btn>}
      </Topbar>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:14,marginBottom:18}}>
        <TarjetaResumen icon={Box} label="Modelado" valor={resumen.modelado} color="#3d657b"/>
        <TarjetaResumen icon={FileText} label="Documentación" valor={resumen.documentacion} color="#60a2ca" auto/>
        <TarjetaResumen icon={Calculator} label="Cómputos" valor={comp.pct} color="#a8918a" auto
          pie={comp.total ? `${comp.contados} rubros del índice CPO · presupuesto ${comp.presPct ?? '—'}%` : 'Sin rubros cargados · ir a Cómputos y presupuesto'}
          onClick={() => navigate('/prod/computos')}/>
      </div>

      {filas.length === 0 ? (
        <Card style={{padding:'48px',textAlign:'center'}}>
          <TrendingUp size={28} color="var(--nd-ink-4)" style={{marginBottom:12}}/>
          <p style={{color:'var(--nd-ink-3)',fontSize:14}}>No hay filas de avance todavía.</p>
          {puedeEditar && <p style={{color:'var(--nd-ink-4)',fontSize:12,marginTop:6}}>Agregá un sistema y nivel para empezar a trackear.</p>}
        </Card>
      ) : (
        Object.entries(porSistema).sort().map(([sistema, lista]) => {
          const docSist = docPorSistema[sistema] ?? null
          const promMod = Math.round(lista.reduce((a,f)=>a+(f.modelado||0),0)/lista.length)
          const abierto = expandidos[sistema] !== false  // abierto por defecto
          const nombre = NOMBRES_SISTEMA[sistema]
          return (
            <Card key={sistema} style={{marginBottom:14,padding:0,overflow:'hidden'}}>
              <div onClick={()=>toggle(sistema)} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 18px',background:'var(--nd-bg)',borderBottom:abierto?'0.5px solid var(--nd-border)':'none',cursor:'pointer'}}>
                {abierto ? <ChevronDown size={16} color="var(--nd-ink-3)"/> : <ChevronRight size={16} color="var(--nd-ink-3)"/>}
                <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:14}}>{sistema}</span>
                {nombre && <span style={{fontSize:12,color:'var(--nd-ink-3)'}}>· {nombre}</span>}
                <span style={{marginLeft:'auto',display:'flex',gap:6,fontSize:11,alignItems:'center'}}>
                  <span style={{fontSize:10,color:'var(--nd-ink-4)',marginRight:2}}>{lista.length} niveles</span>
                  <Mini label="MOD" v={promMod}/>
                  <Mini label="DOC" v={docSist} auto/>
                </span>
              </div>
              {abierto && <div style={{padding:'4px 18px 10px'}}>
                <table style={{width:'100%',borderCollapse:'collapse',fontSize:12.5}}>
                  <thead>
                    <tr style={{color:'var(--nd-ink-3)',fontSize:10.5,textTransform:'uppercase',letterSpacing:'0.04em'}}>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600}}>Nivel</th>
                      <th style={{textAlign:'center',padding:'8px 6px',fontWeight:600}}>Modelado</th>
                      <th style={{textAlign:'center',padding:'8px 6px',fontWeight:600}}>Documentación</th>
                      <th style={{padding:'8px 6px'}}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.sort((a,b)=>(a.nivel||'').localeCompare(b.nivel||'')).map((f, idx) => {
                      const cMod = colorPct(f.modelado||0)
                      return (
                        <tr key={f.id} style={{borderTop:'0.5px solid var(--nd-border)',background:idx % 2 ? 'rgba(28,38,40,0.045)' : 'transparent'}}>
                          <td style={{padding:'7px 6px',fontWeight:600,color:'var(--nd-ink-2)'}}>{f.nivel}</td>
                          <td style={{padding:'7px 6px',textAlign:'center'}}>
                            {puedeEditar ? (
                              <NumCell value={f.modelado ?? 0} max={100} label={`Modelado ${f.sistema} ${f.nivel} (%)`} onCommit={v => setCelda(f, 'modelado', v)} style={{color:cMod.fg,background:cMod.bg}}/>
                            ) : <Chip v={f.modelado||0}/>}
                          </td>
                          <td style={{padding:'7px 6px',textAlign:'center'}}>
                            <span title="Calculado desde el avance de los planos" style={{display:'inline-block',width:54,height:28,lineHeight:'28px',borderRadius:3,fontSize:12,fontWeight:700,background:'rgba(96,162,202,0.08)',color:'#60a2ca',border:'0.5px dashed rgba(96,162,202,0.3)'}}>
                              {docPorSistema[sistema] != null ? `${docPorSistema[sistema]}%` : '—'}
                            </span>
                          </td>
                          <td style={{padding:'7px 6px',textAlign:'right'}}>
                            {isAdmin && <button onClick={async()=>{const ok=await confirmar({titulo:'Eliminar fila',peligro:true,textoOk:'Eliminar',mensaje:`Se va a borrar ${f.sistema} · ${f.nivel} de la grilla de avance.`}); if(ok) borrarAvanceFila(f.id)}} style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-danger-ink)',padding:4}}><Trash2 size={14}/></button>}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>}
            </Card>
          )
        })
      )}

      <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:8,display:'flex',alignItems:'center',gap:6}}>
        <span style={{display:'inline-block',width:12,height:12,borderRadius:3,background:'rgba(96,162,202,0.08)',border:'0.5px dashed rgba(96,162,202,0.3)'}}/>
        Documentación se calcula desde el avance de los planos de cada rubro. Cómputos se carga por rubro en Cómputos y presupuesto.
      </p>

      {modalFila && <ModalNuevaFila proyectoId={proyectoId} existentes={filas} setAvanceFila={setAvanceFila}
        onClose={() => setModalFila(false)}/>}
    </PageWrap></Layout>
  )
}

function TarjetaResumen({ icon:Icon, label, valor, color, auto, pie, onClick }) {
  return (
    <div onClick={onClick} style={{cursor:onClick?'pointer':'default'}}><Card style={{padding:'18px 20px',height:'100%'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
        <Icon size={16} color={color}/>
        <span style={{fontSize:12.5,fontWeight:600,color:'var(--nd-ink-2)'}}>{label}</span>
        {auto && <span style={{fontSize:9,color:'var(--nd-ink-4)',marginLeft:'auto',textTransform:'uppercase',letterSpacing:'0.05em'}}>auto</span>}
      </div>
      <div style={{display:'flex',alignItems:'flex-end',gap:4}}>
        <span style={{fontFamily:'var(--font-title)',fontSize:30,fontWeight:700,color,lineHeight:1}}>{valor ?? '—'}</span>
        {valor != null && <span style={{fontSize:14,color:'var(--nd-ink-3)',marginBottom:3}}>%</span>}
      </div>
      <div style={{height:5,background:'rgba(0,0,0,0.05)',borderRadius:3,marginTop:10,overflow:'hidden'}}>
        <div style={{height:'100%',width:`${valor || 0}%`,background:color,borderRadius:3,transition:'width 0.3s'}}/>
      </div>
      {pie && <p style={{fontSize:11,color:'var(--nd-ink-3)',marginTop:8}}>{pie}</p>}
    </Card></div>
  )
}

function Mini({ label, v, auto }) {
  if (v == null) return <span style={{color:'var(--nd-ink-4)'}}>{label} —</span>
  const c = colorPct(v)
  return <span style={{padding:'2px 7px',borderRadius:4,fontWeight:700,background:auto?'rgba(96,162,202,0.08)':c.bg,color:auto?'#60a2ca':c.fg}}>{label} {v}%</span>
}

function Chip({ v }) {
  const c = colorPct(v)
  return <span style={{padding:'2px 9px',borderRadius:3,fontSize:11,fontWeight:700,background:c.bg,color:c.fg}}>{v}%</span>
}

function ModalNuevaFila({ proyectoId, existentes, setAvanceFila, onClose }) {
  const { notificar } = useStore()
  const [sistema, setSistema] = useState('')
  const [sistemaCustom, setSistemaCustom] = useState('')
  const [niveles, setNiveles] = useState('')

  const guardar = () => {
    const sist = (sistema === '__custom__' ? sistemaCustom : sistema).trim().toUpperCase()
    if (!sist) { notificar('Elegí o escribí un sistema.'); return }
    const lista = niveles.split(',').map(n => n.trim().toUpperCase()).filter(Boolean)
    if (!lista.length) { notificar('Ingresá al menos un nivel.'); return }
    lista.forEach(nivel => {
      const id = `${proyectoId}_${sist}_${nivel}`
      if (existentes.find(e => e.id === id)) return
      setAvanceFila(id, { id, proyectoId, sistema: sist, nivel, modelado: 0 })
    })
    onClose()
  }

  return (
    <Modal title="Agregar filas de avance" onClose={onClose} width={440}>
      <Select label="Sistema" value={sistema} onChange={e=>setSistema(e.target.value)}>
        <option value="">— Elegir —</option>
        {SISTEMAS_SUGERIDOS.map(s => <option key={s} value={s}>{s}{NOMBRES_SISTEMA[s] ? ` · ${NOMBRES_SISTEMA[s]}` : ''}</option>)}
        <option value="__custom__">Otro (escribir)</option>
      </Select>
      {sistema === '__custom__' && (
        <Input label="Sistema personalizado" value={sistemaCustom} onChange={e=>setSistemaCustom(e.target.value.toUpperCase())} placeholder="Ej: BTE"/>
      )}
      <Input label="Niveles (separados por coma)" value={niveles} onChange={e=>setNiveles(e.target.value)} placeholder="Ej: FUND, S01, P00, P01, P02"/>
      <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:-6,marginBottom:14}}>Podés cargar varios niveles de una. Modelado arranca en 0%.</p>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>Agregar</Btn>
      </div>
    </Modal>
  )
}
