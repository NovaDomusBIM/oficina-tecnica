import React, { useState, useMemo, useEffect, useRef } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, Btn, Input, Select, Modal } from '../../components'
import { useProdStore, calcularComputos, pctEstadoComputo, pctEstadoPresupuesto } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { ESTADOS_COMPUTO, ESTADOS_PRESUPUESTO, ESPECIALIDADES_CPO, SEED_COMPUTOS_EJEMPLO } from '../../data/catalogoProd'
import { Calculator, Plus, Trash2, Download, ChevronDown, ChevronRight, DollarSign, Search } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, LineChart, Line, CartesianGrid } from 'recharts'

// Pantalla "Cómputos y presupuesto": cada rubro del índice CPO tiene dos estados,
// cómputo (escalera ESTADOS_COMPUTO) y presupuesto (status de la hoja PO).
const C_COMP = '#a8918a'   // cómputos (mismo color que en Avance)
const C_PRES = '#3d657b'   // presupuesto
const ZEBRA = 'rgba(28,38,40,0.045)'
const SEL = 'rgba(96,162,202,0.10)'

const COLOR_ESTADO = {
  sin:        { bg: 'rgba(0,0,0,0.05)',        fg: '#999',    bar: '#d8d4cc' },
  modelado:   { bg: 'rgba(220,38,38,0.10)',    fg: '#b4321f', bar: '#d9826e' },
  exportado:  { bg: 'rgba(255,110,66,0.14)',   fg: '#c4501f', bar: '#ff9a74' },
  controlado: { bg: 'rgba(74,92,63,0.14)',     fg: 'var(--nd-ok)', bar: '#6f8a5f' },
  na:         { bg: 'rgba(168,145,138,0.14)',  fg: '#8a746d', bar: '#c9b9b3' },
}
const COLOR_PRES = {
  pend: { bg: 'rgba(0,0,0,0.05)',        fg: 'var(--nd-ink-2)', bar: '#d8d4cc' },
  est:  { bg: 'rgba(255,110,66,0.14)',   fg: '#c4501f', bar: '#ff9a74' },
  comp: { bg: 'rgba(96,162,202,0.16)',   fg: '#2f6f96', bar: '#60a2ca' },
  ok:   { bg: 'rgba(74,92,63,0.14)',     fg: 'var(--nd-ok)', bar: '#6f8a5f' },
  na:   { bg: 'rgba(168,145,138,0.14)',  fg: '#8a746d', bar: '#c9b9b3' },
}

export function ProdComputos() {
  const { usuarioActual, proyectos, confirmar, notificar } = useStore()
  const { computosRubro, snapshots, initProd, actualizarComputoRubro, actualizarComputosMasivo, borrarComputoRubro, sembrarComputosEjemplo } = useProdStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol)

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)
  const [filtroComp, setFiltroComp] = useState('')
  const [filtroPres, setFiltroPres] = useState('')
  const [busca, setBusca] = useState('')
  const [modalNuevo, setModalNuevo] = useState(false)
  const [cerrados, setCerrados] = useState({})
  const [seleccionados, setSeleccionados] = useState(new Set())
  const [masivoComp, setMasivoComp] = useState('')
  const [masivoPres, setMasivoPres] = useState('')
  const anclaRef = useRef(null)

  useEffect(() => { initProd() }, [])
  useEffect(() => { setSeleccionados(new Set()); anclaRef.current = null }, [proyectoId])

  const rubrosP = useMemo(
    () => computosRubro.filter(r => r.proyectoId === proyectoId).sort((a, b) => a.rubro.localeCompare(b.rubro)),
    [computosRubro, proyectoId])
  const calc = useMemo(() => calcularComputos(rubrosP), [rubrosP])

  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return rubrosP.filter(r =>
      (!filtroComp || (r.estado || 'sin') === filtroComp) &&
      (!filtroPres || (r.estadoPres || 'pend') === filtroPres) &&
      (!q || r.rubro.includes(q) || (r.descripcion || '').toLowerCase().includes(q)))
  }, [rubrosP, filtroComp, filtroPres, busca])

  const grupos = useMemo(() => {
    const out = {}
    visibles.forEach(r => { const e = r.rubro.slice(0, 2); (out[e] = out[e] || []).push(r) })
    return out
  }, [visibles])
  // Orden visible (respeta grupos cerrados) para el rango con Shift
  const enOrden = useMemo(() => Object.keys(grupos).sort().flatMap(e => cerrados[e] ? [] : grupos[e].map(r => r.id)), [grupos, cerrados])

  // Evolución desde las fotos del informe (solo las medidas por rubro)
  const historia = useMemo(() => snapshots
    .filter(s => s.proyectoId === proyectoId && s.computosMetodo === 'rubros')
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(s => ({ fecha: s.fecha.slice(8, 10) + '/' + s.fecha.slice(5, 7), computos: s.computos ?? null, presupuesto: s.presupuesto ?? null })),
  [snapshots, proyectoId])

  const faltanSeed = proyectoId && rubrosP.length === 0 ? SEED_COMPUTOS_EJEMPLO.length : 0

  const sembrar = async () => {
    const ok = await confirmar({ titulo: 'Cargar rubros del índice', textoOk: 'Cargar',
      mensaje: `Se cargan ${faltanSeed} rubros de ejemplo: cómputo en "Sin empezar" y presupuesto en "PEND". Después se agregan, editan o quitan a mano.` })
    if (!ok) return
    const n = await sembrarComputosEjemplo(proyectoId)
    notificar(`Se cargaron ${n} rubros. Marcá los estados (podés seleccionar varios y cambiarlos juntos).`, 'Cómputos y presupuesto')
  }

  const clickSeleccion = (id, e) => {
    setSeleccionados(prev => {
      const s = new Set(prev)
      if (e.shiftKey && anclaRef.current) {
        const i0 = enOrden.indexOf(anclaRef.current), i1 = enOrden.indexOf(id)
        if (i0 >= 0 && i1 >= 0) {
          const [a, b] = i0 < i1 ? [i0, i1] : [i1, i0]
          enOrden.slice(a, b + 1).forEach(x => s.add(x))
          return s
        }
      }
      s.has(id) ? s.delete(id) : s.add(id)
      anclaRef.current = id
      return s
    })
  }
  const limpiarSeleccion = () => { setSeleccionados(new Set()); anclaRef.current = null; setMasivoComp(''); setMasivoPres('') }
  const aplicarMasivo = async () => {
    if (!masivoComp && !masivoPres) { notificar('Elegí un estado de cómputo, de presupuesto o los dos.'); return }
    const n = await actualizarComputosMasivo([...seleccionados], { estado: masivoComp, estadoPres: masivoPres })
    notificar(`${n} rubro${n === 1 ? '' : 's'} actualizado${n === 1 ? '' : 's'}.`, 'Cómputos y presupuesto')
    limpiarSeleccion()
  }
  const toggleGrupo = (lista) => {
    const ids = lista.map(r => r.id)
    const todos = ids.every(id => seleccionados.has(id))
    setSeleccionados(prev => { const s = new Set(prev); ids.forEach(id => todos ? s.delete(id) : s.add(id)); return s })
  }

  const datosEsp = calc.porEspecialidad.map(e => ({ esp: e.especialidad, nombre: e.nombre, Cómputo: e.pct, Presupuesto: e.presupuesto }))

  return (
    <Layout><PageWrap>
      <Topbar title="Cómputos y presupuesto" subtitle="Dos estados por rubro del índice CPO · alimenta Avance general y el informe">
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        {isAdmin && faltanSeed > 0 && <Btn variant="secondary" onClick={sembrar}><Download size={15}/>Cargar rubros del índice ({faltanSeed})</Btn>}
        {puedeEditar && <Btn onClick={() => setModalNuevo(true)}><Plus size={15}/>Agregar rubro</Btn>}
      </Topbar>

      {/* ── Resumen: dos tarjetas con su distribución por estado ── */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14,marginBottom:14}}>
        <TarjetaEstado icon={Calculator} titulo="Cómputos" color={C_COMP} pct={calc.pct} contados={calc.contados}
          estados={ESTADOS_COMPUTO} colores={COLOR_ESTADO} conteo={calc.porEstado} total={calc.total}
          filtro={filtroComp} setFiltro={setFiltroComp}
          ayuda="Modelado / en carga: el modelo tiene los elementos con código o el cómputo a mano está en curso · Exportado al CPO: la cantidad está en el CPO · Controlado: cantidad verificada (compras, PO, jefatura)."/>
        <TarjetaEstado icon={DollarSign} titulo="Presupuesto" color={C_PRES} pct={calc.presPct} contados={calc.presContados}
          estados={ESTADOS_PRESUPUESTO} colores={COLOR_PRES} conteo={calc.porEstadoPres} total={calc.total} porDefecto="pend"
          filtro={filtroPres} setFiltro={setFiltroPres}
          ayuda="Mismo status que la hoja PO: PEND sin precio · EST precio estimado (histórico, web, sin proveedor o fecha) · COMP sale de compras · OK cotizado (cómputo × cotización con proveedor y fecha). Mismos estados que la columna Status de la hoja PO."/>
      </div>

      {/* ── Gráficos de avance ── */}
      {rubrosP.length > 0 && (
        <div style={{display:'grid',gridTemplateColumns: historia.length >= 2 ? '1.6fr 1fr' : '1fr',gap:14,marginBottom:18}}>
          <Card style={{padding:'16px 18px'}}>
            <p style={{fontSize:12.5,fontWeight:600,color:'var(--nd-ink-2)',textTransform:'uppercase',letterSpacing:'0.04em',marginBottom:10}}>Avance por especialidad</p>
            <ResponsiveContainer width="100%" height={Math.max(220, datosEsp.length * 34)}>
              <BarChart data={datosEsp} layout="vertical" margin={{top:0,right:24,left:4,bottom:0}} barSize={9} barGap={2}>
                <CartesianGrid horizontal={false} stroke="rgba(0,0,0,0.06)"/>
                <XAxis type="number" domain={[0,100]} tickFormatter={v => `${v}%`} tick={{fontSize:10.5,fill:'#999'}} axisLine={false} tickLine={false}/>
                <YAxis type="category" dataKey="esp" width={34} tick={{fontSize:11,fill:'#777'}} axisLine={false} tickLine={false}/>
                <Tooltip formatter={(v, n) => [v == null ? 'no aplica' : `${v}%`, n]} labelFormatter={(e) => `${e} · ${ESPECIALIDADES_CPO[e] || ''}`} contentStyle={{fontSize:12,borderRadius:4}}/>
                <Legend wrapperStyle={{fontSize:11.5}}/>
                <Bar dataKey="Cómputo" fill={C_COMP} radius={[0,3,3,0]} isAnimationActive={false}/>
                <Bar dataKey="Presupuesto" fill={C_PRES} radius={[0,3,3,0]} isAnimationActive={false}/>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          {historia.length >= 2 && (
            <Card style={{padding:'16px 18px'}}>
              <p style={{fontSize:12.5,fontWeight:600,color:'var(--nd-ink-2)',textTransform:'uppercase',letterSpacing:'0.04em',marginBottom:10}}>Evolución (fotos del informe)</p>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={historia} margin={{top:6,right:16,left:-12,bottom:0}}>
                  <CartesianGrid stroke="rgba(0,0,0,0.06)" vertical={false}/>
                  <XAxis dataKey="fecha" tick={{fontSize:10.5,fill:'#999'}} axisLine={false} tickLine={false}/>
                  <YAxis domain={[0,100]} tickFormatter={v => `${v}%`} tick={{fontSize:10.5,fill:'#999'}} axisLine={false} tickLine={false}/>
                  <Tooltip formatter={(v, n) => [v == null ? '—' : `${v}%`, n]} contentStyle={{fontSize:12,borderRadius:4}}/>
                  <Legend wrapperStyle={{fontSize:11.5}}/>
                  <Line type="monotone" dataKey="computos" name="Cómputo" stroke={C_COMP} strokeWidth={2} dot={{r:3}} connectNulls isAnimationActive={false}/>
                  <Line type="monotone" dataKey="presupuesto" name="Presupuesto" stroke={C_PRES} strokeWidth={2} dot={{r:3}} connectNulls isAnimationActive={false}/>
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}
        </div>
      )}
      {rubrosP.length > 0 && historia.length < 2 && (
        <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:-8,marginBottom:14}}>La evolución en el tiempo aparece desde la segunda foto: cada export del Informe mensual guarda una.</p>
      )}

      {/* ── Filtros de la lista ── */}
      {rubrosP.length > 0 && (
        <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:12,flexWrap:'wrap'}}>
          <div style={{position:'relative'}}>
            <Search size={14} color="var(--nd-ink-3)" style={{position:'absolute',left:9,top:9}}/>
            <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar rubro o descripción"
              style={{height:32,padding:'0 10px 0 28px',border:'0.5px solid var(--nd-border2)',borderRadius:4,fontSize:12.5,width:240,background:'#fff'}}/>
          </div>
          <select value={filtroComp} onChange={e => setFiltroComp(e.target.value)} style={selStyle}>
            <option value="">Cómputo: todos</option>
            {ESTADOS_COMPUTO.map(e => <option key={e.id} value={e.id}>Cómputo: {e.label}</option>)}
          </select>
          <select value={filtroPres} onChange={e => setFiltroPres(e.target.value)} style={selStyle}>
            <option value="">Presupuesto: todos</option>
            {ESTADOS_PRESUPUESTO.map(e => <option key={e.id} value={e.id}>Presupuesto: {e.label}</option>)}
          </select>
          {(filtroComp || filtroPres || busca) && <button onClick={() => { setFiltroComp(''); setFiltroPres(''); setBusca('') }} style={{background:'none',border:'none',color:'#3d657b',fontSize:12,cursor:'pointer'}}>Limpiar filtros</button>}
          <span style={{marginLeft:'auto',fontSize:11.5,color:'var(--nd-ink-3)'}}>{visibles.length} de {rubrosP.length} rubros{puedeEditar ? ' · Shift+clic para elegir un rango' : ''}</span>
        </div>
      )}

      {rubrosP.length === 0 ? (
        <Card style={{padding:'48px',textAlign:'center'}}>
          <Calculator size={28} color="var(--nd-ink-4)" style={{marginBottom:12}}/>
          <p style={{color:'var(--nd-ink-3)',fontSize:14}}>Esta obra no tiene rubros cargados.</p>
          <p style={{color:'var(--nd-ink-4)',fontSize:12,marginTop:6}}>
            {isAdmin ? 'Usá "Cargar rubros del índice" para empezar con una lista de ejemplo, o agregalos uno por uno.' : 'Agregá los rubros del índice CPO que computa la OT.'}
          </p>
        </Card>
      ) : Object.keys(grupos).length === 0 ? (
        <Card style={{padding:'32px',textAlign:'center'}}><p style={{color:'var(--nd-ink-3)',fontSize:13}}>Ningún rubro con esos filtros.</p></Card>
      ) : (
        Object.entries(grupos).sort(([a], [b]) => a.localeCompare(b)).map(([esp, lista]) => {
          const abierto = !cerrados[esp]
          const e = calc.porEspecialidad.find(x => x.especialidad === esp)
          const todosSel = lista.every(r => seleccionados.has(r.id))
          return (
            <Card key={esp} style={{marginBottom:14,padding:0,overflow:'hidden'}}>
              <div style={{display:'flex',alignItems:'center',gap:10,padding:'12px 18px',background:'var(--nd-bg)',borderBottom:abierto?'0.5px solid var(--nd-border)':'none'}}>
                {puedeEditar && <input type="checkbox" checked={todosSel} onChange={() => toggleGrupo(lista)} title="Seleccionar la especialidad" style={{cursor:'pointer'}}/>}
                <div onClick={() => setCerrados(c => ({ ...c, [esp]: !c[esp] }))} style={{display:'flex',alignItems:'center',gap:10,flex:1,cursor:'pointer'}}>
                  {abierto ? <ChevronDown size={16} color="var(--nd-ink-3)"/> : <ChevronRight size={16} color="var(--nd-ink-3)"/>}
                  <span style={{fontFamily:'var(--font-title)',fontWeight:700,fontSize:14}}>{esp}</span>
                  <span style={{fontSize:12,color:'var(--nd-ink-3)'}}>· {ESPECIALIDADES_CPO[esp] || ''} · {lista.length} rubro{lista.length === 1 ? '' : 's'}</span>
                  <span style={{marginLeft:'auto',display:'flex',gap:6}}>
                    <Pill label="CÓM" v={e?.pct} color={C_COMP}/>
                    <Pill label="PRES" v={e?.presupuesto} color={C_PRES}/>
                  </span>
                </div>
              </div>
              {abierto && <div style={{padding:'4px 12px 10px'}}>
                <table style={{width:'100%',borderCollapse:'collapse',fontSize:12.5}}>
                  <thead>
                    <tr style={{color:'var(--nd-ink-3)',fontSize:10.5,textTransform:'uppercase',letterSpacing:'0.04em'}}>
                      {puedeEditar && <th style={{width:30}}></th>}
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600,width:56}}>Rubro</th>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600}}>Descripción</th>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600,width:110}}>Origen</th>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600,width:170}}>Cómputo</th>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600,width:160}}>Presupuesto</th>
                      <th style={{textAlign:'left',padding:'8px 6px',fontWeight:600}}>Nota</th>
                      <th style={{textAlign:'right',padding:'8px 6px',fontWeight:600,width:84}}>Últ. cambio</th>
                      <th style={{width:26}}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((r, idx) => <FilaRubro key={r.id} r={r} par={idx % 2 === 1} sel={seleccionados.has(r.id)}
                      puedeEditar={puedeEditar} isAdmin={isAdmin}
                      onSel={ev => clickSeleccion(r.id, ev)}
                      onEstado={v => actualizarComputoRubro(r.id, { estado: v })}
                      onPres={v => actualizarComputoRubro(r.id, { estadoPres: v })}
                      onNota={nota => actualizarComputoRubro(r.id, { nota })}
                      onBorrar={async () => {
                        const ok = await confirmar({ titulo: 'Quitar rubro', peligro: true, textoOk: 'Quitar',
                          mensaje: `Se quita ${r.rubro} ${r.descripcion || ''} de esta obra. Si no va en la obra, mejor marcalo "No aplica".` })
                        if (ok) borrarComputoRubro(r.id)
                      }}/>)}
                  </tbody>
                </table>
              </div>}
            </Card>
          )
        })
      )}

      {/* ── Barra flotante de selección ── */}
      {puedeEditar && seleccionados.size > 0 && (
        <div style={{position:'fixed',bottom:24,left:'50%',transform:'translateX(-50%)',zIndex:9000,
          background:'var(--nd-black)',color:'#fff',borderRadius:4,padding:'12px 18px',
          display:'flex',alignItems:'center',gap:14,boxShadow:'0 8px 30px rgba(28,38,40,0.35)'}}>
          <span style={{fontSize:13,fontWeight:600,whiteSpace:'nowrap'}}>{seleccionados.size} rubro{seleccionados.size === 1 ? '' : 's'}</span>
          <select value={masivoComp} onChange={e => setMasivoComp(e.target.value)} style={selBarra}>
            <option value="">Cómputo: sin cambio</option>
            {ESTADOS_COMPUTO.map(e => <option key={e.id} value={e.id}>Cómputo: {e.label}</option>)}
          </select>
          <select value={masivoPres} onChange={e => setMasivoPres(e.target.value)} style={selBarra}>
            <option value="">Presupuesto: sin cambio</option>
            {ESTADOS_PRESUPUESTO.map(e => <option key={e.id} value={e.id}>Presupuesto: {e.label}</option>)}
          </select>
          <button onClick={aplicarMasivo}
            style={{background:'var(--nd-amber)',color:'#fff',border:'none',borderRadius:4,padding:'8px 14px',fontSize:12.5,fontWeight:700,cursor:'pointer',fontFamily:'var(--font-title)'}}>
            Aplicar
          </button>
          <button onClick={limpiarSeleccion} style={{background:'transparent',color:'rgba(255,255,255,0.7)',border:'0.5px solid rgba(255,255,255,0.3)',borderRadius:4,padding:'8px 12px',fontSize:12.5,cursor:'pointer'}}>
            Cancelar
          </button>
        </div>
      )}

      {modalNuevo && <ModalNuevoRubro proyectoId={proyectoId} existentes={rubrosP} onClose={() => setModalNuevo(false)}/>}
    </PageWrap></Layout>
  )
}

const selStyle = { height:32, border:'0.5px solid var(--nd-border2)', borderRadius:4, fontSize:12.5, padding:'0 8px', background:'#fff' }
const selBarra = { height:32, border:'none', borderRadius:4, fontSize:12.5, padding:'0 8px', background:'rgba(255,255,255,0.12)', color:'#fff' }

function Pill({ label, v, color }) {
  return <span style={{fontSize:11,fontWeight:700,padding:'2px 8px',borderRadius:4,background:`${color}14`,color}}>{label} {v == null ? '—' : `${v}%`}</span>
}

function TarjetaEstado({ icon:Icon, titulo, color, pct, contados, estados, colores, conteo, total, porDefecto = 'sin', filtro, setFiltro, ayuda }) {
  return (
    <Card style={{padding:'16px 18px'}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
        <Icon size={16} color={color}/>
        <span style={{fontSize:12.5,fontWeight:600,color:'var(--nd-ink-2)'}}>{titulo}</span>
        <span style={{marginLeft:'auto',fontSize:11,color:'var(--nd-ink-3)'}}>{contados} rubros cuentan{total - contados ? ` · ${total - contados} no aplican` : ''}</span>
      </div>
      <div style={{display:'flex',alignItems:'flex-end',gap:4}}>
        <span style={{fontFamily:'var(--font-title)',fontSize:30,fontWeight:700,color,lineHeight:1}}>{pct ?? '—'}</span>
        {pct != null && <span style={{fontSize:14,color:'var(--nd-ink-3)',marginBottom:3}}>%</span>}
      </div>
      {/* barra apilada: cuántos rubros en cada estado */}
      <div style={{display:'flex',height:10,borderRadius:3,overflow:'hidden',marginTop:10,background:'rgba(0,0,0,0.05)'}}>
        {total > 0 && estados.map(e => {
          const n = conteo[e.id] || 0
          return n ? <div key={e.id} title={`${e.label}: ${n}`} style={{width:`${n / total * 100}%`,background:colores[e.id].bar}}/> : null
        })}
      </div>
      <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:10}}>
        {estados.map(e => {
          const c = colores[e.id]
          const n = conteo[e.id] || 0
          const activo = filtro === e.id
          return (
            <button key={e.id} onClick={() => setFiltro(activo ? '' : e.id)} title="Filtrar la lista"
              style={{border: activo ? `1px solid ${c.fg}` : '0.5px solid var(--nd-border)', background:c.bg, color:c.fg, borderRadius:3, padding:'4px 9px', cursor:'pointer', fontSize:11.5, fontWeight:600}}>
              {e.label}{e.pct != null ? ` · ${e.pct}%` : ''} · <b>{n}</b>
            </button>
          )
        })}
      </div>
      <p style={{fontSize:11,color:'var(--nd-ink-3)',marginTop:8,lineHeight:1.45}}>{ayuda}</p>
    </Card>
  )
}

function FilaRubro({ r, par, sel, puedeEditar, isAdmin, onSel, onEstado, onPres, onNota, onBorrar }) {
  const [nota, setNota] = useState(r.nota || '')
  useEffect(() => { setNota(r.nota || '') }, [r.nota])
  const estado = r.estado || 'sin'
  const pres = r.estadoPres || 'pend'
  const c = COLOR_ESTADO[estado] || COLOR_ESTADO.sin
  const cp = COLOR_PRES[pres] || COLOR_PRES.pend
  const fecha = r.actualizadoEl ? new Date(r.actualizadoEl).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : ''
  const selectSt = (col) => ({height:28,border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12,fontWeight:700,color:col.fg,background:col.bg,padding:'0 6px',width:'100%'})
  const chip = (col, txt) => <span style={{padding:'3px 9px',borderRadius:3,fontSize:11,fontWeight:700,background:col.bg,color:col.fg}}>{txt}</span>
  return (
    <tr style={{borderTop:'0.5px solid var(--nd-border)',background: sel ? SEL : (par ? ZEBRA : 'transparent')}}>
      {puedeEditar && <td style={{padding:'7px 4px',textAlign:'center'}}>
        <input type="checkbox" checked={sel} onClick={onSel} onChange={() => {}} style={{cursor:'pointer'}}/>
      </td>}
      <td style={{padding:'7px 6px',fontWeight:700,color:'var(--nd-ink-2)'}}>{r.rubro}</td>
      <td style={{padding:'7px 6px'}}>{r.descripcion}</td>
      <td style={{padding:'7px 6px',fontSize:11.5,color:'var(--nd-ink-3)'}}>{r.origen}</td>
      <td style={{padding:'7px 6px'}}>
        {puedeEditar ? (
          <select value={estado} onChange={e => onEstado(e.target.value)} style={selectSt(c)}>
            {ESTADOS_COMPUTO.map(e => <option key={e.id} value={e.id}>{e.label}{e.pct != null ? ` · ${e.pct}%` : ''}</option>)}
          </select>
        ) : chip(c, `${ESTADOS_COMPUTO.find(e => e.id === estado)?.label}${estado !== 'na' ? ` · ${pctEstadoComputo(estado)}%` : ''}`)}
      </td>
      <td style={{padding:'7px 6px'}}>
        {puedeEditar ? (
          <select value={pres} onChange={e => onPres(e.target.value)} style={selectSt(cp)}>
            {ESTADOS_PRESUPUESTO.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
        ) : chip(cp, `${ESTADOS_PRESUPUESTO.find(e => e.id === pres)?.label}${pres !== 'na' ? ` · ${pctEstadoPresupuesto(pres)}%` : ''}`)}
      </td>
      <td style={{padding:'7px 6px'}}>
        {puedeEditar ? (
          <input value={nota} onChange={e => setNota(e.target.value)} onBlur={() => { if (nota !== (r.nota || '')) onNota(nota) }}
            placeholder="—" style={{width:'100%',height:28,border:'0.5px solid transparent',borderRadius:3,fontSize:12,padding:'0 6px',background:'transparent'}}
            onFocus={e => { e.target.style.border = '0.5px solid var(--nd-border2)' }}/>
        ) : <span style={{fontSize:12,color:'var(--nd-ink-2)'}}>{r.nota}</span>}
      </td>
      <td style={{padding:'7px 6px',textAlign:'right',fontSize:11,color:'var(--nd-ink-3)',whiteSpace:'nowrap'}}>{fecha}{r.actualizadoPor ? ` · ${r.actualizadoPor}` : ''}</td>
      <td style={{padding:'7px 4px',textAlign:'right'}}>
        {isAdmin && <button onClick={onBorrar} title="Quitar" style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-danger-ink)',padding:4}}><Trash2 size={14}/></button>}
      </td>
    </tr>
  )
}

function ModalNuevoRubro({ proyectoId, existentes, onClose }) {
  const { notificar } = useStore()
  const { crearComputoRubro } = useProdStore()
  const [rubro, setRubro] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [origen, setOrigen] = useState('')

  const guardar = async () => {
    const cod = rubro.trim()
    if (!/^\d{4}$/.test(cod)) { notificar('El rubro es un código de 4 dígitos (ej. 5001).'); return }
    if (existentes.some(r => r.rubro === cod)) { notificar(`El rubro ${cod} ya está cargado en esta obra.`); return }
    try {
      await crearComputoRubro({ proyectoId, rubro: cod, descripcion, origen })
      onClose()
    } catch (e) { notificar(e.message) }
  }

  return (
    <Modal title="Agregar rubro" onClose={onClose} width={440}>
      <Input label="Rubro (4 dígitos)" value={rubro} onChange={e => setRubro(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Ej: 5001"/>
      <Input label="Descripción" value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Como en el índice CPO"/>
      <Input label="Origen (opcional)" value={origen} onChange={e => setOrigen(e.target.value.toUpperCase())} placeholder="BIM · MANO · STD …"/>
      <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:-6,marginBottom:14}}>Arranca con cómputo "Sin empezar" y presupuesto "PEND".</p>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>Agregar</Btn>
      </div>
    </Modal>
  )
}
