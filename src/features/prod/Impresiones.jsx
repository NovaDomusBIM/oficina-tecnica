import React, { useState, useMemo, useEffect, useRef } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, Btn, Input, Select, Modal, ModalActions, Chip, SearchInput, SortTh, Sigla, IconBtn, FloatingBar, EmptyState, Loading, tono } from '../../components'
import { fmtFecha, aFechaISO, fechaLocal } from '../../utils'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { ESTADO_IMPRESION } from '../../data/catalogoProd'
import { Printer, Plus, Trash2, Edit2, Download, Search, ArrowUpDown, ArrowUp, ArrowDown, Layers, Check } from 'lucide-react'

// Tono por estado de impresión (siempre con el texto del estado)
function tonoEstado(estado) {
  if (/VIGENTE/i.test(estado)) return 'ok'
  if (/ENTREGAR/i.test(estado)) return 'warn'
  if (/RETIRAR/i.test(estado)) return 'danger'
  return 'neutral'
}
const PUNTO = { ok: 'var(--nd-ok)', warn: 'var(--nd-amber)', danger: 'var(--nd-danger)', neutral: 'var(--nd-ink-4)' }

export function ProdImpresiones() {
  const { usuarioActual, proyectos, confirmar, notificar } = useStore()
  const { impresiones, planos, revisiones, personas, prodListo, initProd, crearImpresion, crearImpresionesMultiples, actualizarImpresion, borrarImpresion, importarImpresiones } = useProdStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  // OT2 (rol 'usuario') puede editar Impresiones.
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol) || isAdmin

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)
  const [modal, setModal] = useState(null)   // null | {} (nueva) | impresión (editar)
  const [modalMulti, setModalMulti] = useState(false)  // registro de varios planos a la vez
  const [multiPend, setMultiPend] = useState(false)   // true = abrir el registro múltiple ya filtrado por pendientes
  const [filtro, setFiltro] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState({ col: 'creadoEl', dir: 'desc' })

  useEffect(() => { initProd() }, [])
  const codObra = proyectos.find(p => p.id === proyectoId)?.codigo || '10'

  const planosProyecto = useMemo(
    () => planos.filter(p => p.proyectoId === proyectoId),
    [planos, proyectoId]
  )

  // Pendientes de imprimir: la rev vigente del plano ya tiene fecha de emisión y no hay
  // ninguna impresión registrada de esa misma rev. Map planoId → fecha de emisión.
  const pendientes = useMemo(() => {
    const out = new Map()
    const conImp = new Set(impresiones.filter(i => i.proyectoId === proyectoId).map(i => `${i.planoId}|${i.rev || '00'}`))
    // índice planoId|rev → revisión (si hay repetidas, queda la primera, como antes)
    const revPorClave = new Map()
    for (const x of revisiones) { const k = `${x.planoId}|${x.rev || '00'}`; if (!revPorClave.has(k)) revPorClave.set(k, x) }
    for (const p of planosProyecto) {
      const rev = p.revActual || '00'
      const r = revPorClave.get(`${p.id}|${rev}`)
      if (!r || typeof r.emision !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.emision)) continue
      if (!conImp.has(`${p.id}|${rev}`)) out.set(p.id, r.emision)
    }
    return out
  }, [planosProyecto, revisiones, impresiones, proyectoId])

  const ordenarPor = (col) => {
    setOrden(o => o.col === col ? { col, dir: o.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' })
  }

  const impProyecto = useMemo(() => {
    let lista = impresiones.filter(i => i.proyectoId === proyectoId)
    if (filtro !== 'TODOS') lista = lista.filter(i => i.estado === filtro)
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase()
      lista = lista.filter(i =>
        (i.planoId||'').toLowerCase().includes(q) ||
        (i.titulo||'').toLowerCase().includes(q) ||
        (i.registro||'').toLowerCase().includes(q) ||
        (i.recibio||'').toLowerCase().includes(q) ||
        (i.imprime||'').toLowerCase().includes(q)
      )
    }
    const { col, dir } = orden
    const mult = dir === 'asc' ? 1 : -1
    lista = [...lista].sort((a, b) => {
      let va = a[col], vb = b[col]
      if (col === 'fecha') {
        // Misma lectura que la columna (los timestamps viejos son medianoche UTC)
        const norm = aFechaISO
        return norm(va).localeCompare(norm(vb)) * mult
      }
      if (col === 'creadoEl') { va = va || 0; vb = vb || 0; return (va - vb) * mult }
      va = String(va || '').toLowerCase(); vb = String(vb || '').toLowerCase()
      return va.localeCompare(vb) * mult
    })
    return lista
  }, [impresiones, proyectoId, filtro, busqueda, orden])

  // ── SELECCIÓN MÚLTIPLE (checkbox + shift-click) ────────────────────────────
  const [seleccionados, setSeleccionados] = useState(new Set())
  const [modalMasivo, setModalMasivo] = useState(false)
  const anclaRef = useRef(null)
  const idsEnOrden = useMemo(() => impProyecto.map(i => i.id), [impProyecto])

  const clickSeleccion = (id, e) => {
    setSeleccionados(prev => {
      const next = new Set(prev)
      if (e.shiftKey && anclaRef.current) {
        const i1 = idsEnOrden.indexOf(anclaRef.current)
        const i2 = idsEnOrden.indexOf(id)
        if (i1 !== -1 && i2 !== -1) {
          const [lo, hi] = i1 < i2 ? [i1, i2] : [i2, i1]
          for (let i = lo; i <= hi; i++) next.add(idsEnOrden[i])
        }
      } else {
        if (next.has(id)) next.delete(id); else next.add(id)
        anclaRef.current = id
      }
      return next
    })
  }
  const toggleTodos = () => {
    setSeleccionados(prev => {
      const todos = idsEnOrden.length > 0 && idsEnOrden.every(id => prev.has(id))
      return todos ? new Set() : new Set(idsEnOrden)
    })
  }
  const limpiarSeleccion = () => { setSeleccionados(new Set()); anclaRef.current = null }
  const impSeleccionadas = impProyecto.filter(i => seleccionados.has(i.id))
  // Al cambiar de obra, la selección anterior no aplica
  useEffect(() => { setSeleccionados(new Set()); anclaRef.current = null }, [proyectoId])

  // Contadores por estado
  const contadores = useMemo(() => {
    const lista = impresiones.filter(i => i.proyectoId === proyectoId)
    const out = {}
    ESTADO_IMPRESION.forEach(e => { out[e] = lista.filter(i => i.estado === e).length })
    out.TODOS = lista.length
    return out
  }, [impresiones, proyectoId])

  return (
    <Layout><PageWrap>
      <Topbar title="Impresiones" subtitle="Control de planos impresos y entregados a obra">
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        {puedeEditar && <Btn variant="secondary" onClick={() => { setMultiPend(true); setModalMulti(true) }}><Printer size={15}/>Pendientes de imprimir{pendientes.size ? ` (${pendientes.size})` : ''}</Btn>}
        {puedeEditar && <Btn variant="secondary" onClick={() => { setMultiPend(false); setModalMulti(true) }}><Layers size={15}/>Varios planos</Btn>}
        {puedeEditar && <Btn onClick={() => setModal({})}><Plus size={15}/>Registrar impresión</Btn>}
      </Topbar>

      <div style={{display:'flex',gap:6,marginBottom:12,flexWrap:'wrap',alignItems:'center'}}>
        <Chip active={filtro==='TODOS'} onClick={() => setFiltro('TODOS')} count={contadores.TODOS}>Todos</Chip>
        {ESTADO_IMPRESION.map(e => <Chip key={e} active={filtro===e} onClick={() => setFiltro(e)} count={contadores[e]} color={PUNTO[tonoEstado(e)]}>{e}</Chip>)}
        <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar plano, título, registro, recibió…" style={{marginLeft:'auto'}} width={300}/>
      </div>

      {!prodListo ? <Loading texto="Cargando impresiones"/> : impProyecto.length === 0 ? (
        <Card><EmptyState icon={Printer} hint={busqueda.trim() || filtro!=='TODOS' ? 'Probá con otro filtro o búsqueda.' : puedeEditar ? 'Usá "Pendientes de imprimir" para registrar lo último emitido.' : undefined}>
          No hay impresiones registradas{filtro!=='TODOS' && ' con este estado'}.
        </EmptyState></Card>
      ) : (
        <Card style={{padding:0,overflow:'hidden'}}>
          <table className="nd-table">
            <thead>
              <tr>
                <th className="ctr" style={{width:34}}>
                  <input type="checkbox" checked={idsEnOrden.length>0 && idsEnOrden.every(id=>seleccionados.has(id))}
                    onChange={toggleTodos} style={{cursor:'pointer'}} title="Seleccionar todo" aria-label="Seleccionar todo"/>
                </th>
                <SortTh col="registro" orden={orden} onSort={ordenarPor}>Registro</SortTh>
                <SortTh col="planoId" orden={orden} onSort={ordenarPor}>Plano</SortTh>
                <SortTh col="titulo" orden={orden} onSort={ordenarPor}>Título</SortTh>
                <SortTh col="rev" orden={orden} onSort={ordenarPor} className="ctr">Rev</SortTh>
                <SortTh col="imprime" orden={orden} onSort={ordenarPor} className="ctr">Imprime</SortTh>
                <SortTh col="recibio" orden={orden} onSort={ordenarPor} className="ctr">Recibió</SortTh>
                <SortTh col="fecha" orden={orden} onSort={ordenarPor}>Fecha</SortTh>
                <SortTh col="estado" orden={orden} onSort={ordenarPor}>Estado</SortTh>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {impProyecto.map(imp => {
                const sel = seleccionados.has(imp.id)
                return (
                  <tr key={imp.id} className={sel ? 'sel' : undefined}>
                    <td className="ctr">
                      <input type="checkbox" checked={sel} aria-label={`Seleccionar ${imp.registro || imp.planoId}`} onClick={(e)=>clickSeleccion(imp.id, e)} onChange={()=>{}} style={{cursor:'pointer'}}/>
                    </td>
                    <td className="cod">{imp.registro || '—'}</td>
                    <td className="cod">{imp.planoId}</td>
                    <td>{imp.titulo}</td>
                    <td className="ctr" style={{fontWeight:700}}>{imp.rev}</td>
                    <td className="ctr"><Sigla>{imp.imprime}</Sigla></td>
                    <td className="ctr dim">{imp.recibio || '—'}</td>
                    <td className="dim">{fmtFecha(imp.fecha)}</td>
                    <td><span className="nd-badge" style={tono(tonoEstado(imp.estado))}>{imp.estado}</span></td>
                    <td className="acc" style={{paddingRight:12}}>
                      {puedeEditar && <IconBtn icon={Edit2} title="Editar registro" onClick={() => setModal(imp)}/>}
                      {isAdmin && <IconBtn icon={Trash2} title="Eliminar registro" danger onClick={async () => { const ok = await confirmar({ titulo: 'Eliminar impresión', peligro: true, textoOk: 'Eliminar', mensaje: 'Se va a borrar este registro de impresión. Esta acción no se puede deshacer.' }); if (ok) borrarImpresion(imp.id) }}/>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      {modal && <ModalImpresion imp={modal} proyectoId={proyectoId} codObra={codObra} planos={planosProyecto} personas={personas}
        impresionesExistentes={impresiones.filter(i => i.proyectoId === proyectoId)}
        onClose={() => setModal(null)}
        onGuardar={async (data) => {
          try {
            if (modal.id) await actualizarImpresion(modal.id, data)
            else await crearImpresion(data)
          } catch (e) { notificar(`No se pudo guardar la impresión: ${e.message}`, 'Error'); return }
          setModal(null)
        }}/>}
      {modalMulti && <ModalMultiple proyectoId={proyectoId} codObra={codObra} planos={planosProyecto} personas={personas}
        pendientes={pendientes} inicioPendientes={multiPend}
        impresionesExistentes={impresiones.filter(i => i.proyectoId === proyectoId)}
        onClose={() => setModalMulti(false)}
        onGuardar={async ({ planosIds, comun, registroInicial }) => {
          let n = 0
          try { n = await crearImpresionesMultiples(planosIds, comun, registroInicial) }
          catch (e) { notificar(`Se cortó el registro: ${e.message}. Revisá la lista: lo que ya se guardó quedó cargado.`, 'Error'); return 0 }
          setModalMulti(false)
          if (n) notificar(`Se ${n === 1 ? 'registró 1 impresión' : `registraron ${n} impresiones`}.`, 'Impresiones')
          return n
        }}/>}

      <FloatingBar count={impSeleccionadas.length} singular="impresión seleccionada" plural="impresiones seleccionadas" onCancel={limpiarSeleccion}>
        {puedeEditar && <Btn variant="amber" onClick={()=>setModalMasivo(true)}>Editar en masa</Btn>}
      </FloatingBar>

      {modalMasivo && <ModalMasivoImp impresiones={impSeleccionadas} personas={personas}
        onClose={()=>setModalMasivo(false)}
        onAplicar={async (cambios) => {
          let ok = 0
          const fallas = []
          for (const i of impSeleccionadas) { try { await actualizarImpresion(i.id, cambios); ok++ } catch (e) { fallas.push(`${i.registro || i.id}: ${e.message}`) } }
          setModalMasivo(false)
          limpiarSeleccion()
          notificar(`Se actualizaron ${ok} impresiones.${fallas.length ? `\n\nCon error (${fallas.length}):\n${fallas.slice(0, 10).join('\n')}` : ''}`, fallas.length ? 'Edición en masa' : 'Listo')
        }}/>}
    </PageWrap></Layout>
  )
}

// ── Modal registrar/editar impresión ────────────────────────────────────────
function ModalImpresion({ imp, proyectoId, codObra = '10', planos, personas, impresionesExistentes, onClose, onGuardar }) {
  const { notificar } = useStore()
  const esNuevo = !imp.id
  const [planoId, setPlanoId] = useState(imp.planoId || '')
  const [imprime, setImprime] = useState(imp.imprime || '')
  const [recibio, setRecibio] = useState(imp.recibio || '')
  // Los registros viejos guardaron la fecha como medianoche UTC: se lee en UTC, igual que en la
  // lista. (Antes se leía en hora local y al editar y guardar la fecha se corría un día para atrás.)
  const [fecha, setFecha] = useState(() => aFechaISO(imp.fecha))
  const [estado, setEstado] = useState(imp.estado || ESTADO_IMPRESION[0])
  const [registro, setRegistro] = useState(imp.registro || '')
  const [obs, setObs] = useState(imp.observaciones || '')

  // Auto-generar nº de registro para impresiones nuevas
  useEffect(() => {
    if (esNuevo && !registro) {
      const nums = impresionesExistentes.map(i => parseInt((i.registro||'').split('-').pop())).filter(n => !isNaN(n))
      const sig = (nums.length ? Math.max(...nums) : 0) + 1
      setRegistro(`${codObra}-${String(sig).padStart(4,'0')}`)
    }
  }, [])

  const planoSel = planos.find(p => p.id === planoId)

  const guardar = () => {
    if (!planoId) { notificar('Elegí un plano antes de guardar.'); return }
    const plano = planos.find(p => p.id === planoId)
    // Alta: se toman los datos del plano hoy. Edición: la copia impresa conserva la rev (y los
    // datos) con que se registró; antes, editar un registro viejo le ponía la rev vigente de hoy.
    const base = esNuevo ? {
      titulo: plano?.titulo || '', rubro: plano?.rubro || '', subrubro: plano?.subrubro || '',
      escala: plano?.escala || '', rev: plano?.revActual || '00', formato: plano?.formato || '',
    } : {
      titulo: imp.titulo ?? plano?.titulo ?? '', rubro: imp.rubro ?? plano?.rubro ?? '', subrubro: imp.subrubro ?? plano?.subrubro ?? '',
      escala: imp.escala ?? plano?.escala ?? '', rev: imp.rev ?? plano?.revActual ?? '00', formato: imp.formato ?? plano?.formato ?? '',
    }
    onGuardar({
      proyectoId,
      planoId,
      ...base,
      imprime,
      recibio,
      fecha: fecha || null,
      estado,
      registro,
      observaciones: obs,
    })
  }

  return (
    <Modal title={esNuevo ? 'Registrar impresión' : `Editar registro ${imp.registro || ''}`} onClose={onClose} width={500}>
      <Select label="Plano" value={planoId} onChange={e => setPlanoId(e.target.value)} disabled={!esNuevo}>
        <option value="">— Elegir plano —</option>
        {planos.map(p => <option key={p.id} value={p.id}>{p.id}-{p.revActual} · {p.titulo}</option>)}
      </Select>
      {planoSel && (
        <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'10px 14px',marginBottom:14,fontSize:12,color:'var(--nd-ink-2)'}}>
          {esNuevo
            ? <>Rev <strong>{planoSel.revActual}</strong> · Escala {planoSel.escala} · Formato {planoSel.formato}</>
            : <>Copia impresa de la Rev <strong>{imp.rev ?? '—'}</strong>{(imp.rev ?? '') !== (planoSel.revActual ?? '') && <> · la vigente del plano hoy es la <strong>{planoSel.revActual}</strong></>}</>}
        </div>
      )}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Nº Registro" value={registro} onChange={e=>setRegistro(e.target.value)}/>
        <Input label="Fecha" type="date" value={fecha} onChange={e=>setFecha(e.target.value)}/>
        <Select label="Imprime" value={imprime} onChange={e=>setImprime(e.target.value)}>
          <option value="">— Nadie —</option>
          {personas.map(p => <option key={p.id} value={p.iniciales}>{p.iniciales} · {p.nombre}</option>)}
        </Select>
        <Input label="Recibió (iniciales)" value={recibio} onChange={e=>setRecibio(e.target.value.toUpperCase())}/>
      </div>
      <Select label="Estado" value={estado} onChange={e=>setEstado(e.target.value)}>
        {ESTADO_IMPRESION.map(e => <option key={e}>{e}</option>)}
      </Select>
      <Input label="Observaciones (opcional)" value={obs} onChange={e=>setObs(e.target.value)}/>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>{esNuevo ? 'Registrar' : 'Guardar'}</Btn>
      </div>
    </Modal>
  )
}

// Modal para registrar la impresión de VARIOS planos a la vez con datos comunes
function ModalMultiple({ proyectoId, codObra = '10', planos, personas, impresionesExistentes, pendientes, inicioPendientes, onClose, onGuardar }) {
  const { notificar } = useStore()
  const [sel, setSel] = useState([])           // ids de planos elegidos
  const [busq, setBusq] = useState('')
  const [soloPend, setSoloPend] = useState(!!inicioPendientes)   // solo planos con la rev vigente sin imprimir
  const [desde, setDesde] = useState('')                       // emitidos desde (YYYY-MM-DD)
  const [imprime, setImprime] = useState('')
  const [recibio, setRecibio] = useState('')
  const [fecha, setFecha] = useState(() => fechaLocal())
  const [estado, setEstado] = useState(ESTADO_IMPRESION[0])
  const [obs, setObs] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Próximo número de registro correlativo
  const registroInicial = useMemo(() => {
    const nums = impresionesExistentes.map(i => parseInt((i.registro||'').split('-').pop())).filter(n => !isNaN(n))
    return (nums.length ? Math.max(...nums) : 0) + 1
  }, [impresionesExistentes])

  const planosFiltrados = useMemo(() => {
    const q = busq.trim().toLowerCase()
    return [...planos]
      .filter(p => !q || p.id.toLowerCase().includes(q) || (p.titulo||'').toLowerCase().includes(q))
      .filter(p => !soloPend || (pendientes?.has(p.id) && (!desde || pendientes.get(p.id) >= desde)))
      .sort((a,b) => a.id.localeCompare(b.id))
  }, [planos, busq, soloPend, desde, pendientes])

  const toggle = (id) => setSel(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const toggleTodos = () => {
    const ids = planosFiltrados.map(p => p.id)
    const todosSel = ids.every(id => sel.includes(id))
    setSel(s => todosSel ? s.filter(id => !ids.includes(id)) : [...new Set([...s, ...ids])])
  }

  const guardar = async () => {
    if (sel.length === 0) { notificar('Elegí al menos un plano.'); return }
    setGuardando(true)
    await onGuardar({ planosIds: sel, registroInicial,
      comun: { proyectoId, imprime, recibio, fecha: fecha || null, estado, observaciones: obs } })
    setGuardando(false)
  }

  const inp = { height:36, padding:'0 10px', border:'0.5px solid var(--nd-border2)', borderRadius:3, fontSize:13, boxSizing:'border-box', width:'100%', fontFamily:'var(--font-body)' }

  return (
    <Modal title="Registrar impresión de varios planos" onClose={onClose} width={620}>
      {/* Datos comunes */}
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px',marginBottom:4}}>
        <div style={{marginBottom:12}}>
          <label className="nd-label">Fecha</label>
          <input type="date" value={fecha} onChange={e=>setFecha(e.target.value)} style={inp}/>
        </div>
        <div style={{marginBottom:12}}>
          <label className="nd-label">Estado</label>
          <select value={estado} onChange={e=>setEstado(e.target.value)} style={inp}>
            {ESTADO_IMPRESION.map(e => <option key={e}>{e}</option>)}
          </select>
        </div>
        <div style={{marginBottom:12}}>
          <label className="nd-label">Imprime</label>
          <select value={imprime} onChange={e=>setImprime(e.target.value)} style={inp}>
            <option value="">— Nadie —</option>
            {personas.map(p => <option key={p.id} value={p.iniciales}>{p.iniciales} · {p.nombre}</option>)}
          </select>
        </div>
        <div style={{marginBottom:12}}>
          <label className="nd-label">Recibió (iniciales)</label>
          <input value={recibio} onChange={e=>setRecibio(e.target.value.toUpperCase())} style={inp}/>
        </div>
      </div>
      <div style={{marginBottom:14}}>
        <label className="nd-label">Observaciones (opcional)</label>
        <input value={obs} onChange={e=>setObs(e.target.value)} style={inp}/>
      </div>

      {/* Selección de planos */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
        <label style={{fontSize:12,color:'var(--nd-ink-2)',fontWeight:600}}>
          Planos {sel.length > 0 && <span style={{color:'var(--nd-mid)'}}>({sel.length} seleccionado{sel.length===1?'':'s'})</span>}
        </label>
        <button onClick={toggleTodos} style={{background:'none',border:'none',color:'var(--nd-mid)',fontSize:12,cursor:'pointer',fontWeight:600}}>
          {planosFiltrados.every(p=>sel.includes(p.id)) && planosFiltrados.length ? 'Quitar todos' : 'Seleccionar todos'}
        </button>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:8,flexWrap:'wrap',fontSize:12.5}}>
        <label style={{display:'flex',alignItems:'center',gap:6,cursor:'pointer',fontWeight:600}}>
          <input type="checkbox" checked={soloPend} onChange={e=>setSoloPend(e.target.checked)}/>
          Solo pendientes de imprimir ({pendientes?.size || 0})
        </label>
        {soloPend && <label style={{display:'flex',alignItems:'center',gap:6,color:'var(--nd-ink-2)'}}>
          Emitidos desde <input type="date" value={desde} onChange={e=>setDesde(e.target.value)} style={{height:28,padding:'0 6px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12}}/>
        </label>}
      </div>
      <div style={{position:'relative',marginBottom:8}}>
        <Search size={14} color="var(--nd-ink-4)" style={{position:'absolute',left:10,top:9}}/>
        <input value={busq} onChange={e=>setBusq(e.target.value)} placeholder="Filtrar planos…"
          style={{...inp,paddingLeft:30}}/>
      </div>
      <div style={{maxHeight:240,overflowY:'auto',border:'0.5px solid var(--nd-border2)',borderRadius:4,marginBottom:8}}>
        {planosFiltrados.length === 0 ? (
          <p style={{fontSize:12.5,color:'var(--nd-ink-4)',padding:'12px 14px'}}>No hay planos.</p>
        ) : planosFiltrados.map(p => {
          const marcado = sel.includes(p.id)
          return (
            <label key={p.id} style={{display:'flex',alignItems:'center',gap:9,padding:'7px 12px',cursor:'pointer',fontSize:12.5,borderBottom:'0.5px solid var(--nd-border)',background:marcado?'rgba(61,101,123,0.06)':'transparent'}}>
              <input type="checkbox" checked={marcado} onChange={()=>toggle(p.id)} style={{cursor:'pointer'}}/>
              <span style={{fontFamily:'var(--font-mono)',fontWeight:600,color:'var(--nd-black)'}}>{p.id}-{p.revActual}</span>
              <span style={{color:'var(--nd-ink-3)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>· {p.titulo}</span>
              {soloPend && pendientes?.get(p.id) && <span style={{marginLeft:'auto',color:'var(--nd-ink-3)',fontSize:11.5,flexShrink:0}}>emitido {fmtFecha(pendientes.get(p.id))}</span>}
            </label>
          )
        })}
      </div>
      <p style={{fontSize:11,color:'var(--nd-ink-3)',marginBottom:16}}>
        Se creará un registro por plano, numerados correlativos desde <strong>{codObra}-{String(registroInicial).padStart(4,'0')}</strong>.
      </p>

      <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar} disabled={guardando}>
          <Check size={15}/>{guardando ? 'Registrando…' : `Registrar ${sel.length||''}`}
        </Btn>
      </div>
    </Modal>
  )
}

// ── Edición masiva de impresiones ───────────────────────────────────────────
// Mismo patrón que en Planos: campos directos, se aplica solo lo que tenga valor.
function ModalMasivoImp({ impresiones, personas, onClose, onAplicar }) {
  const { notificar } = useStore()
  const [estado, setEstado] = useState('')
  const [imprime, setImprime] = useState('')
  const [recibio, setRecibio] = useState('')
  const [fecha, setFecha] = useState('')

  const aplicar = () => {
    const cambios = {}
    if (estado) cambios.estado = estado
    if (imprime) cambios.imprime = imprime === '__borrar__' ? '' : imprime
    if (recibio.trim()) cambios.recibio = recibio.trim()
    if (fecha) cambios.fecha = fecha === '__borrar__' ? null : fecha
    if (Object.keys(cambios).length === 0) { notificar('Completá al menos un campo para cambiar.'); return }
    onAplicar(cambios)
  }

  const fila = { display:'flex', alignItems:'center', gap:10, marginBottom:12 }
  const lbl = { fontSize:13, fontWeight:600, color:'var(--nd-black)', width:90, flexShrink:0 }
  const inp = { flex:1, height:34, padding:'0 10px', border:'0.5px solid var(--nd-border2)', borderRadius:3, fontSize:13, fontFamily:'var(--font-body)' }

  return (
    <Modal title={`Editar ${impresiones.length} impresiones`} onClose={onClose} width={470}>
      <p style={{fontSize:12.5,color:'var(--nd-ink-3)',marginBottom:16,lineHeight:1.5}}>
        Completá solo lo que quieras cambiar. Lo que dejes vacío queda como está en cada registro.
      </p>

      <div style={fila}>
        <span style={lbl}>Estado</span>
        <select value={estado} onChange={e=>setEstado(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          {ESTADO_IMPRESION.map(e => <option key={e}>{e}</option>)}
        </select>
      </div>

      <div style={fila}>
        <span style={lbl}>Imprime</span>
        <select value={imprime} onChange={e=>setImprime(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          <option value="__borrar__">— Nadie —</option>
          {personas.map(p => <option key={p.id} value={p.iniciales}>{p.iniciales} · {p.nombre}</option>)}
        </select>
      </div>

      <div style={fila}>
        <span style={lbl}>Recibió</span>
        <input value={recibio} onChange={e=>setRecibio(e.target.value)} placeholder="Sin cambiar (iniciales)" style={inp}/>
      </div>

      <div style={fila}>
        <span style={lbl}>Fecha</span>
        <input type="date" value={fecha==='__borrar__'?'':fecha} onChange={e=>setFecha(e.target.value)} style={inp}/>
        {fecha && fecha!=='__borrar__'
          ? <button onClick={()=>setFecha('')} title="Sin cambiar" style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-ink-3)',fontSize:11,flexShrink:0}}>limpiar</button>
          : <button onClick={()=>setFecha('__borrar__')} title="Borrar la fecha en todas" style={{background:'none',border:'none',cursor:'pointer',color:fecha==='__borrar__'?'var(--nd-danger-ink)':'#aaa',fontSize:11,flexShrink:0,fontWeight:fecha==='__borrar__'?700:400}}>borrar</button>}
      </div>

      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="amber" onClick={aplicar}>Aplicar a {impresiones.length} impresiones</Btn>
      </div>
    </Modal>
  )
}
