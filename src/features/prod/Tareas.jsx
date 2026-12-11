import React, { useState, useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, Btn, Input, Select, Modal, Badge } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { RUBROS, NOMBRES_SISTEMA } from '../../data/catalogoProd'
import { CalendarClock, Plus, Trash2, Edit2, Check, List, LayoutGrid, Link2, ChevronLeft, ChevronRight, Copy, User, Inbox, CalendarPlus, ChevronDown, Star } from 'lucide-react'

// Categorías del tablero físico de la oficina (filas del look-ahead)
const CATEGORIAS = ['FACTIBILIDADES', 'ESTRUCTURA', 'ARQUITECTURA', 'INSTALACIONES', 'CÓMPUTOS', 'OBRA', 'ADMINISTRACIÓN', 'OTROS']

const ESTADOS = {
  pendiente: { label: 'Pendiente', bg: 'rgba(0,0,0,0.05)',        fg: '#777',    dot: '#bbb'    },
  en_curso:  { label: 'En curso',  bg: 'rgba(255,110,66,0.12)',   fg: 'var(--nd-amber-ink)', dot: '#ff6e42' },
  hecha:     { label: 'Hecha',     bg: 'rgba(74,92,63,0.14)',     fg: 'var(--nd-ok)', dot: 'var(--nd-ok)' },
}

const DIAS = ['L', 'M', 'M', 'J', 'V']  // Lun a Vie

// Paleta para colorear tareas por responsable en el look-ahead.
const PALETA_RESP = ['#5B9BD5', '#27AE60', '#8E44AD', '#ff6e42', '#C0392B', '#16A085', '#2980B9', '#D35400', '#60a2ca']
// Devuelve un color estable para un responsable. Prioriza el color del PERFIL de usuario
// (el que se ve en su avatar), luego el de la persona de Documenta, y si no un automático.
function colorResponsable(resp, personas = [], usuarios = []) {
  if (!resp) return null
  const key = resp.trim().toUpperCase()
  const norm = (s) => (s || '').replace(/[.\s]/g, '').toUpperCase()  // "A.P" ≈ "AP"
  // 1) Usuario del sistema (color real del perfil)
  const u = usuarios.find(x => norm(x.iniciales) === norm(key) || (x.nombre||'').toUpperCase() === key)
  if (u?.color) return u.color
  // 2) Persona de Documenta
  const p = personas.find(x => norm(x.iniciales) === norm(key) || (x.nombre||'').toUpperCase() === key)
  if (p?.color) return p.color
  // 3) Automático determinístico
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % PALETA_RESP.length
  return PALETA_RESP[h]
}

// ── Helpers de fecha (sin librerías, formato YYYY-MM-DD) ───────────────────
const fmtISO = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const lunesDe = (date) => {
  const d = new Date(date)
  const dia = (d.getDay() + 6) % 7  // 0=lunes
  d.setDate(d.getDate() - dia)
  d.setHours(0,0,0,0)
  return d
}
const sumarDias = (date, n) => { const d = new Date(date); d.setDate(d.getDate()+n); return d }
const nombreSemana = (lunes) => {
  const v = sumarDias(lunes, 4)
  const f = (d) => `${d.getDate()}/${d.getMonth()+1}`
  return `${f(lunes)} – ${f(v)}`
}

export function ProdTareas() {
  const { usuarioActual, proyectos, usuarios } = useStore()
  const { tareas, planos, avance, personas, initProd, crearTarea, actualizarTarea, borrarTarea } = useProdStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  // OT2 (rol 'usuario') puede editar la Planificación.
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol) || isAdmin

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)
  const [vista, setVista] = useState('tablero')   // 'tablero' | 'lista'
  const [modal, setModal] = useState(null)        // null | {} (nueva) | tarea (editar) | {categoria, fecha} (preset)
  const [offsetSemanas, setOffsetSemanas] = useState(0)  // navegación del look-ahead
  const [dragTarea, setDragTarea] = useState(null)       // tarea que se está arrastrando
  const [dragOver, setDragOver] = useState(null)         // celda "categoria|fecha" resaltada
  const [bandejaTexto, setBandejaTexto] = useState('')   // input de la tarea rápida
  const [bandejaCat, setBandejaCat] = useState('')       // categoría opcional al crear
  const [bandejaAbierta, setBandejaAbierta] = useState(true)
  const [bandejaFiltroUser, setBandejaFiltroUser] = useState('')  // filtrar por quién la escribió

  // Alta rápida: escribir + Enter → tarea suelta (sin fecha)
  const agregarRapido = () => {
    const txt = bandejaTexto.trim()
    if (!txt) return
    crearTarea({ proyectoId, titulo: txt, categoria: bandejaCat || '', fecha: '', estado: 'pendiente', responsable: '' })
    setBandejaTexto('')
  }

  // Soltar la tarea arrastrada en una celda (categoría × día)
  const soltarEn = (categoria, fecha) => {
    if (!dragTarea) return
    if (dragTarea.categoria === categoria && dragTarea.fecha === fecha) { setDragTarea(null); return }
    actualizarTarea(dragTarea.id, { categoria, fecha })
    setDragTarea(null)
  }

  useEffect(() => { initProd() }, [])

  const tareasP = useMemo(
    () => tareas.filter(t => t.proyectoId === proyectoId),
    [tareas, proyectoId]
  )

  // Tareas sin fecha del proyecto (la "bandeja de entrada")
  const bandeja = useMemo(
    () => tareasP.filter(t => !t.fecha && t.estado !== 'hecha'),
    [tareasP]
  )
  // Usuarios que cargaron tareas sueltas (para el filtro)
  const autoresBandeja = useMemo(
    () => [...new Set(bandeja.map(t => t.creadoPor).filter(Boolean))].sort(),
    [bandeja]
  )
  const bandejaFiltrada = useMemo(
    () => {
      const arr = bandejaFiltroUser ? bandeja.filter(t => t.creadoPor === bandejaFiltroUser) : bandeja
      return [...arr].sort((a,b) => (b.prioridad?1:0) - (a.prioridad?1:0))
    },
    [bandeja, bandejaFiltroUser]
  )

  // Las 4 semanas visibles (look-ahead), arrancando desde el lunes de esta semana + offset
  const semanas = useMemo(() => {
    const base = lunesDe(new Date())
    return [0,1,2,3].map(i => lunesDe(sumarDias(base, (offsetSemanas + i) * 7)))
  }, [offsetSemanas])

  const tareasPorCeldaSemana = (lunes) => {
    const ini = fmtISO(lunes), fin = fmtISO(sumarDias(lunes, 4))
    const out = {}  // out[categoria][diaISO] = [tareas]
    CATEGORIAS.forEach(c => { out[c] = {} })
    tareasP.forEach(t => {
      if (!t.fecha || t.fecha < ini || t.fecha > fin) return
      const cat = CATEGORIAS.includes(t.categoria) ? t.categoria : 'OTROS'
      out[cat][t.fecha] = out[cat][t.fecha] || []
      out[cat][t.fecha].push(t)
    })
    return out
  }

  const ciclarEstado = (t) => {
    const orden = ['pendiente', 'en_curso', 'hecha']
    const next = orden[(orden.indexOf(t.estado) + 1) % orden.length]
    actualizarTarea(t.id, { estado: next, completadoEl: next === 'hecha' ? Date.now() : null })
  }

  return (
    <Layout><PageWrap>
      <Topbar title="Planificación" subtitle="Look-ahead 4 semanas · tareas de Oficina Técnica">
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        <div style={{display:'flex',gap:4,background:'rgba(0,0,0,0.05)',borderRadius:4,padding:3}}>
          <ToggleVista activo={vista==='tablero'} onClick={()=>setVista('tablero')} icon={LayoutGrid} label="Tablero"/>
          <ToggleVista activo={vista==='lista'} onClick={()=>setVista('lista')} icon={List} label="Lista"/>
          <ToggleVista activo={vista==='persona'} onClick={()=>setVista('persona')} icon={User} label="Por persona"/>
        </div>
        {puedeEditar && <Btn onClick={() => setModal({})}><Plus size={15}/>Nueva tarea</Btn>}
      </Topbar>

      {vista === 'tablero' && (
        <div style={{background:'#fff',border:'0.5px solid var(--nd-border)',borderRadius:4,padding:'12px 14px',marginBottom:14}}>
          {/* Cabecera de la bandeja */}
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:bandejaAbierta?10:0}}>
            <button onClick={()=>setBandejaAbierta(v=>!v)} style={{background:'none',border:'none',cursor:'pointer',color:'#a8918a',display:'flex',alignItems:'center',gap:6,padding:0}}>
              {bandejaAbierta ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
              <Inbox size={15}/>
              <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:13,color:'var(--nd-black)'}}>Sin fecha</span>
            </button>
            <span style={{fontSize:10.5,color:'#a8918a',background:'var(--nd-bg)',padding:'1px 8px',borderRadius:4,fontWeight:600}}>{bandeja.length}</span>
            {bandejaAbierta && autoresBandeja.length > 1 && (
              <select value={bandejaFiltroUser} onChange={e=>setBandejaFiltroUser(e.target.value)}
                style={{marginLeft:'auto',height:28,fontSize:11.5,border:'0.5px solid var(--nd-border2)',borderRadius:3,background:'#fff',color:'var(--nd-ink-2)',padding:'0 8px'}}>
                <option value="">Todos</option>
                {autoresBandeja.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
          </div>

          {bandejaAbierta && (
            <>
              {/* Alta rápida */}
              {puedeEditar && (
                <div style={{display:'flex',gap:8,marginBottom:bandejaFiltrada.length?10:0}}>
                  <input value={bandejaTexto} onChange={e=>setBandejaTexto(e.target.value)}
                    onKeyDown={e=>{if(e.key==='Enter')agregarRapido()}}
                    placeholder="Escribí una tarea y tocá Enter…"
                    style={{flex:1,height:34,fontSize:13,border:'0.5px solid var(--nd-border2)',borderRadius:3,padding:'0 12px',fontFamily:'var(--font-body)'}}/>
                  <select value={bandejaCat} onChange={e=>setBandejaCat(e.target.value)}
                    title="Categoría (opcional)"
                    style={{height:34,fontSize:12,border:'0.5px solid var(--nd-border2)',borderRadius:3,background:'#fff',color:bandejaCat?'var(--nd-ink-2)':'var(--nd-ink-3)',padding:'0 8px',maxWidth:140}}>
                    <option value="">Sin categoría</option>
                    {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              )}

              {/* Chips de tareas sueltas */}
              {bandejaFiltrada.length === 0 ? (
                <p style={{fontSize:12,color:'#c9c5bb',margin:'4px 2px 0'}}>
                  {bandeja.length === 0 ? 'No hay tareas sueltas. Anotá lo que surja acá arriba.' : 'Nadie con ese filtro.'}
                </p>
              ) : (
                <div style={{display:'flex',flexWrap:'wrap',gap:7}}>
                  {bandejaFiltrada.map(t => {
                    const cColor = colorResponsable(t.creadoPor, personas, usuarios) || '#a8918a'
                    return (
                      <div key={t.id} style={{display:'flex',alignItems:'center',gap:7,fontSize:12,padding:'6px 9px',background:'var(--nd-bg)',border:'0.5px solid var(--nd-border)',borderRadius:3,borderLeft:`2.5px solid ${cColor}`}}>
                        {puedeEditar && (
                          <button onClick={()=>ciclarEstado(t)} title="Marcar hecha"
                            style={{width:14,height:14,borderRadius:'50%',border:'1.5px solid #ccc',background:'transparent',cursor:'pointer',flexShrink:0,padding:0}}/>
                        )}
                        <span onClick={()=>setModal(t)} style={{cursor:'pointer',color:'var(--nd-black)'}}>{t.titulo}</span>
                        {t.categoria && <span style={{fontSize:9.5,color:'var(--nd-mid)',background:'rgba(61,101,123,0.1)',padding:'1px 6px',borderRadius:3,fontWeight:600}}>{t.categoria.slice(0,4)}</span>}
                        {t.creadoPor && <span style={{fontSize:9.5,color:'#b3aaa4'}}>· {t.creadoPor.split(' ')[0]}</span>}
                        {puedeEditar && (
                          <button onClick={()=>actualizarTarea(t.id,{prioridad:!t.prioridad})} title={t.prioridad?'Quitar prioridad':'Marcar prioridad'}
                            style={{background:'none',border:'none',cursor:'pointer',padding:0,display:'flex'}}>
                            <Star size={13} color={t.prioridad?'#ff6e42':'#d8d3ca'} fill={t.prioridad?'#ff6e42':'none'}/>
                          </button>
                        )}
                        {puedeEditar && (
                          <button onClick={()=>setModal(t)} title="Poner fecha / editar"
                            style={{background:'none',border:'none',cursor:'pointer',color:'#c9c5bb',padding:0,display:'flex'}}>
                            <CalendarPlus size={14}/>
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {vista === 'tablero' ? (
        <>
          {/* Navegación de semanas */}
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:14}}>
            <Btn variant="secondary" onClick={()=>setOffsetSemanas(o=>o-1)} style={{height:30,padding:'0 10px'}}><ChevronLeft size={15}/></Btn>
            <span style={{fontSize:12.5,color:'var(--nd-ink-3)'}}>
              {offsetSemanas === 0 ? 'Próximas 4 semanas' : `Semana ${offsetSemanas > 0 ? '+' : ''}${offsetSemanas} en adelante`}
            </span>
            <Btn variant="secondary" onClick={()=>setOffsetSemanas(o=>o+1)} style={{height:30,padding:'0 10px'}}><ChevronRight size={15}/></Btn>
            {offsetSemanas !== 0 && <Btn variant="secondary" onClick={()=>setOffsetSemanas(0)} style={{height:30}}>Hoy</Btn>}
            {(() => {
              const resps = [...new Set(tareas.filter(t => t.responsable).map(t => t.responsable.trim()))]
              if (resps.length === 0) return null
              return (
                <div style={{marginLeft:'auto',display:'flex',flexWrap:'wrap',gap:10,alignItems:'center'}}>
                  {resps.map(r => (
                    <span key={r} style={{display:'inline-flex',alignItems:'center',gap:5,fontSize:11,color:'var(--nd-ink-2)'}}>
                      <span style={{width:10,height:10,borderRadius:3,background:colorResponsable(r, personas, usuarios)}}/>{r}
                    </span>
                  ))}
                </div>
              )
            })()}
          </div>

          {semanas.map((lunes, idx) => {
            const grid = tareasPorCeldaSemana(lunes)
            return (
              <Card key={idx} style={{marginBottom:14,padding:0,overflow:'hidden'}}>
                <div style={{padding:'10px 16px',background:'var(--nd-dark)',display:'flex',alignItems:'center',gap:8}}>
                  <CalendarClock size={14} color="#60a2ca"/>
                  <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:12.5,color:'#fff',letterSpacing:'0.05em'}}>SEMANA {nombreSemana(lunes)}</span>
                  {idx===0 && offsetSemanas===0 && <span style={{marginLeft:'auto',fontSize:10,color:'rgba(255,255,255,0.5)',textTransform:'uppercase',letterSpacing:'0.06em'}}>Actual</span>}
                </div>
                <div style={{overflowX:'auto'}}>
                  <table style={{width:'100%',borderCollapse:'collapse',minWidth:640,tableLayout:'fixed'}}>
                    <colgroup>
                      <col style={{width:118}}/>
                      {DIAS.map((_,i) => <col key={i} style={{width:`${(100/DIAS.length)}%`}}/>)}
                    </colgroup>
                    <thead>
                      <tr>
                        <th style={{width:118,padding:'8px 10px',textAlign:'left',fontSize:10,color:'var(--nd-ink-3)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.05em',borderBottom:'0.5px solid var(--nd-border)'}}></th>
                        {DIAS.map((d,i) => {
                          const fecha = sumarDias(lunes, i)
                          const esHoy = fmtISO(fecha) === fmtISO(new Date())
                          return (
                            <th key={i} style={{padding:'6px 4px',textAlign:'center',borderBottom:'0.5px solid var(--nd-border)',borderLeft:'0.5px solid var(--nd-border)'}}>
                              <div style={{display:'inline-flex',flexDirection:'column',alignItems:'center'}}>
                                <span style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:22,height:22,borderRadius:3,fontSize:12,fontWeight:700,fontFamily:'var(--font-title)',background:esHoy?'#a8918a':'transparent',color:esHoy?'#fff':'#555'}}>{d}</span>
                                <span style={{fontSize:9,color:'var(--nd-ink-4)',marginTop:1}}>{fecha.getDate()}/{fecha.getMonth()+1}</span>
                              </div>
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {CATEGORIAS.map(cat => (
                        <tr key={cat}>
                          <td style={{padding:'6px 10px',fontSize:11,fontWeight:700,color:'var(--nd-ink-2)',fontFamily:'var(--font-title)',letterSpacing:'0.02em',borderBottom:'0.5px solid var(--nd-border)',verticalAlign:'top'}}>{cat}</td>
                          {DIAS.map((_, i) => {
                            const fecha = fmtISO(sumarDias(lunes, i))
                            const lista = grid[cat][fecha] || []
                            const esDropTarget = dragOver === `${cat}|${fecha}`
                            return (
                              <td key={i}
                                onClick={() => puedeEditar && lista.length === 0 && setModal({ categoria: cat, fecha })}
                                onDragOver={(ev) => { if (puedeEditar) { ev.preventDefault(); setDragOver(`${cat}|${fecha}`) } }}
                                onDragLeave={() => setDragOver(d => d === `${cat}|${fecha}` ? null : d)}
                                onDrop={(ev) => { ev.preventDefault(); setDragOver(null); soltarEn(cat, fecha) }}
                                style={{padding:4,borderBottom:'0.5px solid var(--nd-border)',borderLeft:'0.5px solid var(--nd-border)',verticalAlign:'top',minHeight:42,cursor:puedeEditar&&lista.length===0?'pointer':'default',background:esDropTarget?'rgba(96,162,202,0.18)':'transparent',transition:'background 0.1s'}}>
                                <div style={{display:'flex',flexDirection:'column',gap:3,minHeight:34}}>
                                  {lista.map(t => {
                                    const e = ESTADOS[t.estado] || ESTADOS.pendiente
                                    const hecha = t.estado === 'hecha'
                                    const cResp = colorResponsable(t.responsable, personas, usuarios)
                                    const barra = cResp || e.dot
                                    const fondo = cResp ? `${cResp}14` : e.bg
                                    return (
                                      <div key={t.id}
                                        draggable={puedeEditar}
                                        onDragStart={() => setDragTarea(t)}
                                        onDragEnd={() => { setDragTarea(null); setDragOver(null) }}
                                        onClick={(ev)=>{ev.stopPropagation(); setModal(t)}}
                                        title={t.titulo}
                                        style={{background:fondo,borderRadius:3,padding:'4px 6px',cursor:puedeEditar?'grab':'pointer',borderLeft:`2.5px solid ${barra}`,display:'flex',alignItems:'flex-start',gap:5,opacity:hecha?0.65:1}}>
                                        {puedeEditar && (
                                          <button onClick={(ev)=>{ev.stopPropagation(); ciclarEstado(t)}}
                                            title={hecha ? 'Marcar pendiente' : 'Marcar hecha'}
                                            style={{flexShrink:0,marginTop:1,width:14,height:14,borderRadius:'50%',border:`1.5px solid ${barra}`,background:hecha?barra:'transparent',cursor:'pointer',display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0}}>
                                            {hecha && <Check size={9} color="#fff"/>}
                                          </button>
                                        )}
                                        <div style={{flex:1,minWidth:0}}>
                                          <div style={{fontSize:10.5,fontWeight:600,color:'var(--nd-black)',lineHeight:1.25,textDecoration:hecha?'line-through':'none',overflowWrap:'anywhere',wordBreak:'break-word',display:'-webkit-box',WebkitLineClamp:3,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{t.titulo}</div>
                                          {t.responsable && <div style={{fontSize:9,color:cResp||'#aaa',marginTop:1,fontWeight:600}}>{t.responsable}</div>}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          })}
          {puedeEditar && <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:4}}>Tip: tocá una celda vacía para agregar una tarea ahí. Tocá una tarjeta para editarla.</p>}
        </>
      ) : vista === 'lista' ? (
        <VistaLista tareas={tareasP} planos={planos} avance={avance} puedeEditar={puedeEditar} isAdmin={isAdmin}
          proyectoId={proyectoId} crearTarea={crearTarea} actualizarTarea={actualizarTarea}
          onEditar={setModal} onCiclar={ciclarEstado} onBorrar={borrarTarea}/>
      ) : (
        <VistaPorPersona tareas={tareasP} personas={personas} usuarios={usuarios}
          puedeEditar={puedeEditar} onEditar={setModal} onCiclar={ciclarEstado}/>
      )}

      {modal && <ModalTarea
        tarea={modal.id ? modal : null}
        preset={modal.id ? null : modal}
        proyectoId={proyectoId}
        planos={planos.filter(p => p.proyectoId === proyectoId)}
        avance={avance.filter(a => a.proyectoId === proyectoId)}
        personas={personas}
        isAdmin={isAdmin}
        crearTarea={crearTarea}
        actualizarTarea={actualizarTarea}
        borrarTarea={borrarTarea}
        onClose={() => setModal(null)}/>}
    </PageWrap></Layout>
  )
}

function ToggleVista({ activo, onClick, icon:Icon, label }) {
  return (
    <button onClick={onClick} style={{display:'inline-flex',alignItems:'center',gap:5,height:28,padding:'0 11px',borderRadius:3,border:'none',cursor:'pointer',fontSize:12.5,fontWeight:600,fontFamily:'var(--font-title)',background:activo?'var(--nd-white)':'transparent',color:activo?'var(--nd-black)':'var(--nd-ink-3)',boxShadow:activo?'0 1px 3px rgba(0,0,0,0.1)':'none'}}>
      <Icon size={14}/>{label}
    </button>
  )
}

// ── VISTA LISTA (estilo To-Do: alta rápida + separadas sin fecha / con fecha) ──
function VistaLista({ tareas, planos, avance, puedeEditar, isAdmin, proyectoId, crearTarea, actualizarTarea, onEditar, onCiclar, onBorrar }) {
  const { confirmar } = useStore()
  const [fEstado, setFEstado] = useState('')
  const [fCategoria, setFCategoria] = useState('')
  const [fResp, setFResp] = useState('')
  const [fCreador, setFCreador] = useState('')
  const [nueva, setNueva] = useState('')
  const [nuevaCat, setNuevaCat] = useState('')

  const agregarRapido = () => {
    const txt = nueva.trim()
    if (!txt) return
    crearTarea({ proyectoId, titulo: txt, categoria: nuevaCat || '', fecha: '', estado: 'pendiente', responsable: '' })
    setNueva('')
  }

  const responsables = useMemo(() =>
    [...new Set(tareas.filter(t => t.responsable).map(t => t.responsable.trim()))].sort()
  , [tareas])

  const creadores = useMemo(() =>
    [...new Set(tareas.map(t => t.creadoPor).filter(Boolean))].sort()
  , [tareas])

  const filtradas = useMemo(() => {
    return tareas
      .filter(t => !fEstado || t.estado === fEstado)
      .filter(t => !fCategoria || t.categoria === fCategoria)
      .filter(t => !fResp || (t.responsable||'').trim() === fResp)
      .filter(t => !fCreador || t.creadoPor === fCreador)
      .sort((a,b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'))
  }, [tareas, fEstado, fCategoria, fResp, fCreador])

  // Ordenar: prioritarias (estrella) primero, después por fecha
  const ordenar = (arr) => [...arr].sort((a,b) => {
    if (!!b.prioridad !== !!a.prioridad) return b.prioridad ? 1 : -1
    return (a.fecha || '9999').localeCompare(b.fecha || '9999')
  })
  // Tres grupos: sin fecha pendientes, con fecha pendientes, y completadas (aparte)
  const sinFecha  = useMemo(() => ordenar(filtradas.filter(t => !t.fecha && t.estado !== 'hecha')), [filtradas])
  const conFecha  = useMemo(() => ordenar(filtradas.filter(t =>  t.fecha && t.estado !== 'hecha')), [filtradas])
  const completadas = useMemo(() => filtradas.filter(t => t.estado === 'hecha')
    .sort((a,b) => (b.completadoEl||0) - (a.completadoEl||0)), [filtradas])
  const [verCompletadas, setVerCompletadas] = useState(false)

  const vinculoTexto = (t) => {
    if (t.vinculoTipo === 'plano') {
      const ids = t.vinculoIds && t.vinculoIds.length ? t.vinculoIds : (t.vinculoId ? [t.vinculoId] : [])
      if (ids.length === 0) return '—'
      if (ids.length === 1) return ids[0]
      return `${ids[0]} +${ids.length - 1}`
    }
    if (t.vinculoTipo === 'avance') {
      const a = avance.find(x => x.id === t.vinculoId)
      return a ? `${a.sistema} · ${a.nivel}` : t.vinculoId
    }
    return null
  }
  const fmtFecha = (iso) => {
    if (!iso) return '—'
    const [y,m,d] = iso.split('-')
    return `${d}/${m}`
  }
  const hoy = `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}-${String(new Date().getDate()).padStart(2,'0')}`

  const Fila = (t, idx = 0) => {
    const e = ESTADOS[t.estado] || ESTADOS.pendiente
    const vt = vinculoTexto(t)
    const vencida = t.fecha && t.fecha < hoy && t.estado !== 'hecha'
    return (
      <tr key={t.id} style={{borderTop:'0.5px solid var(--nd-border)',background:idx % 2 ? 'rgba(28,38,40,0.045)' : 'transparent'}}>
        <td style={{padding:'9px 8px',textAlign:'center',width:44}}>
          <button onClick={()=>puedeEditar && onCiclar(t)} title="Cambiar estado"
            style={{width:20,height:20,borderRadius:'50%',border:`2px solid ${e.dot}`,background:t.estado==='hecha'?e.dot:'transparent',cursor:puedeEditar?'pointer':'default',display:'inline-flex',alignItems:'center',justifyContent:'center'}}>
            {t.estado==='hecha' && <Check size={12} color="#fff"/>}
          </button>
        </td>
        <td style={{padding:'9px 8px',fontWeight:600,color:'var(--nd-black)',textDecoration:t.estado==='hecha'?'line-through':'none'}}>
          <span style={{display:'inline-flex',alignItems:'center',gap:7}}>
            {puedeEditar && (
              <button onClick={()=>actualizarTarea(t.id,{prioridad:!t.prioridad})}
                title={t.prioridad?'Quitar prioridad':'Marcar prioridad'}
                style={{background:'none',border:'none',cursor:'pointer',padding:0,display:'inline-flex',flexShrink:0}}>
                <Star size={14} color={t.prioridad?'#ff6e42':'#d8d3ca'} fill={t.prioridad?'#ff6e42':'none'}/>
              </button>
            )}
            {t.titulo}
          </span>
        </td>
        <td style={{padding:'9px 8px',fontSize:11.5,color:'var(--nd-ink-2)',width:130}}>{t.categoria || '—'}</td>
        <td style={{padding:'9px 8px',width:130}}>{vt ? <span style={{fontSize:11,color:'var(--nd-mid)',display:'inline-flex',alignItems:'center',gap:4}}><Link2 size={11}/>{vt}</span> : <span style={{color:'var(--nd-ink-4)'}}>—</span>}</td>
        <td style={{padding:'9px 8px',fontSize:12,color:'var(--nd-ink-2)',width:110}}>{t.responsable || '—'}</td>
        <td style={{padding:'9px 8px',textAlign:'center',fontSize:12,fontWeight:600,color:vencida?'var(--nd-danger-ink)':'#888',width:70}}>{fmtFecha(t.fecha)}</td>
        <td style={{padding:'9px 8px',textAlign:'right',whiteSpace:'nowrap',width:70}}>
          {puedeEditar && <button onClick={()=>onEditar(t)} title={t.fecha?'Editar':'Poner fecha / editar'} style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-ink-3)',padding:4}}><Edit2 size={14}/></button>}
          {isAdmin && <button onClick={async()=>{const ok=await confirmar({titulo:'Eliminar tarea',peligro:true,textoOk:'Eliminar',mensaje:`Se va a borrar «${t.titulo}». Esta acción no se puede deshacer.`}); if(ok) onBorrar(t.id)}} style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-danger-ink)',padding:4}}><Trash2 size={14}/></button>}
        </td>
      </tr>
    )
  }

  const Seccion = ({ icon:Icon, titulo, lista, color }) => (
    <div style={{marginBottom:16}}>
      <div style={{display:'flex',alignItems:'center',gap:7,margin:'0 2px 8px'}}>
        <Icon size={15} color={color}/>
        <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:13,color:'var(--nd-black)'}}>{titulo}</span>
        <span style={{fontSize:10.5,color:'#a8918a',background:'var(--nd-bg)',padding:'1px 8px',borderRadius:4,fontWeight:600}}>{lista.length}</span>
      </div>
      {lista.length === 0 ? (
        <p style={{fontSize:12,color:'#c9c5bb',margin:'0 2px'}}>—</p>
      ) : (
        <Card style={{padding:0,overflow:'hidden'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13,tableLayout:'fixed'}}>
            <tbody>{lista.map(Fila)}</tbody>
          </table>
        </Card>
      )}
    </div>
  )

  return (
    <>
      {/* Alta rápida tipo To-Do */}
      {puedeEditar && (
        <div style={{display:'flex',gap:8,marginBottom:14}}>
          <input value={nueva} onChange={e=>setNueva(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter')agregarRapido()}}
            placeholder="Escribí una tarea y tocá Enter…"
            style={{flex:1,height:38,fontSize:13.5,border:'0.5px solid var(--nd-border2)',borderRadius:4,padding:'0 14px',fontFamily:'var(--font-body)'}}/>
          <select value={nuevaCat} onChange={e=>setNuevaCat(e.target.value)} title="Categoría (opcional)"
            style={{height:38,fontSize:12,border:'0.5px solid var(--nd-border2)',borderRadius:4,background:'#fff',color:nuevaCat?'var(--nd-ink-2)':'var(--nd-ink-3)',padding:'0 10px',maxWidth:150}}>
            <option value="">Sin categoría</option>
            {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      {/* Filtros */}
      <div style={{display:'flex',gap:10,marginBottom:16,flexWrap:'wrap'}}>
        <Select value={fEstado} onChange={e=>setFEstado(e.target.value)} style={{marginBottom:0,width:160}}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Select value={fCategoria} onChange={e=>setFCategoria(e.target.value)} style={{marginBottom:0,width:180}}>
          <option value="">Todas las categorías</option>
          {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        {responsables.length > 0 && (
          <Select value={fResp} onChange={e=>setFResp(e.target.value)} style={{marginBottom:0,width:160}}>
            <option value="">Todos los responsables</option>
            {responsables.map(r => <option key={r} value={r}>{r}</option>)}
          </Select>
        )}
        {creadores.length > 1 && (
          <Select value={fCreador} onChange={e=>setFCreador(e.target.value)} style={{marginBottom:0,width:160}}>
            <option value="">Escrita por: todos</option>
            {creadores.map(c => <option key={c} value={c}>Escrita por {c.split(' ')[0]}</option>)}
          </Select>
        )}
      </div>

      {filtradas.length === 0 && !puedeEditar ? (
        <Card style={{padding:'48px',textAlign:'center'}}>
          <CalendarClock size={28} color="var(--nd-ink-4)" style={{marginBottom:12}}/>
          <p style={{color:'var(--nd-ink-3)',fontSize:14}}>No hay tareas que coincidan.</p>
        </Card>
      ) : (
        <>
          <Seccion icon={Inbox} titulo="Sin fecha" lista={sinFecha} color="#a8918a"/>
          <Seccion icon={CalendarClock} titulo="Con fecha" lista={conFecha} color="var(--nd-mid)"/>
          {completadas.length > 0 && (
            <div style={{marginTop:4}}>
              <button onClick={()=>setVerCompletadas(v=>!v)}
                style={{display:'inline-flex',alignItems:'center',gap:7,background:'var(--nd-bg)',border:'0.5px solid var(--nd-border)',borderRadius:4,padding:'6px 12px',cursor:'pointer',marginBottom:8}}>
                {verCompletadas ? <ChevronDown size={15} color="var(--nd-ok)"/> : <ChevronRight size={15} color="var(--nd-ok)"/>}
                <Check size={14} color="var(--nd-ok)"/>
                <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:13,color:'var(--nd-black)'}}>Completado</span>
                <span style={{fontSize:10.5,color:'var(--nd-ok)',background:'rgba(74,92,63,0.12)',padding:'1px 8px',borderRadius:4,fontWeight:600}}>{completadas.length}</span>
              </button>
              {verCompletadas && (
                <Card style={{padding:0,overflow:'hidden'}}>
                  <table style={{width:'100%',borderCollapse:'collapse',fontSize:13,tableLayout:'fixed'}}>
                    <tbody>{completadas.map(Fila)}</tbody>
                  </table>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </>
  )
}

// ── MODAL CREAR / EDITAR ───────────────────────────────────────────────────
function ModalTarea({ tarea, preset, proyectoId, planos, avance, personas, isAdmin, crearTarea, actualizarTarea, borrarTarea, onClose }) {
  const { confirmar, notificar } = useStore()
  const editar = !!tarea
  const [titulo, setTitulo] = useState(tarea?.titulo || '')
  const [categoria, setCategoria] = useState(tarea?.categoria || preset?.categoria || 'OTROS')
  const [fecha, setFecha] = useState(tarea?.fecha || preset?.fecha || '')
  const [estado, setEstado] = useState(tarea?.estado || 'pendiente')
  const [responsable, setResponsable] = useState(tarea?.responsable || '')
  const [notas, setNotas] = useState(tarea?.notas || '')
  const [vinculoTipo, setVinculoTipo] = useState(tarea?.vinculoTipo || '')
  const [vinculoId, setVinculoId] = useState(tarea?.vinculoId || '')
  // Multi-plano: array de IDs. Compatibilidad con tareas viejas (vinculoId único).
  const [vinculoIds, setVinculoIds] = useState(
    tarea?.vinculoIds || (tarea?.vinculoTipo === 'plano' && tarea?.vinculoId ? [tarea.vinculoId] : [])
  )
  const togglePlano = (id) => setVinculoIds(arr => arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id])

  const guardar = () => {
    if (!titulo.trim()) { notificar('Poné un título para la tarea.'); return }
    const data = { proyectoId, titulo: titulo.trim(), categoria, fecha, estado, responsable, notas,
      vinculoTipo,
      vinculoIds: vinculoTipo === 'plano' ? vinculoIds : [],
      vinculoId: vinculoTipo === 'avance' ? vinculoId : '' }
    if (editar) actualizarTarea(tarea.id, data)
    else crearTarea(data)
    onClose()
  }

  return (
    <Modal title={editar ? 'Editar tarea' : 'Nueva tarea'} onClose={onClose} width={480}>
      <Input label="Título" value={titulo} onChange={e=>setTitulo(e.target.value)} placeholder="Ej: Documentar PA P02 · reunión de coordinación"/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        <Select label="Categoría" value={categoria} onChange={e=>setCategoria(e.target.value)}>
          <option value="">Sin categoría</option>
          {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Fecha" type="date" value={fecha} onChange={e=>setFecha(e.target.value)}/>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        <Select label="Estado" value={estado} onChange={e=>setEstado(e.target.value)}>
          {Object.entries(ESTADOS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <div style={{marginBottom:14}}>
          <label className="nd-label">Responsable</label>
          <input list="personas-list" value={responsable} onChange={e=>setResponsable(e.target.value)} placeholder="Iniciales / nombre"
            style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:14,background:'var(--nd-white)',color:'var(--nd-black)',boxSizing:'border-box'}}/>
          <datalist id="personas-list">
            {personas.map(p => <option key={p.id} value={p.iniciales || p.nombre}/>)}
          </datalist>
        </div>
      </div>

      {/* Vínculo opcional */}
      <Select label="Vincular a (opcional)" value={vinculoTipo} onChange={e=>{setVinculoTipo(e.target.value); setVinculoId('')}}>
        <option value="">Sin vínculo (tarea suelta)</option>
        <option value="plano">Un plano</option>
        <option value="avance">Sistema · nivel (Avance general)</option>
      </Select>
      {vinculoTipo === 'plano' && (
        <div style={{marginBottom:14}}>
          <label className="nd-label">
            Planos {vinculoIds.length > 0 && <span style={{color:'var(--nd-mid)'}}>({vinculoIds.length} seleccionado{vinculoIds.length===1?'':'s'})</span>}
          </label>
          <div style={{maxHeight:180,overflowY:'auto',border:'0.5px solid var(--nd-border2)',borderRadius:3,padding:'4px 0',background:'var(--nd-white)'}}>
            {planos.length === 0 ? (
              <p style={{fontSize:12,color:'var(--nd-ink-4)',padding:'8px 12px'}}>No hay planos en este proyecto.</p>
            ) : (
              [...planos].sort((a,b)=>a.id.localeCompare(b.id)).map(p => {
                const marcado = vinculoIds.includes(p.id)
                return (
                  <label key={p.id} style={{display:'flex',alignItems:'center',gap:8,padding:'5px 12px',cursor:'pointer',fontSize:12.5,background:marcado?'rgba(61,101,123,0.06)':'transparent'}}>
                    <input type="checkbox" checked={marcado} onChange={()=>togglePlano(p.id)} style={{cursor:'pointer'}}/>
                    <span style={{fontWeight:600,color:'var(--nd-black)'}}>{p.id}</span>
                    {p.titulo && <span style={{color:'var(--nd-ink-3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>· {p.titulo}</span>}
                  </label>
                )
              })
            )}
          </div>
          <p style={{fontSize:11,color:'var(--nd-ink-3)',marginTop:4}}>Marcá todos los planos que corresponden a esta tarea (ej: las plantas y detalles de cada UF).</p>
        </div>
      )}
      {vinculoTipo === 'avance' && (
        <Select label="Sistema · nivel" value={vinculoId} onChange={e=>setVinculoId(e.target.value)}>
          <option value="">— Elegir —</option>
          {avance.sort((a,b)=>(a.sistema+a.nivel).localeCompare(b.sistema+b.nivel)).map(a => <option key={a.id} value={a.id}>{a.sistema}{NOMBRES_SISTEMA[a.sistema] ? ` (${NOMBRES_SISTEMA[a.sistema]})` : ''} · {a.nivel}</option>)}
        </Select>
      )}

      <div style={{marginBottom:18}}>
        <label className="nd-label">Notas</label>
        <textarea value={notas} onChange={e=>setNotas(e.target.value)} rows={2}
          style={{width:'100%',padding:'8px 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,background:'var(--nd-white)',color:'var(--nd-black)',boxSizing:'border-box',resize:'vertical',fontFamily:'var(--font-body)'}}/>
      </div>

      <div style={{display:'flex',gap:10,justifyContent:'space-between',alignItems:'center'}}>
        {editar && isAdmin
          ? <Btn variant="danger" onClick={async()=>{const ok=await confirmar({titulo:'Eliminar tarea',peligro:true,textoOk:'Eliminar',mensaje:`Se va a borrar «${tarea.titulo}». Esta acción no se puede deshacer.`}); if(ok){borrarTarea(tarea.id); onClose()}}}><Trash2 size={14}/>Borrar</Btn>
          : <span/>}
        <div style={{display:'flex',gap:10}}>
          {editar && (
            <Btn variant="secondary" onClick={()=>{
              crearTarea({ proyectoId, titulo: `${titulo.trim()} (copia)`, categoria, fecha, estado: 'pendiente',
                responsable, notas, vinculoTipo,
                vinculoIds: vinculoTipo === 'plano' ? vinculoIds : [],
                vinculoId: vinculoTipo === 'avance' ? vinculoId : '' })
              onClose()
            }}><Copy size={14}/>Duplicar</Btn>
          )}
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn onClick={guardar}>{editar ? 'Guardar' : 'Crear'}</Btn>
        </div>
      </div>
    </Modal>
  )
}

// ── VISTA POR PERSONA ──────────────────────────────────────────────────────
// Agrupa las tareas por responsable, cada grupo ordenado por fecha (próximas
// primero). Las tareas sin responsable van a un grupo "Sin asignar".
function VistaPorPersona({ tareas, personas, usuarios, puedeEditar, onEditar, onCiclar }) {
  const hoy = `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,'0')}-${String(new Date().getDate()).padStart(2,'0')}`
  const fmtFecha = (iso) => { if (!iso) return 'Sin fecha'; const [y,m,d]=iso.split('-'); return `${d}/${m}` }

  const grupos = useMemo(() => {
    const map = {}
    tareas.forEach(t => {
      const key = (t.responsable||'').trim() || 'Sin asignar'
      if (!map[key]) map[key] = []
      map[key].push(t)
    })
    // Ordenar cada grupo: no-hechas por fecha asc primero, hechas al final
    Object.values(map).forEach(arr => arr.sort((a,b) => {
      const ah = a.estado==='hecha', bh = b.estado==='hecha'
      if (ah !== bh) return ah ? 1 : -1
      return (a.fecha||'9999').localeCompare(b.fecha||'9999')
    }))
    // Ordenar grupos por nombre, "Sin asignar" al final
    return Object.entries(map).sort((a,b) => {
      if (a[0]==='Sin asignar') return 1
      if (b[0]==='Sin asignar') return -1
      return a[0].localeCompare(b[0])
    })
  }, [tareas])

  if (grupos.length === 0) {
    return (
      <Card style={{padding:'48px',textAlign:'center'}}>
        <User size={28} color="var(--nd-ink-4)" style={{marginBottom:12}}/>
        <p style={{color:'var(--nd-ink-3)',fontSize:14}}>No hay tareas cargadas.</p>
      </Card>
    )
  }

  return (
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))',gap:16,alignItems:'start'}}>
      {grupos.map(([resp, lista]) => {
        const color = resp === 'Sin asignar' ? '#bbb' : colorResponsable(resp, personas, usuarios)
        const pendientes = lista.filter(t => t.estado !== 'hecha').length
        return (
          <Card key={resp} style={{padding:0,overflow:'hidden'}}>
            <div style={{display:'flex',alignItems:'center',gap:9,padding:'12px 16px',borderBottom:'0.5px solid var(--nd-border)',borderTop:`3px solid ${color}`}}>
              <span style={{width:26,height:26,borderRadius:'50%',background:color,color:'#fff',display:'inline-flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,fontFamily:'var(--font-title)',flexShrink:0}}>
                {resp === 'Sin asignar' ? '?' : resp.replace(/[.\s]/g,'').slice(0,2).toUpperCase()}
              </span>
              <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:13.5,color:'var(--nd-black)',flex:1}}>{resp}</span>
              <span style={{fontSize:11,color:'var(--nd-ink-3)'}}>{pendientes} pend.</span>
            </div>
            <div>
              {lista.map((t,i) => {
                const e = ESTADOS[t.estado] || ESTADOS.pendiente
                const hecha = t.estado === 'hecha'
                const vencida = t.fecha && t.fecha < hoy && !hecha
                return (
                  <div key={t.id} onClick={()=>onEditar(t)}
                    style={{display:'flex',alignItems:'flex-start',gap:9,padding:'9px 16px',borderTop:i?'0.5px solid var(--nd-border)':'none',cursor:'pointer',opacity:hecha?0.6:1}}>
                    {puedeEditar && (
                      <button onClick={(ev)=>{ev.stopPropagation(); onCiclar(t)}}
                        title={hecha?'Marcar pendiente':'Marcar hecha'}
                        style={{flexShrink:0,marginTop:2,width:15,height:15,borderRadius:'50%',border:`1.5px solid ${e.dot}`,background:hecha?e.dot:'transparent',cursor:'pointer',display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0}}>
                        {hecha && <Check size={9} color="#fff"/>}
                      </button>
                    )}
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:12.5,color:'var(--nd-black)',lineHeight:1.3,textDecoration:hecha?'line-through':'none',overflowWrap:'anywhere'}}>{t.titulo}</div>
                      <div style={{fontSize:10.5,color:'var(--nd-ink-3)',marginTop:2,display:'flex',gap:6,alignItems:'center'}}>
                        <span style={{color:'var(--nd-ink-4)'}}>{t.categoria}</span>
                        <span style={{color:'var(--nd-ink-4)'}}>·</span>
                        <span style={{color:vencida?'var(--nd-danger-ink)':'#aaa',fontWeight:vencida?700:400}}>{fmtFecha(t.fecha)}{vencida?' · vencida':''}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
