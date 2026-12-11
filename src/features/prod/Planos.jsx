import React, { useState, useMemo, useEffect, useRef } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, Btn, Input, Select, Modal, ModalActions, Pct, Sigla, IconBtn, NumCell, FloatingBar, EmptyState, Loading, SearchInput, tono, tonoPct } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { RUBROS, SUBRUBROS, STATUS_PLANO, PERSONAS_SEED, textoEmision } from '../../data/catalogoProd'
import { FolderOpen, FileText, Plus, ChevronDown, ChevronRight, History, Edit2, Trash2, Layers, Upload, ChevronsDownUp, ChevronsUpDown, Wrench, RefreshCw } from 'lucide-react'
import { fechaLocal, fmtFecha, firmaPlano, ordenarPlanos } from '../../utils'
import { armarLotePublicados } from '../../utils/publicados'

const FORMATOS = ['A0', 'A1', 'A2', 'A3', 'A4']

// Color de apoyo según % (el número siempre va escrito)
function colorAvance(p) { const t = tono(tonoPct(p)); return { bg: t.background, fg: t.color } }

export function ProdPlanos() {
  const { usuarioActual, proyectos, confirmar, notificar } = useStore()
  const {
    planos, prodListo, initProd, crearPlano, actualizarPlano, borrarPlano, renombrarPlano, correrYInsertar,
    setAvancePlano, setFechaFinPlano, emitirRevision, revisionesDePlano, personas, crearPersona, borrarPersona,
    importarPlanos, editarRevision, borrarRevision, reconstruirRevisiones, normalizarSiglas,
    planNormalizarIds, normalizarIdsPlanos, resincronizarTodos,
    planCorregirCampos, corregirCamposPlanos, validarLote, aplicarLote,
    crearPlanosEnRango, emitirRevisionMultiple, duplicarPlano, sembrarPersonasSiVacio
  } = useProdStore()
  const cargadas = useProdStore(s => s._cargadas)

  const isAdmin = usuarioActual?.rol === 'admin'
  // OT2 (rol 'usuario') puede editar Planos, Impresiones y Planificación — no Avance ni admin.
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol) || isAdmin

  // Proyecto activo — por defecto el primero
  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)

  useEffect(() => { initProd() }, [])
  // Seed de personas de "Documenta": recién cuando la colección llegó y está vacía
  useEffect(() => { if (isAdmin) sembrarPersonasSiVacio(PERSONAS_SEED) }, [cargadas, isAdmin])

  const [busqueda, setBusqueda] = useState('')
  const [expandidos, setExpandidos] = useState({})
  const [modalPlano, setModalPlano] = useState(null)   // null | {} (nuevo) | plano (editar)
  const [modalRev, setModalRev] = useState(null)       // null | plano
  const [modalHist, setModalHist] = useState(null)     // null | plano
  const [modalImport, setModalImport] = useState(false)
  const [modalMant, setModalMant] = useState(false)     // herramientas de mantenimiento (admin)

  // Filtrar planos del proyecto activo y agrupar por rubro → subrubro
  const planosProyecto = useMemo(
    () => planos.filter(p => p.proyectoId === proyectoId),
    [planos, proyectoId]
  )

  // Buscador: por código o título (filtra la grilla; la selección y las acciones siguen igual)
  const planosVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return planosProyecto
    return planosProyecto.filter(p => `${p.id}-${p.revActual || ''}`.toLowerCase().includes(q) || (p.titulo || '').toLowerCase().includes(q))
  }, [planosProyecto, busqueda])

  const agrupados = useMemo(() => {
    const out = {}
    planosVisibles.forEach(p => {
      const rubro = p.rubro || 'SIN RUBRO'
      const sub = p.subrubro || 'SIN SUBRUBRO'
      out[rubro] = out[rubro] || {}
      out[rubro][sub] = out[rubro][sub] || []
      out[rubro][sub].push(p)
    })
    // cada subrubro ya ordenado (antes se reordenaba cuatro veces por render)
    Object.values(out).forEach(subs => Object.keys(subs).forEach(k => { subs[k] = ordenarPlanos(subs[k]) }))
    return out
  }, [planosVisibles])

  // Promedios de avance
  const avanceSubrubro = (planosSub) =>
    planosSub.length ? Math.round(planosSub.reduce((a, p) => a + (p.avance || 0), 0) / planosSub.length) : 0

  const avanceRubro = (subs) => {
    const todos = Object.values(subs).flat()
    return todos.length ? Math.round(todos.reduce((a, p) => a + (p.avance || 0), 0) / todos.length) : 0
  }

  const toggle = (key) => setExpandidos(e => ({ ...e, [key]: !e[key] }))

  // ── SELECCIÓN MÚLTIPLE (checkbox + shift-click para rango) ─────────────────
  const [seleccionados, setSeleccionados] = useState(new Set())
  const [modalMasivo, setModalMasivo] = useState(false)
  const [modalRango, setModalRango] = useState(false)
  const [modalRevMasiva, setModalRevMasiva] = useState(false)
  const anclaRef = useRef(null)  // id del último click (ancla del rango shift)

  // Lista plana ordenada igual que se ve en pantalla (rubro→subrubro→número),
  // para poder resolver el rango del shift-click.
  const planosEnOrden = useMemo(() => {
    const out = []
    Object.keys(agrupados).sort().forEach(rubro => {
      Object.keys(agrupados[rubro]).sort().forEach(sub => {
        agrupados[rubro][sub].forEach(p => out.push(p.id))
      })
    })
    return out
  }, [agrupados])

  const clickSeleccion = (id, e) => {
    setSeleccionados(prev => {
      const next = new Set(prev)
      if (e.shiftKey && anclaRef.current) {
        // Seleccionar el rango entre el ancla y el click actual
        const i1 = planosEnOrden.indexOf(anclaRef.current)
        const i2 = planosEnOrden.indexOf(id)
        if (i1 !== -1 && i2 !== -1) {
          const [lo, hi] = i1 < i2 ? [i1, i2] : [i2, i1]
          for (let i = lo; i <= hi; i++) next.add(planosEnOrden[i])
        }
      } else {
        // Click normal: alternar esta fila
        if (next.has(id)) next.delete(id); else next.add(id)
        anclaRef.current = id
      }
      return next
    })
  }
  const toggleGrupo = (ids) => {
    setSeleccionados(prev => {
      const next = new Set(prev)
      const todos = ids.every(id => next.has(id))
      ids.forEach(id => todos ? next.delete(id) : next.add(id))
      return next
    })
  }
  const limpiarSeleccion = () => { setSeleccionados(new Set()); anclaRef.current = null }
  const planosSeleccionados = useMemo(() => planosProyecto.filter(p => seleccionados.has(p.id)), [planosProyecto, seleccionados])
  // Al cambiar de obra, la selección anterior no aplica
  useEffect(() => { setSeleccionados(new Set()); anclaRef.current = null }, [proyectoId])

  // Todas las keys (rubros + subrubros) para el toggle global
  const todasLasKeys = useMemo(() => {
    const keys = []
    Object.entries(agrupados).forEach(([rubro, subs]) => {
      keys.push(`r-${rubro}`)
      Object.keys(subs).forEach(sub => keys.push(`s-${rubro}-${sub}`))
    })
    return keys
  }, [agrupados])
  const todoAbierto = todasLasKeys.every(k => expandidos[k] !== false)
  const setTodos = (val) => setExpandidos(Object.fromEntries(todasLasKeys.map(k => [k, val])))

  // Deja exactamente las personas de PERSONAS_SEED: borra las que sobran, crea las que faltan
  const ordenarPersonas = async () => {
    const canon = PERSONAS_SEED.map(p => p.iniciales)
    const sobran = personas.filter(p => !canon.includes(p.iniciales))
    const faltan = PERSONAS_SEED.filter(s => !personas.some(p => p.iniciales === s.iniciales))
    // Si la lista ya está ordenada, igual normalizamos siglas sueltas (ej. AP → A.P)
    if (sobran.length === 0 && faltan.length === 0) {
      const reasignados = await normalizarSiglas()
      notificar(reasignados
        ? `La lista ya estaba ordenada. Se reasignaron ${reasignados} registros con siglas sueltas (ej. AP → A.P).`
        : 'La lista de personas ya está ordenada y no hay siglas sueltas que reasignar.', 'Personas')
      return
    }
    const msg = `Se va a dejar la lista de "Documenta" con: ${canon.join(', ')}.\n` +
      (sobran.length ? `\nBorrar: ${sobran.map(p=>p.iniciales).join(', ')}` : '') +
      (faltan.length ? `\nAgregar: ${faltan.map(p=>p.iniciales).join(', ')}` : '') +
      `\n\nLos planos que ya tengan asignada una persona borrada conservan la sigla, solo desaparece de la lista.`
    const okOrden = await confirmar({ titulo: 'Ordenar personas', textoOk: 'Ordenar', mensaje: msg })
    if (!okOrden) return
    for (const p of sobran) await borrarPersona(p.id)
    for (const f of faltan) await crearPersona(f)
    const reasignados = await normalizarSiglas()
    notificar(`Lista de personas ordenada.${reasignados ? ` Se reasignaron ${reasignados} registros con siglas sueltas (ej. AP → A.P).` : ''}`, 'Personas')
  }

  // Resincroniza todos los planos con su revisión vigente (corrige fantasmas de doc/rev)
  const resincronizar = async () => {
    const corregidos = await resincronizarTodos(proyectoId)
    if (corregidos.length === 0) {
      notificar('Todos los planos ya coinciden con su revisión vigente. No hubo nada que corregir.', 'Sincronizado')
      return
    }
    const detalle = corregidos.slice(0, 12).map(c => {
      const partes = []
      if (c.revActual) partes.push(`rev → ${c.revActual}`)
      if ('documentaPor' in c) partes.push(`doc → ${c.documentaPor || '—'}`)
      return `  ${c.id}: ${partes.join(', ')}`
    }).join('\n')
    const extra = corregidos.length > 12 ? `\n  … y ${corregidos.length - 12} más` : ''
    notificar(`Se corrigieron ${corregidos.length} plano(s) para coincidir con su revisión vigente:\n\n${detalle}${extra}`, 'Sincronizado')
  }

  // Corrige los IDs mal formados (10-ELE-01-IT → 10-ELE-IT-01) arrastrando el historial
  const reconstruirRevs = async () => {
    const okRec = await confirmar({ titulo: 'Reconstruir revisiones', textoOk: 'Reconstruir',
      mensaje: 'Se van a reconstruir las revisiones anteriores (00, 01...) de los planos que están en rev mayor a 00 pero sin historial. Se marcan como SUPERADA A RETIRAR.' })
    if (!okRec) return
    const n = await reconstruirRevisiones(proyectoId)
    notificar(n > 0 ? `Se reconstruyeron ${n} revisiones anteriores.` : 'No había revisiones faltantes para reconstruir.', 'Revisiones')
  }

  const corregirCampos = async () => {
    const lista = planCorregirCampos(proyectoId)
    if (!lista.length) { notificar('Todos los planos tienen el subrubro y el número iguales a su código.', 'Subrubro y número'); return }
    const ej = lista.slice(0, 10).map(c => `  ${c.id}: ${c.antes}  →  ${c.subrubroCod} / ${c.numero}`).join('\n')
    const ok = await confirmar({ titulo: 'Corregir subrubro y número', textoOk: 'Corregir',
      mensaje: `Hay ${lista.length} plano(s) con el subrubro y el número distintos a su código. Se toman del código (no se renombra nada):\n\n${ej}${lista.length > 10 ? `\n  … y ${lista.length - 10} más` : ''}` })
    if (!ok) return
    const n = await corregirCamposPlanos(proyectoId)
    notificar(`Listo. Se corrigieron ${n} plano(s).`, 'Subrubro y número')
  }

  const arreglarIds = async () => {
    const { cambios, colisiones } = planNormalizarIds(proyectoId)
    if (cambios.length === 0 && colisiones.length === 0) {
      notificar('Todos los IDs de este proyecto ya están bien formados.', 'Arreglar IDs')
      return
    }
    let msg = ''
    if (cambios.length) {
      const lista = cambios.slice(0, 15).map(c => `  ${c.viejo}  →  ${c.nuevo}`).join('\n')
      msg += `Se van a corregir ${cambios.length} plano(s) con el número y el subrubro invertidos:\n\n${lista}`
      if (cambios.length > 15) msg += `\n  ... y ${cambios.length - 15} más`
      msg += `\n\nCada plano se renombra arrastrando sus revisiones e impresiones.`
    }
    if (colisiones.length) {
      msg += `\n\nATENCION: ${colisiones.length} no se pueden corregir porque el ID destino YA EXISTE:\n`
      msg += colisiones.map(c => `  ${c.viejo} → ${c.nuevo} (ocupado)`).join('\n')
      msg += `\n\nEsos hay que resolverlos a mano (renumerar uno de los dos).`
    }
    if (cambios.length === 0) { notificar(msg, 'Arreglar IDs'); return }
    msg += `\n\nNo cierres la pestaña hasta que termine.`
    const okIds = await confirmar({ titulo: 'Arreglar IDs', textoOk: 'Corregir', mensaje: msg })
    if (!okIds) return

    const res = await normalizarIdsPlanos(proyectoId)
    let fin = `Listo. Se corrigieron ${res.ok} plano(s).`
    if (res.errores.length) fin += `\n\nErrores:\n${res.errores.join('\n')}`
    if (colisiones.length) fin += `\n\nQuedaron ${colisiones.length} sin corregir por colisión de ID.`
    notificar(fin, 'Arreglar IDs')
  }

  return (
    <Layout><PageWrap>
      <Topbar title="Planos" subtitle={`${planosProyecto.length} planos${busqueda.trim() ? ` · ${planosVisibles.length} coinciden con la búsqueda` : ''} · registro con historial de revisiones`}>
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
        <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar código o título…" width={220}/>
        {todasLasKeys.length > 0 && (
          <Btn variant="secondary" onClick={() => setTodos(!todoAbierto)}>
            {todoAbierto ? <ChevronsDownUp size={15}/> : <ChevronsUpDown size={15}/>}
            {todoAbierto ? 'Colapsar todo' : 'Expandir todo'}
          </Btn>
        )}
        {isAdmin && <Btn variant="secondary" onClick={() => setModalMant(true)}><Wrench size={15}/>Mantenimiento</Btn>}
        {puedeEditar && <Btn variant="secondary" onClick={() => setModalRango(true)}><Plus size={15}/>Alta en rango</Btn>}
        {puedeEditar && <Btn onClick={() => setModalPlano({})}><Plus size={15}/>Nuevo plano</Btn>}
      </Topbar>

      {!prodListo ? <Loading texto="Cargando planos"/> : Object.keys(agrupados).length === 0 ? (
        <Card><EmptyState icon={FileText} hint={busqueda.trim() ? 'Probá con otro código o título.' : puedeEditar ? 'Empezá con "Nuevo plano" o "Alta en rango".' : undefined}>
          {busqueda.trim() ? 'Ningún plano coincide con la búsqueda.' : 'Esta obra todavía no tiene planos cargados.'}
        </EmptyState></Card>
      ) : (
        Object.entries(agrupados).sort().map(([rubro, subs]) => {
          const avR = avanceRubro(subs)
          const cR = colorAvance(avR)
          const keyR = `r-${rubro}`
          const abierto = expandidos[keyR] !== false  // por defecto abierto
          return (
            <Card key={rubro} style={{marginBottom:14,padding:0,overflow:'hidden'}}>
              <button className="nd-group-head" onClick={() => toggle(keyR)} aria-expanded={abierto} style={{borderBottom:abierto?'0.5px solid var(--nd-border)':'none'}}>
                {abierto ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}
                <span>{rubro}</span>
                <span style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:10,fontFamily:'var(--font-body)',fontWeight:400}}>
                  <span style={{fontSize:11.5,color:'var(--nd-ink-3)'}}>{Object.values(subs).flat().length} planos</span>
                  <Pct value={avR}/>
                </span>
              </button>

              {abierto && Object.entries(subs).sort().map(([sub, lista]) => {
                const avS = avanceSubrubro(lista)
                const cS = colorAvance(avS)
                const keyS = `s-${rubro}-${sub}`
                const subAbierto = expandidos[keyS] !== false
                return (
                  <div key={sub}>
                    <button className="nd-sub-head" onClick={() => toggle(keyS)} aria-expanded={subAbierto} style={{borderTop:'none',borderBottom:'0.5px solid var(--nd-border)'}}>
                      {subAbierto ? <ChevronDown size={13}/> : <ChevronRight size={13}/>}
                      <span>{sub}</span>
                      <span style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:10,fontWeight:400}}>
                        <span style={{fontSize:11.5,color:'var(--nd-ink-3)'}}>{lista.length}</span>
                        <Pct value={avS}/>
                      </span>
                    </button>

                    {/* Tabla de planos del subrubro */}
                    {subAbierto && (
                      <div style={{padding:'0 8px 8px'}}>
                        <table className="nd-table" style={{tableLayout:'fixed'}}>
                          {/* Anchos fijos: todas las tablas de subrubro quedan alineadas entre sí */}
                          <colgroup><col style={{width:34}}/><col style={{width:164}}/><col/><col style={{width:52}}/><col style={{width:40}}/><col style={{width:'13%'}}/><col style={{width:52}}/><col style={{width:68}}/><col style={{width:138}}/><col style={{width:92}}/><col style={{width:108}}/></colgroup>
                          <thead>
                            <tr>
                              <th className="ctr" style={{width:30}}>
                                <input type="checkbox"
                                  checked={lista.length>0 && lista.every(p=>seleccionados.has(p.id))}
                                  onChange={()=>toggleGrupo(lista.map(p=>p.id))}
                                  style={{cursor:'pointer'}} title="Seleccionar todo el subrubro" aria-label="Seleccionar todo el subrubro"/>
                              </th>
                              <th>Código</th><th>Título</th><th className="ctr">Esc.</th><th className="ctr">Rev</th><th>Status</th>
                              <th className="ctr">Doc.</th><th className="ctr">Avance</th><th className="ctr">Terminado</th><th>Estado</th><th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {lista.map((p, idx) => {
                              const sel = seleccionados.has(p.id)
                              const estTono = p.estado==='VIGENTE' ? 'ok' : /SUPERADO/.test(p.estado||'') ? 'warn' : 'neutral'
                              return (
                                <tr key={p.id} className={sel ? 'sel' : undefined}>
                                  <td className="ctr" style={{width:30}}>
                                    <input type="checkbox" checked={sel} aria-label={`Seleccionar ${p.id}`}
                                      onClick={(e)=>clickSeleccion(p.id, e)}
                                      onChange={()=>{}}
                                      style={{cursor:'pointer'}}/>
                                  </td>
                                  <td className="cod" style={{overflow:'hidden',textOverflow:'ellipsis'}} title={`${p.id}-${p.revActual}`}>{p.id}-{p.revActual}</td>
                                  <td style={{lineHeight:1.3}}>{p.titulo || <span className="dim">(sin título)</span>}</td>
                                  <td className="ctr dim">{p.escala}</td>
                                  <td className="ctr" style={{fontWeight:700}}>{p.revActual}</td>
                                  <td className="dim" style={{fontSize:12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={p.status}>{p.status}</td>
                                  <td className="ctr"><Sigla>{p.documentaPor}</Sigla></td>
                                  <td className="ctr">
                                    {puedeEditar ? <NumCell value={p.avance ?? 0} max={100} label={`Avance de ${p.id} (%)`} onCommit={v => setAvancePlano(p.id, v)} style={{color:colorAvance(p.avance||0).fg,background:colorAvance(p.avance||0).bg}}/> : <Pct value={p.avance||0}/>}
                                  </td>
                                  <td className="ctr">
                                    {(p.avance||0) >= 100 ? (
                                      puedeEditar ? (
                                        <input type="date" value={p.fechaFin || ''} aria-label="Fecha de terminación"
                                          onChange={e => setFechaFinPlano(p.id, e.target.value)}
                                          className="nd-input" style={{height:26,width:128,fontSize:11.5,padding:'0 4px'}}/>
                                      ) : (
                                        <span style={{fontSize:11.5}}>{p.fechaFin ? fmtFecha(p.fechaFin) : '—'}</span>
                                      )
                                    ) : <span className="dim">—</span>}
                                  </td>
                                  <td><span className="nd-badge" style={tono(estTono)}>{p.estado || '—'}</span></td>
                                  <td className="acc">
                                    <IconBtn icon={History} title="Historial de revisiones" onClick={() => setModalHist(p)}/>
                                    {puedeEditar && <IconBtn icon={Plus} title="Emitir revisión" onClick={() => setModalRev(p)}/>}
                                    {puedeEditar && <IconBtn icon={Edit2} title="Editar" onClick={() => setModalPlano(p)}/>}
                                    {puedeEditar && <IconBtn icon={Trash2} title="Borrar" danger onClick={async () => { const ok = await confirmar({ titulo: 'Eliminar plano', peligro: true, textoOk: 'Eliminar', mensaje: `Se va a borrar ${p.id} con todas sus revisiones e impresiones. Esta acción no se puede deshacer.` }); if (ok) borrarPlano(p.id) }}/>}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
            </Card>
          )
        })
      )}

      {modalPlano && <ModalPlano plano={modalPlano} proyectoId={proyectoId} personas={personas} crearPersona={crearPersona}
        onClose={() => setModalPlano(null)}
        onGuardar={async (data) => {
          // data.id viene armado con el número actual del form
          const fNueva = firmaPlano(data.id)
          if (modalPlano.id) {
            // EDITAR: si cambió el ID (número/subrubro), renombrar arrastrando historial
            if (data.id !== modalPlano.id) {
              // detectar choque contra CUALQUIER plano existente (aunque esté con formato viejo)
              const choca = planos.find(p => p.id !== modalPlano.id && firmaPlano(p.id) === fNueva)
              if (choca) {
                notificar(`Ya existe ese plano (${choca.id}). Elegí otro número.`, 'Plano duplicado')
                return
              }
              const { id, ...cambios } = data
              const res = await renombrarPlano(modalPlano.id, data.id, cambios)
              if (!res.ok) { notificar(res.error, 'Error'); return }
            } else {
              try { await actualizarPlano(modalPlano.id, data) } catch (e) { notificar(`No se pudo guardar: ${e.message}`, 'Error'); return }
            }
          } else {
            // NUEVO: buscar si ya existe ese número+subrubro (en cualquier formato)
            const existente = planos.find(p => firmaPlano(p.id) === fNueva)
            if (existente) {
              const ok = await confirmar({ titulo: 'Insertar y correr', textoOk: 'Correr e insertar',
                mensaje: `Ya existe el plano ${existente.id}. Se puede correr ese y los siguientes una posición (06→07, 07→08...) para insertar el nuevo acá. Se mueve también el historial de cada uno.` })
              if (!ok) return
              const res = await correrYInsertar(data)
              if (!res.ok) { notificar(res.error, 'Error'); return }
              notificar(`Se corrieron ${res.corridos} plano(s) y se insertó ${data.id}.`, 'Listo')
            } else {
              try { await crearPlano(data) } catch (e) { notificar(`No se pudo crear el plano: ${e.message}`, 'Error'); return }
            }
          }
          setModalPlano(null)
        }}/>}

      {modalRev && <ModalRevision plano={modalRev} personas={personas}
        onClose={() => setModalRev(null)}
        onEmitir={async ({rev, obs, notas, emision, doc}) => {
          const res = await emitirRevision(modalRev.id, rev, obs, emision, doc, notas)
          if (res && !res.ok) { notificar(`No se pudo emitir la revisión: ${res.error}`, 'Error'); return }
          setModalRev(null)
        }}/>}

      {modalHist && <ModalHistorial plano={modalHist} revisiones={revisionesDePlano(modalHist.id)}
        puedeEditar={puedeEditar} isAdmin={isAdmin} personas={personas}
        editarRevision={editarRevision} borrarRevision={borrarRevision}
        onClose={() => setModalHist(null)}/>}

      {modalMant && <ModalMantenimiento proyectoId={proyectoId} onClose={() => setModalMant(false)}
        validarLote={validarLote} aplicarLote={aplicarLote} notificar={notificar} personas={personas}
        herramientas={{ corregirCampos, arreglarIds, resincronizar, importar: () => { setModalMant(false); setModalImport(true) }, reconstruirRevs, ordenarPersonas }}/>}
      {modalImport && <ModalImport proyectoId={proyectoId} importarPlanos={importarPlanos}
        planosExistentes={planosProyecto}
        onClose={() => setModalImport(false)}/>}

      {/* Barra flotante de selección múltiple */}
      <FloatingBar count={seleccionados.size} singular="plano seleccionado" plural="planos seleccionados" onCancel={limpiarSeleccion}>
        {puedeEditar && <Btn variant="amber" onClick={()=>setModalMasivo(true)}>Editar en masa</Btn>}
        {puedeEditar && <Btn variant="blue" onClick={()=>setModalRevMasiva(true)}>Emitir revisión</Btn>}
        {puedeEditar && <Btn variant="secondary" onClick={async ()=>{
          const ok = await confirmar({ titulo: 'Duplicar plano(s)', textoOk: 'Duplicar',
            mensaje: `Se ${planosSeleccionados.length===1?'crea una copia':'crean copias'} de ${planosSeleccionados.length} plano(s) con sufijo -C1, -C2… (misma revisión y datos). Después los editás.` })
          if (!ok) return
          let hechas = 0
          const fallas = []
          for (const p of planosSeleccionados) {
            try { const res = await duplicarPlano(p.id); if (res.ok) hechas++; else fallas.push(`${p.id}: ${res.error}`) } catch (e) { fallas.push(`${p.id}: ${e.message}`) }
          }
          limpiarSeleccion()
          notificar(`Se ${hechas===1?'creó':'crearon'} ${hechas} copia${hechas===1?'':'s'}.${fallas.length ? `\n\nNo se pudieron duplicar:\n${fallas.join('\n')}` : ''}`, 'Duplicar')
        }}>Duplicar</Btn>}
      </FloatingBar>

      {modalMasivo && <ModalMasivo planos={planosSeleccionados} personas={personas}
        onClose={()=>setModalMasivo(false)}
        onAplicar={async (cambios) => {
          let ok = 0
          const fallas = []
          for (const p of planosSeleccionados) {
            try { await actualizarPlano(p.id, cambios); ok++ } catch (e) { fallas.push(`${p.id}: ${e.message}`) }
          }
          setModalMasivo(false)
          limpiarSeleccion()
          notificar(`Se actualizaron ${ok} planos.${fallas.length ? `\n\nCon error (${fallas.length}):\n${fallas.slice(0, 10).join('\n')}` : ''}`, fallas.length ? 'Edición en masa' : 'Listo')
        }}/>}

      {modalRango && <ModalRango proyectoId={proyectoId} personas={personas}
        onClose={()=>setModalRango(false)}
        onCrear={async (base) => {
          const res = await crearPlanosEnRango(base)
          if (!res.ok) { notificar(res.error, 'Error'); return }
          setModalRango(false)
          const msg = res.omitidos.length
            ? `Se crearon ${res.creados.length} plano(s). Se saltearon ${res.omitidos.length} que ya existían.`
            : `Se crearon ${res.creados.length} plano(s).`
          notificar(msg, 'Alta en rango')
        }}/>}

      {modalRevMasiva && <ModalRevMasiva planos={planosSeleccionados} personas={personas}
        onClose={()=>setModalRevMasiva(false)}
        onEmitir={async (comun) => {
          const res = await emitirRevisionMultiple(planosSeleccionados.map(p=>p.id), comun)
          setModalRevMasiva(false)
          limpiarSeleccion()
          const base = `Se emitió revisión a ${res.hechos.length} plano(s).`
          notificar(res.errores.length ? `${base} ${res.errores.length} con error.` : base, 'Revisión en masa')
        }}/>}
    </PageWrap></Layout>
  )
}

// ── Modal crear/editar plano ────────────────────────────────────────────────
function ModalPlano({ plano, proyectoId, personas, crearPersona, onClose, onGuardar }) {
  const esNuevo = !plano.id
  const codObraDef = useStore(st => st.proyectos.find(p => p.id === proyectoId)?.codigo) || '10'
  const { subrubrosDe, agregarSubrubro, rubrosCompletos } = useProdStore()
  const { notificar } = useStore()
  // El ID es la fuente confiable: 10-RUBRO-SUB-NUM. Derivamos subrubro y número
  // de ahí, porque los campos sueltos (plano.numero/subrubroCod) pueden estar
  // cruzados o vacíos en registros viejos.
  const derivado = (() => {
    const parts = (plano.id || '').split('-')
    if (parts.length !== 4) return { sub: plano.subrubroCod || '', num: plano.numero || '' }
    const [, , a, b] = parts
    const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
    if (aNum && !bNum) return { sub: b, num: a }   // formato viejo: NUM-SUB
    if (!aNum && bNum) return { sub: a, num: b }   // formato correcto: SUB-NUM
    return { sub: plano.subrubroCod || '', num: plano.numero || '' }
  })()
  const [f, setF] = useState({
    codObra:    plano.codObra || codObraDef,
    rubro:      plano.rubro || '',
    subrubro:   plano.subrubro || '',
    subrubroCod:derivado.sub,
    numero:     derivado.num,
    titulo:     plano.titulo || '',
    escala:     plano.escala || '1:50',
    archivoMadre: plano.archivoMadre || '',
    status:     plano.status || 'En Elaboracion',
    avance:     plano.avance ?? 0,
    formato:    plano.formato || 'A2',
    digital:    plano.digital || 'ONEDRIVE',
    documentaPor: plano.documentaPor || '',
    observaciones: plano.observaciones || 'EMISION INICIAL',
  })
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))

  // Subrubros disponibles según el rubro elegido
  const subrubrosDisp = f.rubro ? subrubrosDe(f.rubro) : []

  // Estado para agregar subrubro nuevo inline
  const [addSub, setAddSub] = useState(false)
  const [nuevoDesc, setNuevoDesc] = useState('')
  const [nuevoCod, setNuevoCod] = useState('')

  // Al elegir rubro, limpiar subrubro
  const elegirRubro = (rubroCod) => {
    setF(s => ({ ...s, rubro: rubroCod, subrubro: '', subrubroCod: '' }))
  }
  // Al elegir subrubro, setear descripción + código juntos
  const elegirSubrubro = (cod) => {
    const sr = subrubrosDisp.find(s => s.cod === cod)
    if (sr) setF(s => ({ ...s, subrubroCod: sr.cod, subrubro: sr.desc }))
  }

  const guardarSubrubroNuevo = async () => {
    if (!nuevoDesc || !nuevoCod) { notificar('Completá descripción y código del subrubro.'); return }
    await agregarSubrubro(f.rubro, nuevoDesc, nuevoCod)
    setF(s => ({ ...s, subrubroCod: nuevoCod.toUpperCase(), subrubro: nuevoDesc }))
    setAddSub(false); setNuevoDesc(''); setNuevoCod('')
  }

  const guardar = () => {
    if (!f.rubro || !f.subrubroCod || !f.numero || !f.titulo) {
      notificar('Completá rubro, subrubro, número y título.')
      return
    }
    const rubroCorto = f.rubro.replace(/^\d+-/, '')  // "01-ARQ" → "ARQ"
    // Normalizar número a 2 dígitos si es numérico ("6" → "06"); si no, dejar tal cual
    const numNorm = /^\d+$/.test(f.numero.trim()) ? String(parseInt(f.numero, 10)).padStart(2, '0') : f.numero.trim()
    const id = `${f.codObra}-${rubroCorto}-${f.subrubroCod}-${numNorm}`
    onGuardar({
      ...f,
      numero: numNorm,
      id,
      proyectoId,
      avance: parseInt(f.avance) || 0,
    })
  }

  return (
    <Modal title={esNuevo ? 'Nuevo plano' : `Editar ${plano.id}`} onClose={onClose} width={560}>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Código de obra" value={f.codObra} onChange={e=>set('codObra',e.target.value)} disabled={!esNuevo}/>
        <Select label="Rubro" value={f.rubro} onChange={e=>elegirRubro(e.target.value)}>
          <option value="">— Elegir —</option>
          {rubrosCompletos().map(r => <option key={r.cod} value={r.cod}>{r.cod} · {r.nombre}</option>)}
        </Select>
      </div>

      {/* Subrubro desplegable + agregar nuevo */}
      {!addSub ? (
        <div style={{display:'flex',gap:8,alignItems:'flex-end'}}>
          <div style={{flex:1}}>
            <Select label="Subrubro" value={f.subrubroCod} onChange={e=>elegirSubrubro(e.target.value)} disabled={!f.rubro}>
              <option value="">{f.rubro ? '— Elegir —' : 'Elegí un rubro primero'}</option>
              {subrubrosDisp.map(s => <option key={s.cod} value={s.cod}>{s.cod} · {s.desc}</option>)}
            </Select>
          </div>
          {esNuevo && f.rubro && (
            <Btn variant="secondary" style={{marginBottom:14}} onClick={()=>setAddSub(true)}><Plus size={14}/></Btn>
          )}
        </div>
      ) : (
        <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'12px 14px',marginBottom:14}}>
          <p style={{fontSize:12,fontWeight:600,color:'var(--nd-ink-2)',marginBottom:8}}>Nuevo subrubro para {f.rubro}</p>
          <div style={{display:'grid',gridTemplateColumns:'2fr 1fr',gap:'0 10px'}}>
            <Input label="Descripción" value={nuevoDesc} onChange={e=>setNuevoDesc(e.target.value.toUpperCase())} placeholder="Ej: PLANTAS ARQUITECTURA"/>
            <Input label="Código" value={nuevoCod} onChange={e=>setNuevoCod(e.target.value.toUpperCase())} placeholder="Ej: PA"/>
          </div>
          <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
            <Btn variant="secondary" onClick={()=>{setAddSub(false);setNuevoDesc('');setNuevoCod('')}}>Cancelar</Btn>
            <Btn onClick={guardarSubrubroNuevo}>Agregar</Btn>
          </div>
        </div>
      )}

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Número (ej: 05)" value={f.numero} onChange={e=>set('numero',e.target.value)}/>
        <Input label="Escala" value={f.escala} onChange={e=>set('escala',e.target.value)}/>
      </div>
      <Input label="Título del plano" value={f.titulo} onChange={e=>set('titulo',e.target.value)}/>
      <Input label="Archivo madre" value={f.archivoMadre} onChange={e=>set('archivoMadre',e.target.value)}/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Select label="Status" value={f.status} onChange={e=>set('status',e.target.value)}>
          {STATUS_PLANO.map(s => <option key={s}>{s}</option>)}
        </Select>
        <Input label="Avance (%)" type="number" min="0" max="100" value={f.avance} onChange={e=>set('avance',e.target.value)}/>
        <Select label="Formato" value={f.formato} onChange={e=>set('formato',e.target.value)}>
          {FORMATOS.map(s => <option key={s}>{s}</option>)}
        </Select>
        <SelectDocumenta value={f.documentaPor} onChange={e=>set('documentaPor',e.target.value)} personas={personas}/>
      </div>
      {esNuevo && <Input label="Observaciones (1ª revisión)" value={f.observaciones} onChange={e=>set('observaciones',e.target.value)}/>}
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>{esNuevo ? 'Crear plano' : 'Guardar'}</Btn>
      </div>
    </Modal>
  )
}

// ── Modal emitir nueva revisión ─────────────────────────────────────────────
function ModalRevision({ plano, personas, onClose, onEmitir }) {
  const revActualNum = parseInt(plano.revActual) || 0
  const sugerida = String(revActualNum + 1).padStart(2, '0')
  const [rev, setRev] = useState(sugerida)
  const [notas, setNotas] = useState('')
  const [emision, setEmision] = useState('')
  const [doc, setDoc] = useState(plano.documentaPor || '')

  // Texto de emisión automático según la revisión
  const emisionTexto = textoEmision(rev)

  return (
    <Modal title={`Emitir revisión — ${plano.id}`} onClose={onClose} width={460}>
      <p style={{fontSize:12.5,color:'var(--nd-ink-3)',marginBottom:16,lineHeight:1.5}}>
        Revisión vigente actual: <strong>{plano.revActual}</strong>. Al emitir la nueva, la anterior queda en el historial como superada.
      </p>
      <Input label="Nueva revisión" value={rev} onChange={e=>setRev(e.target.value.padStart(2,'0'))}/>
      <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'10px 14px',marginBottom:14}}>
        <span style={{fontSize:11,color:'var(--nd-ink-3)'}}>Se registrará como:</span>
        <div style={{fontSize:14,fontWeight:700,color:'var(--nd-black)',marginTop:2}}>{emisionTexto}</div>
      </div>
      <Input label="Notas (opcional — qué cambió)" value={notas} onChange={e=>setNotas(e.target.value)} placeholder="Ej: se corrigió cota en eje 3"/>
      <Input label="Fecha de emisión" type="date" value={emision} onChange={e=>setEmision(e.target.value)}/>
      <SelectDocumenta value={doc} onChange={e=>setDoc(e.target.value)} personas={personas}/>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="amber" onClick={() => onEmitir({ rev, obs: emisionTexto, notas, emision: emision || null, doc })}>Emitir revisión</Btn>
      </div>
    </Modal>
  )
}

// ── Modal historial de revisiones ───────────────────────────────────────────
function ModalHistorial({ plano, revisiones, puedeEditar, isAdmin, personas, editarRevision, borrarRevision, onClose }) {
  const { confirmar } = useStore()
  const [editando, setEditando] = useState(null)  // id de la rev en edición
  const [ed, setEd] = useState({})

  const empezarEdicion = (r) => {
    setEditando(r.id)
    // Normalizar la fecha de emisión a YYYY-MM-DD para el input date
    let emisionStr = ''
    if (r.emision) {
      if (typeof r.emision === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.emision)) {
        emisionStr = r.emision.slice(0, 10)
      } else {
        const d = new Date(r.emision)
        if (!isNaN(d)) emisionStr = `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`
      }
    }
    setEd({
      observaciones: r.observaciones || '',
      notas: r.notas || '',
      emision: emisionStr,
      documentaPor: r.documentaPor || '',
    })
  }
  const guardarEdicion = async (revId) => {
    await editarRevision(revId, {
      observaciones: ed.observaciones,
      notas: ed.notas,
      emision: ed.emision || null,   // guardar como string YYYY-MM-DD (sin corrimiento)
      documentaPor: ed.documentaPor,
    })
    setEditando(null)
  }

  return (
    <Modal title={`Historial — ${plano.id}`} onClose={onClose} width={540}>
      <p style={{fontSize:13,color:'var(--nd-ink-2)',marginBottom:16}}>{plano.titulo}</p>
      {revisiones.length === 0 ? (
        <p style={{color:'var(--nd-ink-3)',fontSize:13}}>Sin revisiones registradas.</p>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {revisiones.map(r => (
            <div key={r.id} style={{padding:'12px 14px',borderRadius:4,background:r.estado==='VIGENTE'?'rgba(74,92,63,0.06)':'var(--nd-bg)',border:`0.5px solid ${r.estado==='VIGENTE'?'rgba(74,92,63,0.2)':'var(--nd-border)'}`}}>
              {editando === r.id ? (
                // Modo edición
                <div>
                  <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:34,height:34,borderRadius:4,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--font-title)',fontWeight:700,fontSize:14,background:'var(--nd-ok)',color:'#fff'}}>{r.rev}</div>
                    <span style={{fontSize:12,color:'var(--nd-ink-3)'}}>Editando revisión {r.rev}</span>
                  </div>
                  <Input label="Observación" value={ed.observaciones} onChange={e=>setEd(s=>({...s,observaciones:e.target.value}))}/>
                  <Input label="Notas" value={ed.notas} onChange={e=>setEd(s=>({...s,notas:e.target.value}))}/>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 12px'}}>
                    <Input label="Fecha emisión" type="date" value={ed.emision} onChange={e=>setEd(s=>({...s,emision:e.target.value}))}/>
                    <SelectDocumenta value={ed.documentaPor} onChange={e=>setEd(s=>({...s,documentaPor:e.target.value}))} personas={personas}/>
                  </div>
                  <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
                    <Btn variant="secondary" onClick={()=>setEditando(null)}>Cancelar</Btn>
                    <Btn onClick={()=>guardarEdicion(r.id)}>Guardar</Btn>
                  </div>
                </div>
              ) : (
                // Modo vista
                <div style={{display:'flex',alignItems:'center',gap:12}}>
                  <div style={{width:38,height:38,borderRadius:4,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--font-title)',fontWeight:700,fontSize:15,background:r.estado==='VIGENTE'?'var(--nd-ok)':'#ccc',color:'#fff',flexShrink:0}}>{r.rev}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:13,fontWeight:600,color:'var(--nd-black)'}}>{r.observaciones || 'Sin observaciones'}</div>
                    {r.notas && <div style={{fontSize:12,color:'var(--nd-ink-2)',marginTop:2,fontStyle:'italic'}}>{r.notas}</div>}
                    <div style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:2}}>
                      Emisión: {fmtFecha(r.emision)} {r.documentaPor && `· ${r.documentaPor}`}
                    </div>
                  </div>
                  <span style={{fontSize:10,fontWeight:700,padding:'3px 9px',borderRadius:3,whiteSpace:'nowrap',
                    background:r.estado==='VIGENTE'?'rgba(74,92,63,0.12)':/RETIRAR/i.test(r.estado)?'rgba(220,38,38,0.10)':'rgba(0,0,0,0.05)',
                    color:r.estado==='VIGENTE'?'var(--nd-ok)':/RETIRAR/i.test(r.estado)?'var(--nd-danger-ink)':'#999'}}>{r.estado}</span>
                  {puedeEditar && <IconBtn icon={Edit2} title="Editar revisión" onClick={()=>empezarEdicion(r)}/>}
                  {puedeEditar && <IconBtn icon={Trash2} title="Borrar revisión" danger onClick={async()=>{const ok=await confirmar({titulo:'Eliminar revisión',peligro:true,textoOk:'Eliminar',mensaje:`Se va a borrar la revisión ${r.rev}. Si es la vigente, la anterior vuelve a quedar vigente.`}); if(ok) borrarRevision(r.id)}}/>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div style={{display:'flex',justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
      </div>
    </Modal>
  )
}

// ── Modal importar planos desde Excel ───────────────────────────────────────
// Espera el formato de la hoja "Documentos": ID, RUBRO, SUB RUBRO, TÍTULO DEL PLANO,
// ID2, ESCALA, ARCHIVO MADRE, STATUS, % AVANCE, FECHA NECESIDAD, REV, OBSERVACIONES,
// DOCUM, EMISIÓN, FORMATO, DIGITAL, ESTADO
function ModalImport({ proyectoId, importarPlanos, planosExistentes, onClose }) {
  const [parsed, setParsed] = useState(null)   // array de planos listos
  const [errores, setErrores] = useState([])
  const [importando, setImportando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [nombreHoja, setNombreHoja] = useState('')

  const procesar = (file) => {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const XLSX = await import('xlsx')   // ~400 kB: solo se descarga al importar
        const wb = XLSX.read(e.target.result, { type: 'array' })
        // Buscar la hoja "Documentos" o la primera
        const hoja = wb.SheetNames.find(n => /document/i.test(n)) || wb.SheetNames[0]
        setNombreHoja(hoja)
        const ws = wb.Sheets[hoja]
        const filas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })

        // Encontrar la fila de encabezados (la que tiene "ID" y "RUBRO")
        let headerIdx = -1
        for (let i = 0; i < Math.min(filas.length, 20); i++) {
          const fila = filas[i].map(c => String(c).toUpperCase().trim())
          if (fila.includes('ID') && fila.some(c => c.includes('RUBRO'))) { headerIdx = i; break }
        }
        if (headerIdx === -1) { setErrores(['No se encontró la fila de encabezados con ID y RUBRO']); return }

        const headers = filas[headerIdx].map(c => String(c).toUpperCase().trim())
        const col = (nombre) => headers.findIndex(h => h.includes(nombre))
        const cID = col('ID'), cRubro = col('RUBRO'), cSub = col('SUB RUBRO'),
              cTitulo = col('TÍTULO') >= 0 ? col('TÍTULO') : col('TITULO'),
              cEscala = col('ESCALA'), cArchivo = col('ARCHIVO'), cStatus = col('STATUS'),
              cAvance = headers.findIndex(h => h.includes('AVANCE')), cRev = headers.findIndex(h=>h==='REV'),
              cObs = col('OBSERVAC'), cDocum = col('DOCUM'), cFormato = col('FORMATO'),
              cDigital = col('DIGITAL'), cEstado = headers.lastIndexOf('ESTADO')

        const out = []
        const errs = []
        const idsVistos = new Set(planosExistentes.map(p => p.id))

        for (let i = headerIdx + 1; i < filas.length; i++) {
          const fila = filas[i]
          const idRaw = String(fila[cID] || '').trim()
          if (!idRaw || !/^\d+-/.test(idRaw)) continue   // saltar vacías/separadores; debe empezar con "10-"

          // ID viene como "10-ARQ-PA-05-00" → separar rev (último bloque)
          const partes = idRaw.split('-')
          if (partes.length < 4) { errs.push(`Fila ${i+1}: ID inválido "${idRaw}"`); continue }
          const rev = partes[partes.length - 1]
          const idSinRev = partes.slice(0, -1).join('-')
          const subrubroCod = partes[partes.length - 2]
          const codObra = partes[0]

          if (idsVistos.has(idSinRev)) continue  // ya existe, no duplicar
          idsVistos.add(idSinRev)

          const rubro = String(fila[cRubro] || '').trim()
          const avanceRaw = fila[cAvance]
          let avance = 0
          if (typeof avanceRaw === 'number') avance = Math.round(avanceRaw <= 1 ? avanceRaw * 100 : avanceRaw)
          else avance = parseInt(String(avanceRaw).replace('%','')) || 0

          out.push({
            id: idSinRev,
            proyectoId,
            codObra,
            rubro,
            subrubro: String(fila[cSub] || '').trim(),
            subrubroCod,
            numero: partes[partes.length - 3] || '',
            titulo: String(fila[cTitulo] || '').trim(),
            escala: String(fila[cEscala] || '').trim(),
            archivoMadre: String(fila[cArchivo] || '').trim(),
            status: String(fila[cStatus] || 'En Elaboracion').trim(),
            avance,
            formato: String(fila[cFormato] || 'A2').trim(),
            digital: String(fila[cDigital] || 'ONEDRIVE').trim(),
            documentaPor: String(fila[cDocum] || '').trim(),
            revActual: rev,
            observaciones: String(fila[cObs] || 'EMISION INICIAL').trim(),
            estado: (String(fila[cEstado] || 'VIGENTE').trim().toUpperCase().includes('VIGENTE')) ? 'VIGENTE' : 'SUPERADO',
          })
        }
        setParsed(out)
        setErrores(errs)
      } catch (err) {
        setErrores(['Error leyendo el archivo: ' + err.message])
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const confirmar = async () => {
    setImportando(true)
    const res = await importarPlanos(parsed)
    setResultado(res)
    setImportando(false)
  }

  return (
    <Modal title="Importar planos desde Excel" onClose={onClose} width={560}>
      {!parsed && !resultado && (
        <>
          <p style={{fontSize:13,color:'var(--nd-ink-2)',marginBottom:16,lineHeight:1.5}}>
            Subí el Excel de control documental. Se lee la hoja <strong>Documentos</strong> y se cargan los planos al proyecto activo. Los que ya existen no se duplican.
          </p>
          <label style={{display:'block',border:'1.5px dashed var(--nd-border2)',borderRadius:4,padding:'32px',textAlign:'center',cursor:'pointer',background:'var(--nd-bg)'}}>
            <Upload size={24} color="var(--nd-mid)" style={{marginBottom:8}}/>
            <div style={{fontSize:13,color:'var(--nd-ink-2)',fontWeight:600}}>Elegir archivo .xlsx</div>
            <input type="file" accept=".xlsx,.xls" style={{display:'none'}} onChange={e => e.target.files[0] && procesar(e.target.files[0])}/>
          </label>
        </>
      )}

      {parsed && !resultado && (
        <>
          <div style={{background:'rgba(74,92,63,0.06)',borderRadius:4,padding:'12px 14px',marginBottom:14}}>
            <p style={{fontSize:13,color:'var(--nd-ok)',fontWeight:600}}>{parsed.length} planos listos para importar</p>
            <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:2}}>Hoja leída: {nombreHoja}</p>
          </div>
          {errores.length > 0 && (
            <div style={{background:'rgba(220,38,38,0.06)',borderRadius:4,padding:'10px 14px',marginBottom:14,maxHeight:120,overflowY:'auto'}}>
              <p style={{fontSize:12,color:'var(--nd-danger-ink)',fontWeight:600,marginBottom:4}}>{errores.length} avisos:</p>
              {errores.slice(0,8).map((e,i) => <p key={i} style={{fontSize:11,color:'var(--nd-ink-3)'}}>{e}</p>)}
            </div>
          )}
          <div style={{maxHeight:200,overflowY:'auto',border:'0.5px solid var(--nd-border)',borderRadius:4,marginBottom:14}}>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:11.5}}>
              <tbody>
                {parsed.slice(0,50).map((p,i) => (
                  <tr key={i} style={{borderTop:i?'0.5px solid var(--nd-border)':'none'}}>
                    <td style={{padding:'5px 8px',fontFamily:'var(--font-mono)',color:'var(--nd-ink-2)'}}>{p.id}</td>
                    <td style={{padding:'5px 8px',color:'var(--nd-ink-3)'}}>{p.titulo}</td>
                    <td style={{padding:'5px 8px',textAlign:'right',color:'var(--nd-ok)',fontWeight:700}}>{p.avance}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.length > 50 && <p style={{fontSize:11,color:'var(--nd-ink-3)',marginBottom:14}}>...y {parsed.length-50} más</p>}
          <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
            <Btn variant="secondary" onClick={()=>{setParsed(null);setErrores([])}}>Volver</Btn>
            <Btn onClick={confirmar} disabled={importando}>{importando ? 'Importando...' : `Importar ${parsed.length} planos`}</Btn>
          </div>
        </>
      )}

      {resultado && (
        <div style={{textAlign:'center',padding:'20px 0'}}>
          <div style={{width:56,height:56,borderRadius:4,background:'rgba(74,92,63,0.12)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 14px'}}>
            <Upload size={26} color="var(--nd-ok)"/>
          </div>
          <p style={{fontFamily:'var(--font-title)',fontSize:18,fontWeight:700,marginBottom:6}}>Importación completa</p>
          <p style={{fontSize:13,color:'var(--nd-ink-2)'}}>{resultado.creados} planos creados{resultado.errores > 0 && `, ${resultado.errores} con error`}</p>
          <Btn onClick={onClose} style={{marginTop:18}}>Listo</Btn>
        </div>
      )}
    </Modal>
  )
}

// Select de "Documenta" que conserva el valor actual aunque la persona ya no esté
// en la lista (evita que un plano con documentaPor existente aparezca como vacío).
function SelectDocumenta({ value, onChange, personas }) {
  const existe = !value || personas.some(p => p.iniciales === value)
  return (
    <Select label="Documenta" value={value} onChange={onChange}>
      <option value="">— Nadie —</option>
      {personas.map(p => <option key={p.id} value={p.iniciales}>{p.iniciales} · {p.nombre}</option>)}
      {!existe && <option value={value}>{value} · (sin asignar en lista)</option>}
    </Select>
  )
}

// ── Modal de edición masiva ─────────────────────────────────────────────────
// Cambia campos en varios planos a la vez. Cada campo tiene un check "cambiar":
// solo se aplican los campos activados (los demás quedan intactos en cada plano).
function ModalMasivo({ planos, personas, onClose, onAplicar }) {
  const { notificar } = useStore()
  // Cada campo arranca vacío = "no cambiar". Solo se aplican los que tengan valor.
  const [status, setStatus] = useState('')
  const [doc, setDoc] = useState('')
  const [avance, setAvance] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [estado, setEstado] = useState('')
  const [escala, setEscala] = useState('')
  const [formato, setFormato] = useState('')

  const aplicar = () => {
    const cambios = {}
    if (status) cambios.status = status
    if (doc) cambios.documentaPor = doc === '__nadie__' ? '' : doc
    if (avance !== '') {
      cambios.avance = Math.max(0, Math.min(100, parseInt(avance)||0))
      cambios.fechaFin = cambios.avance >= 100 ? fechaLocal() : ''
    }
    if (fechaFin) cambios.fechaFin = fechaFin === '__borrar__' ? '' : fechaFin
    if (estado) cambios.estado = estado
    if (escala) cambios.escala = escala
    if (formato) cambios.formato = formato
    if (Object.keys(cambios).length === 0) { notificar('Completá al menos un campo para cambiar.'); return }
    onAplicar(cambios)
  }

  const fila = { display:'flex', alignItems:'center', gap:10, marginBottom:12 }
  const lbl = { fontSize:13, fontWeight:600, color:'var(--nd-black)', width:100, flexShrink:0 }
  const inp = { flex:1, height:34, padding:'0 10px', border:'0.5px solid var(--nd-border2)', borderRadius:3, fontSize:13, fontFamily:'var(--font-body)' }

  return (
    <Modal title={`Editar ${planos.length} planos`} onClose={onClose} width={480}>
      <p style={{fontSize:12.5,color:'var(--nd-ink-3)',marginBottom:16,lineHeight:1.5}}>
        Completá solo lo que quieras cambiar. Los campos que dejes vacíos quedan como están en cada plano.
      </p>

      <div style={fila}>
        <span style={lbl}>Status</span>
        <select value={status} onChange={e=>setStatus(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          {STATUS_PLANO.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div style={fila}>
        <span style={lbl}>Documenta</span>
        <select value={doc} onChange={e=>setDoc(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          <option value="__nadie__">— Nadie —</option>
          {personas.map(p => <option key={p.id} value={p.iniciales}>{p.iniciales} · {p.nombre}</option>)}
        </select>
      </div>

      <div style={fila}>
        <span style={lbl}>Avance %</span>
        <input type="number" min="0" max="100" value={avance} onChange={e=>setAvance(e.target.value)} placeholder="Sin cambiar" style={inp}/>
      </div>

      <div style={fila}>
        <span style={lbl}>Terminado</span>
        <input type="date" value={fechaFin==='__borrar__'?'':fechaFin} onChange={e=>setFechaFin(e.target.value)} style={inp}/>
        {fechaFin && fechaFin!=='__borrar__'
          ? <button onClick={()=>setFechaFin('')} title="Sin cambiar" style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-ink-3)',fontSize:11,flexShrink:0}}>limpiar</button>
          : <button onClick={()=>setFechaFin('__borrar__')} title="Borrar la fecha en todos" style={{background:'none',border:'none',cursor:'pointer',color:fechaFin==='__borrar__'?'var(--nd-danger-ink)':'#aaa',fontSize:11,flexShrink:0,fontWeight:fechaFin==='__borrar__'?700:400}}>borrar</button>}
      </div>

      <div style={fila}>
        <span style={lbl}>Estado</span>
        <select value={estado} onChange={e=>setEstado(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          <option value="VIGENTE">VIGENTE</option>
          <option value="SUPERADO">SUPERADO</option>
          <option value="SUPERADO A RETIRAR">SUPERADO A RETIRAR</option>
          <option value="ANULADO">ANULADO</option>
        </select>
      </div>

      <div style={fila}>
        <span style={lbl}>Escala</span>
        <input value={escala} onChange={e=>setEscala(e.target.value)} placeholder="Sin cambiar (ej: 1:50)" style={inp}/>
      </div>

      <div style={fila}>
        <span style={lbl}>Formato</span>
        <select value={formato} onChange={e=>setFormato(e.target.value)} style={inp}>
          <option value="">— Sin cambiar —</option>
          {['A0','A1','A2','A3','A4'].map(f => <option key={f}>{f}</option>)}
        </select>
      </div>

      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="amber" onClick={aplicar}>Aplicar a {planos.length} planos</Btn>
      </div>
    </Modal>
  )
}
// ── Modal de alta en rango ──────────────────────────────────────────────────
// Genera planos obra-RUBRO-SUB-NN de "desde" a "hasta" de una sola vez.
// Reusa el patrón de subrubros de ModalPlano (elegir o crear inline).
function ModalRango({ proyectoId, personas, onClose, onCrear }) {
  const { subrubrosDe, agregarSubrubro, planos, rubrosCompletos } = useProdStore()
  const { notificar } = useStore()
  const codObraDef = useStore(st => st.proyectos.find(p => p.id === proyectoId)?.codigo) || '10'
  const [f, setF] = useState({
    codObra: codObraDef, rubro: '', subrubro: '', subrubroCod: '',
    desde: '1', hasta: '5', tituloBase: '', numerarTitulo: true,
    escala: '1:50', formato: 'A2', status: 'En Elaboracion', avance: 0, documentaPor: '',
  })
  const set = (k, v) => setF(s => ({ ...s, [k]: v }))
  const subrubrosDisp = f.rubro ? subrubrosDe(f.rubro) : []

  const [addSub, setAddSub] = useState(false)
  const [nuevoDesc, setNuevoDesc] = useState('')
  const [nuevoCod, setNuevoCod] = useState('')

  const elegirRubro = (r) => setF(s => ({ ...s, rubro: r, subrubro: '', subrubroCod: '' }))
  const elegirSubrubro = (cod) => {
    const sr = subrubrosDisp.find(s => s.cod === cod)
    if (sr) setF(s => ({ ...s, subrubroCod: sr.cod, subrubro: sr.desc }))
  }
  const guardarSubrubroNuevo = async () => {
    if (!nuevoDesc || !nuevoCod) { notificar('Completá descripción y código del subrubro.'); return }
    await agregarSubrubro(f.rubro, nuevoDesc, nuevoCod)
    setF(s => ({ ...s, subrubroCod: nuevoCod.toUpperCase(), subrubro: nuevoDesc }))
    setAddSub(false); setNuevoDesc(''); setNuevoCod('')
  }

  // Preview de IDs a generar, marcando cuáles ya existen (se saltearían)
  const preview = useMemo(() => {
    const d = parseInt(f.desde, 10), h = parseInt(f.hasta, 10)
    if (!f.rubro || !f.subrubroCod || isNaN(d) || isNaN(h) || h < d) return null
    if (h - d > 199) return { error: 'Máximo 200 planos por rango.' }
    const rubroCorto = f.rubro.replace(/^\d+-/, '')
    const firma = (id) => {
      const parts = (id||'').split('-'); if (parts.length < 4) return id
      const [o,r,a,b] = parts; const aN=/^\d+$/.test(a), bN=/^\d+$/.test(b)
      const sub = aN&&!bN ? b : a, num = aN&&!bN ? a : b
      return `${o}-${r}-${sub}-${parseInt(num,10)}`
    }
    const existentes = new Set(planos.map(p => firma(p.id)))
    const items = []
    for (let n = d; n <= h; n++) {
      const num = String(n).padStart(2,'0')
      const id = `${f.codObra}-${rubroCorto}-${f.subrubroCod}-${num}`
      items.push({ id, existe: existentes.has(firma(id)) })
    }
    return { items, nuevos: items.filter(i=>!i.existe).length, chocan: items.filter(i=>i.existe).length }
  }, [f.desde, f.hasta, f.rubro, f.subrubroCod, f.codObra, planos])

  const crear = () => {
    if (!f.rubro || !f.subrubroCod) { notificar('Elegí rubro y subrubro.'); return }
    if (!preview || preview.error) { notificar(preview?.error || 'Revisá el rango.'); return }
    if (preview.nuevos === 0) { notificar('Todos los planos de ese rango ya existen.'); return }
    onCrear({ ...f, proyectoId })
  }

  return (
    <Modal title="Alta de planos en rango" onClose={onClose} width={560}>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Código de obra" value={f.codObra} onChange={e=>set('codObra',e.target.value)}/>
        <Select label="Rubro" value={f.rubro} onChange={e=>elegirRubro(e.target.value)}>
          <option value="">— Elegir —</option>
          {rubrosCompletos().map(r => <option key={r.cod} value={r.cod}>{r.cod} · {r.nombre}</option>)}
        </Select>
      </div>

      {!addSub ? (
        <div style={{display:'flex',gap:8,alignItems:'flex-end'}}>
          <div style={{flex:1}}>
            <Select label="Subrubro" value={f.subrubroCod} onChange={e=>elegirSubrubro(e.target.value)} disabled={!f.rubro}>
              <option value="">{f.rubro ? '— Elegir —' : 'Elegí un rubro primero'}</option>
              {subrubrosDisp.map(s => <option key={s.cod} value={s.cod}>{s.cod} · {s.desc}</option>)}
            </Select>
          </div>
          {f.rubro && <Btn variant="secondary" style={{marginBottom:14}} onClick={()=>setAddSub(true)}><Plus size={14}/></Btn>}
        </div>
      ) : (
        <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'12px 14px',marginBottom:14}}>
          <p style={{fontSize:12,fontWeight:600,color:'var(--nd-ink-2)',marginBottom:8}}>Nuevo subrubro para {f.rubro}</p>
          <div style={{display:'grid',gridTemplateColumns:'2fr 1fr',gap:'0 10px'}}>
            <Input label="Descripción" value={nuevoDesc} onChange={e=>setNuevoDesc(e.target.value.toUpperCase())} placeholder="Ej: PLANTAS ARQUITECTURA"/>
            <Input label="Código" value={nuevoCod} onChange={e=>setNuevoCod(e.target.value.toUpperCase())} placeholder="Ej: PA"/>
          </div>
          <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
            <Btn variant="secondary" onClick={()=>{setAddSub(false);setNuevoDesc('');setNuevoCod('')}}>Cancelar</Btn>
            <Btn onClick={guardarSubrubroNuevo}>Agregar</Btn>
          </div>
        </div>
      )}

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Desde N°" type="number" min="1" value={f.desde} onChange={e=>set('desde',e.target.value)}/>
        <Input label="Hasta N°" type="number" min="1" value={f.hasta} onChange={e=>set('hasta',e.target.value)}/>
      </div>

      <Input label="Título base (opcional)" value={f.tituloBase} onChange={e=>set('tituloBase',e.target.value)} placeholder="Ej: PLANTA GENERAL"/>
      <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13,color:'var(--nd-ink-2)',margin:'2px 0 12px',cursor:'pointer'}}>
        <input type="checkbox" checked={f.numerarTitulo} onChange={e=>set('numerarTitulo',e.target.checked)}/>
        Numerar el título (PLANTA GENERAL 01, 02, 03…)
      </label>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0 14px'}}>
        <Input label="Escala" value={f.escala} onChange={e=>set('escala',e.target.value)}/>
        <Select label="Formato" value={f.formato} onChange={e=>set('formato',e.target.value)}>
          {FORMATOS.map(s => <option key={s}>{s}</option>)}
        </Select>
        <Select label="Status" value={f.status} onChange={e=>set('status',e.target.value)}>
          {STATUS_PLANO.map(s => <option key={s}>{s}</option>)}
        </Select>
        <SelectDocumenta value={f.documentaPor} onChange={e=>set('documentaPor',e.target.value)} personas={personas}/>
      </div>

      {/* Preview */}
      {preview && !preview.error && (
        <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'10px 12px',marginTop:6,fontSize:12.5,color:'var(--nd-ink-2)'}}>
          <div style={{marginBottom:6}}>
            <strong>{preview.nuevos}</strong> nuevo{preview.nuevos===1?'':'s'}
            {preview.chocan > 0 && <span style={{color:'var(--nd-amber-ink)'}}> · {preview.chocan} ya existe{preview.chocan===1?'':'n'} (se saltea{preview.chocan===1?'':'n'})</span>}
          </div>
          <div style={{display:'flex',flexWrap:'wrap',gap:4,maxHeight:90,overflow:'auto'}}>
            {preview.items.map(i => (
              <span key={i.id} style={{fontFamily:'var(--font-mono)',fontSize:11,padding:'2px 6px',borderRadius:4,
                background: i.existe ? 'rgba(255,110,66,0.12)' : 'rgba(61,101,123,0.10)',
                color: i.existe ? 'var(--nd-amber)' : 'var(--nd-blue)',
                textDecoration: i.existe ? 'line-through' : 'none'}}>{i.id}</span>
            ))}
          </div>
        </div>
      )}
      {preview?.error && <p style={{color:'var(--nd-danger)',fontSize:12.5,marginTop:6}}>{preview.error}</p>}

      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={crear} disabled={!preview || preview.error || preview.nuevos===0}>
          Crear {preview && !preview.error ? preview.nuevos : ''} plano{preview && preview.nuevos===1?'':'s'}
        </Btn>
      </div>
    </Modal>
  )
}

// ── Modal de emisión de revisión en masa ────────────────────────────────────
// Cada plano sube a SU propia próxima rev (revActual+1). Campos comunes opcionales.
function ModalRevMasiva({ planos, personas, onClose, onEmitir }) {
  const [emision, setEmision] = useState('')
  const [doc, setDoc] = useState('')
  const [notas, setNotas] = useState('')
  const filas = ordenarPlanos(planos).map(p => {
    const de = p.revActual || '00'
    const a = String((parseInt(de,10)||0)+1).padStart(2,'0')
    return { id: p.id, de, a }
  })
  return (
    <Modal title={`Emitir revisión — ${planos.length} plano${planos.length===1?'':'s'}`} onClose={onClose} width={480}>
      <p style={{fontSize:13,color:'var(--nd-ink-2)',marginBottom:12}}>
        Cada plano sube a su próxima revisión. La observación se completa automáticamente (EMISION INICIAL, PRIMERA EMISION…).
      </p>
      <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'8px 12px',marginBottom:14,maxHeight:150,overflow:'auto'}}>
        {filas.map(r => (
          <div key={r.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:12.5,padding:'3px 0'}}>
            <span style={{fontFamily:'var(--font-mono)',color:'var(--nd-ink-2)'}}>{r.id}</span>
            <span style={{fontWeight:600,color:'var(--nd-blue)'}}>{r.de} → {r.a}</span>
          </div>
        ))}
      </div>
      <Input label="Fecha de emisión (opcional)" type="date" value={emision} onChange={e=>setEmision(e.target.value)}/>
      <SelectDocumenta value={doc} onChange={e=>setDoc(e.target.value)} personas={personas}/>
      <Input label="Notas (opcional)" value={notas} onChange={e=>setNotas(e.target.value)}/>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="amber" onClick={() => onEmitir({ emision: emision || null, documentaPor: doc, notas })}>
          Emitir a {planos.length} plano{planos.length===1?'':'s'}
        </Btn>
      </div>
    </Modal>
  )
}

// ── MANTENIMIENTO (admin): todas las herramientas de uso esporádico en un solo lugar ──
function ModalMantenimiento({ proyectoId, onClose, herramientas: h, validarLote, aplicarLote, notificar, personas = [] }) {
  const proyecto = useStore(st => st.proyectos.find(p => p.id === proyectoId))
  const confirmarSync = useStore(st => st.confirmar)
  const [verUnaVez, setVerUnaVez] = useState(false)
  const [informe, setInforme] = useState(null)  // { avisos, noReconocidos, resumen } de la lectura de la carpeta
  const [leyendo, setLeyendo] = useState(false)
  const [documenta, setDocumenta] = useState('')
  const [lote, setLote] = useState(null)        // objeto leído del archivo
  const [check, setCheck] = useState(null)      // resultado de validarLote
  const [aplicando, setAplicando] = useState(false)
  const [progreso, setProgreso] = useState(0)
  // Revisión completa: exportar la lista → revisarla afuera → cargarla corregida
  const exportarPlanos = useProdStore(st => st.exportarPlanos)
  const planSincronizarPlanos = useProdStore(st => st.planSincronizarPlanos)
  const aplicarSincronizarPlanos = useProdStore(st => st.aplicarSincronizarPlanos)
  const [sync, setSync] = useState(null)          // plan de planSincronizarPlanos
  const [syncBorrar, setSyncBorrar] = useState(false)

  const exportar = () => {
    const data = exportarPlanos(proyectoId)
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `ND-Planos_${data.codObra}_${fechaLocal()}.json`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    notificar(`Se exportaron ${data.planos.length} planos con ${data.planos.reduce((n, p) => n + p.revisiones.length, 0)} revisiones.`, 'Exportar planos')
  }
  const leerRevisado = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const r = new FileReader()
    r.onload = () => {
      try {
        const data = JSON.parse(r.result)
        if (data.proyectoId && data.proyectoId !== proyectoId) { notificar(`El archivo es de otra obra (${data.proyectoId}). Cambiá la obra arriba y volvé a abrirlo.`, 'Cargar planos'); return }
        const plan = planSincronizarPlanos({ ...data, proyectoId })
        if (!plan.ok) { notificar(plan.error, 'Cargar planos'); return }
        setSync(plan); setSyncBorrar(false)
      } catch (err) { notificar('No se pudo leer el archivo (no es un JSON válido).', 'Cargar planos') }
    }
    r.readAsText(f, 'utf-8')
  }
  const aplicarSync = async () => {
    const r = sync.resumen
    const ok = await confirmarSync({ titulo: 'Cargar planos revisados', textoOk: 'Aplicar', peligro: syncBorrar && (r.revBorrar + r.bajas) > 0,
      mensaje: `Se van a aplicar los cambios del listado.${r.subrubros ? `\n\nSe dan de alta ${r.subrubros} subrubro(s) en el Maestro.` : ''}${syncBorrar && (r.revBorrar + r.bajas) ? `\n\nSe BORRAN ${r.revBorrar} revisión(es) y ${r.bajas} plano(s) (con sus impresiones).` : ''}\n\nNo cierres la pestaña hasta que termine.` })
    if (!ok) return
    setAplicando(true); setProgreso(0)
    let res
    try { res = await aplicarSincronizarPlanos(sync, { borrar: syncBorrar }, n => setProgreso(n)) }
    catch (e) { res = { errores: [`Se cortó la carga: ${e.message}. Lo aplicado queda guardado; exportá de nuevo para ver cómo quedó.`] } }
    setAplicando(false)
    let msg = res.hechas != null ? `Listo: ${res.hechas} cambio(s) aplicados.` : ''
    if (res.impSuperadas) msg += `\n\n${res.impSuperadas} impresión(es) pasaron a SUPERADO A RETIRAR.`
    if (res.errores?.length) msg += `\n\nErrores:\n${res.errores.slice(0, 10).join('\n')}`
    notificar(msg.trim(), 'Cargar planos')
    setSync(null)
  }

  const leerArchivo = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const r = new FileReader()
    r.onload = () => {
      try {
        const data = JSON.parse(r.result)
        const v = validarLote(data)
        if (!v.ok) { notificar(v.error, 'Lote'); return }
        if (data.proyectoId && data.proyectoId !== proyectoId) {
          notificar(`El lote es de otro proyecto (${data.proyectoId}). Cambiá el proyecto arriba y volvé a abrirlo.`, 'Lote'); return
        }
        setLote(data); setCheck(v)
      } catch (err) { notificar('No se pudo leer el archivo (no es un JSON válido).', 'Lote') }
    }
    r.readAsText(f, 'utf-8')
  }

  // Lee 03-PUBLICADOS con el selector de carpetas del navegador (Chrome/Edge).
  // Solo lee nombres y fecha de modificación; no abre ni sube ningún PDF.
  const leerCarpeta = async () => {
    if (!window.showDirectoryPicker) { notificar('Este navegador no permite leer carpetas. Usá Chrome o Edge.', 'Publicados'); return }
    let raiz
    try { raiz = await window.showDirectoryPicker({ mode: 'read', id: 'nd-publicados' }) }
    catch (err) { if (err?.name !== 'AbortError') notificar(`No se pudo abrir la carpeta: ${err?.message || err}`, 'Publicados'); return }   // AbortError = canceló
    setLeyendo(true)
    try {
      const archivos = []
      const ilegibles = []
      const recorrer = async (dir, ruta) => {
        for await (const [nombre, entrada] of dir.entries()) {
          const camino = ruta ? `${ruta}/${nombre}` : nombre
          if (entrada.kind === 'directory') { await recorrer(entrada, camino); continue }
          if (!/\.pdf$/i.test(nombre)) continue
          // Un archivo que no se deja leer (bloqueado, sin descargar de OneDrive) no corta toda la lectura
          try { const f = await entrada.getFile(); archivos.push({ path: camino, nombre, mtime: f.lastModified }) }
          catch (e) { ilegibles.push(camino) }
        }
      }
      await recorrer(raiz, '')
      if (!archivos.length) {
        notificar(`En «${raiz.name}» no hay ningún PDF que se pueda leer. Revisá que sea la carpeta 03-PUBLICADOS de la obra.`, 'Publicados'); return
      }
      const st = useProdStore.getState()
      // Código de obra = el del proyecto (10, 11…), no el id interno.
      const codObra = String(proyecto?.codigo || proyectoId.replace(/^p/, '')).padStart(2, '0')
      const r = armarLotePublicados({
        archivos, proyectoId, codObra,
        planos: st.planos.filter(p => p.proyectoId === proyectoId), revisiones: st.revisiones,
        rubros: st.rubrosCompletos(), subrubrosDe: st.subrubrosDe, documentaPor: documenta,
      })
      const v = validarLote(r.lote)
      if (!v.ok) { notificar(v.error, 'Publicados'); return }
      const avisos = [...r.avisos]
      if (ilegibles.length) avisos.push({ titulo: 'PDF que no se pudieron leer (se ignoraron)', items: ilegibles })
      if (!/publicad/i.test(raiz.name)) avisos.unshift({ titulo: `La carpeta elegida se llama «${raiz.name}», no 03-PUBLICADOS: revisá que sea la correcta`, items: [raiz.name] })
      setLote(r.lote); setCheck(v)
      setInforme({ avisos, noReconocidos: r.noReconocidos, resumen: r.resumen, carpeta: raiz.name })
    } catch (err) {
      notificar(`No se pudo leer la carpeta: ${err.message}`, 'Publicados')
    } finally { setLeyendo(false) }
  }

  const aplicar = async () => {
    setAplicando(true); setProgreso(0)
    let res
    try { res = await aplicarLote(lote, n => setProgreso(n)) }
    catch (e) { res = { error: `Se cortó la carga: ${e.message}. Lo que ya se aplicó queda guardado; volvé a leer la carpeta para ver qué falta.` } }
    setAplicando(false)
    let msg = res.error ? res.error : `Listo: ${res.hechas} acción(es) aplicadas.`
    if (res.impSuperadas) msg += `\n\n${res.impSuperadas} impresión(es) pasaron a SUPERADO A RETIRAR.`
    if (res.omitidas?.length) msg += `\n\nSe saltearon ${res.omitidas.length} (ya estaban o con error).`
    if (res.errores?.length) msg += `\n\nErrores:\n${res.errores.slice(0, 10).join('\n')}`
    notificar(msg, 'Lote')
    setLote(null); setCheck(null); setInforme(null)
  }

  const cuenta = (acc, tipo) => acc.filter(a => a.accion === tipo && a.ok).length
  const Fila = ({ titulo, texto, onClick, label }) => (
    <div style={{display:'flex',gap:14,alignItems:'center',padding:'12px 0',borderBottom:'0.5px solid var(--nd-border)'}}>
      <div style={{flex:1}}>
        <div style={{fontWeight:700,fontSize:13.5}}>{titulo}</div>
        <div style={{fontSize:12,color:'var(--nd-ink-3)',marginTop:2}}>{texto}</div>
      </div>
      <Btn variant="secondary" onClick={onClick}>{label}</Btn>
    </div>
  )

  return (
    <Modal title="Mantenimiento de planos" onClose={() => !aplicando && onClose()} width={640}>
      {/* Revisión completa del registro */}
      <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'14px 16px',marginBottom:14}}>
        <div style={{fontWeight:700,fontSize:13.5}}>Revisión completa del registro</div>
        <div style={{fontSize:12,color:'var(--nd-ink-3)',margin:'2px 0 10px'}}>1) Exportá la lista completa de planos de esta obra, con todas sus revisiones. 2) Se compara afuera con PUBLICADOS y PRESENTACIÓN y se corrige. 3) Cargá el archivo corregido: cada plano del archivo queda exactamente como dice (datos y revisiones); los que no vienen no se tocan. Antes de aplicar ves todo el listado.</div>
        {!sync && (
          <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
            <Btn variant="secondary" onClick={exportar}><FileText size={15}/>Exportar planos</Btn>
            <label className="nd-btn nd-btn-primary" style={{cursor:'pointer'}}>
              <Upload size={15}/>Cargar planos revisados
              <input type="file" accept=".json,application/json" onChange={leerRevisado} style={{display:'none'}} aria-label="Cargar planos revisados"/>
            </label>
          </div>
        )}
        {sync && (
          <>
            <div style={{display:'flex',gap:16,fontSize:13,margin:'4px 0 8px',flexWrap:'wrap'}}>
              <span><b>{sync.resumen.altas}</b> altas</span>
              <span><b>{sync.resumen.renombres}</b> renombres</span>
              <span><b>{sync.resumen.datos}</b> con datos corregidos</span>
              <span><b>{sync.resumen.revNuevas}</b> revisiones nuevas</span>
              <span><b>{sync.resumen.revCambios}</b> revisiones corregidas</span>
              <span style={{color: sync.resumen.revBorrar + sync.resumen.bajas ? 'var(--nd-amber-ink)' : 'var(--nd-ink-3)'}}><b>{sync.resumen.revBorrar}</b> revisiones y <b>{sync.resumen.bajas}</b> planos a borrar</span>
              {sync.resumen.subrubros > 0 && <span><b>{sync.resumen.subrubros}</b> subrubros nuevos en el Maestro</span>}
            </div>
            {sync.subrubrosNuevos?.length > 0 && (
              <div style={{fontSize:12,margin:'0 0 8px',padding:'6px 10px',background:'var(--nd-white)',border:'0.5px solid var(--nd-border)',borderRadius:3}}>
                <div style={{fontWeight:600,marginBottom:2}}>Se dan de alta en el Maestro antes de cargar los planos:</div>
                {sync.subrubrosNuevos.map((s, j) => (
                  <div key={j} style={{display:'flex',gap:10,padding:'2px 0',background: j % 2 ? 'rgba(28,38,40,0.045)' : 'transparent'}}>
                    <span style={{fontFamily:'var(--font-mono)',minWidth:150}}>{s.rubro} · {s.cod}</span>
                    <span style={{color:'var(--nd-ink-2)'}}>{s.desc}</span>
                  </div>
                ))}
              </div>
            )}
            {sync.errores.length > 0 && (
              <details open style={{marginBottom:8,fontSize:12}}>
                <summary style={{cursor:'pointer',color:'var(--nd-amber-ink)',fontWeight:600}}>{sync.errores.length} renglón(es) con error (no se cargan)</summary>
                <div style={{maxHeight:110,overflowY:'auto',fontFamily:'var(--font-mono)',fontSize:11,padding:'4px 0 4px 14px'}}>{sync.errores.map((t, j) => <div key={j}>{t}</div>)}</div>
              </details>
            )}
            {sync.planes.length + sync.bajas.length + (sync.subrubrosNuevos?.length || 0) === 0 && <p style={{fontSize:12.5,color:'var(--nd-ink-2)',margin:'4px 0 10px'}}>No hay nada para cargar: el registro ya coincide con el archivo.</p>}
            <div style={{maxHeight:260,overflowY:'auto',display:sync.planes.length + sync.bajas.length ? 'block' : 'none',border:'0.5px solid var(--nd-border)',borderRadius:3,background:'var(--nd-white)',marginBottom:10}}>
              {sync.planes.map((pl, i) => {
                const det = []
                if (pl.alta) det.push(`Alta con Rev ${pl.revsNuevas.map(r => r.rev).join(', ')}`)
                if (pl.renombre) det.push(`Renombra ${pl.renombre.de}`)
                Object.entries(pl.campos).forEach(([k, v]) => det.push(`${k}: ${v.antes === '' ? '—' : v.antes} → ${v.despues === '' ? '—' : v.despues}`))
                if (!pl.alta && pl.revsNuevas.length) det.push(`+ Rev ${pl.revsNuevas.map(r => `${r.rev}${r.emision ? ` (${r.emision})` : ''}`).join(', ')}`)
                pl.revsCambio.forEach(rc => det.push(`Rev ${rc.rev}: ${Object.entries(rc.cambios).map(([k, v]) => `${k} ${v.antes || '—'} → ${v.despues || '—'}`).join(' · ')}`))
                if (pl.revsBorrar.length) det.push(`${syncBorrar ? 'Borra' : 'Sobra (no se borra)'} Rev ${pl.revsBorrar.map(b => b.rev).join(', ')}`)
                return (
                  <div key={i} style={{display:'flex',gap:10,fontSize:12,padding:'4px 10px',borderBottom:'0.5px solid var(--nd-border)',background: i % 2 ? 'rgba(28,38,40,0.045)' : 'transparent'}}>
                    <span style={{fontFamily:'var(--font-mono)',minWidth:150}}>{pl.planoId}</span>
                    <span style={{color:'var(--nd-ink-2)'}}>{det.join(' · ')}</span>
                  </div>
                )
              })}
              {sync.bajas.map((id, i) => (
                <div key={`b${i}`} style={{display:'flex',gap:10,fontSize:12,padding:'4px 10px',borderBottom:'0.5px solid var(--nd-border)',color:'var(--nd-amber-ink)'}}>
                  <span style={{fontFamily:'var(--font-mono)',minWidth:150}}>{id}</span>
                  <span>{syncBorrar ? 'Se borra el plano (con revisiones e impresiones)' : 'Baja (no se borra si no tildás abajo)'}</span>
                </div>
              ))}
            </div>
            {(sync.resumen.revBorrar + sync.resumen.bajas) > 0 && (
              <label style={{display:'flex',gap:8,alignItems:'center',fontSize:12.5,marginBottom:10}}>
                <input type="checkbox" checked={syncBorrar} onChange={e => setSyncBorrar(e.target.checked)}/>
                También borrar las {sync.resumen.revBorrar} revisiones que sobran y los {sync.resumen.bajas} planos de baja
              </label>
            )}
            <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
              <Btn variant="secondary" onClick={() => setSync(null)} disabled={aplicando}>Cancelar</Btn>
              <Btn variant="amber" onClick={aplicarSync} disabled={aplicando || sync.planes.length + (syncBorrar ? sync.bajas.length : 0) + (sync.subrubrosNuevos?.length || 0) === 0}>
                {aplicando ? `Aplicando… ${progreso}` : 'Aplicar'}
              </Btn>
            </div>
          </>
        )}
      </div>

      {/* Lote */}
      <div style={{background:'var(--nd-bg)',borderRadius:4,padding:'14px 16px',marginBottom:14}}>
        <div style={{fontWeight:700,fontSize:13.5}}>Cargar emisiones desde 03-PUBLICADOS</div>
        <div style={{fontSize:12,color:'var(--nd-ink-3)',margin:'2px 0 10px'}}>Elegí la carpeta <code>03-PUBLICADOS</code>: se leen los PDF vigentes y los Superados, y la fecha de emisión es la de modificación del archivo. Antes de aplicar ves todo en el listado. Las copias impresas vigentes de revisiones anteriores pasan a “Superado a retirar”.</div>
        {!check && (
          <>
            <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:10,flexWrap:'wrap'}}>
              <Btn onClick={leerCarpeta} disabled={leyendo}><FolderOpen size={15}/>{leyendo ? 'Leyendo carpeta…' : 'Leer carpeta de publicados'}</Btn>
              <select value={documenta} onChange={e=>setDocumenta(e.target.value)} className="nd-input nd-input-sm" style={{width:'auto'}} aria-label="Documenta" title="Quién documenta las altas y las revisiones nuevas. Sin asignar: cada revisión nueva hereda el del plano.">
                <option value="">Documenta: el del plano</option>
                {personas.map(p => <option key={p.id} value={p.iniciales}>Documenta: {p.iniciales}</option>)}
              </select>
            </div>
            <div style={{fontSize:11.5,color:'var(--nd-ink-3)'}}>O cargá un archivo <code>ND-LoteCarga_*.json</code>: <input type="file" accept=".json,application/json" onChange={leerArchivo}/></div>
          </>
        )}
        {check && (
          <>
            <div style={{display:'flex',gap:16,fontSize:13,margin:'4px 0 8px',flexWrap:'wrap'}}>
              <span><b>{cuenta(check.acciones,'alta')}</b> altas</span>
              <span><b>{cuenta(check.acciones,'emitir')}</b> revisiones nuevas</span>
              <span><b>{cuenta(check.acciones,'fecha')}</b> fechas</span>
              <span style={{color: check.acciones.some(a=>!a.ok) ? 'var(--nd-amber-ink)' : '#999'}}><b>{check.acciones.filter(a=>!a.ok).length}</b> se saltean</span>
            </div>
            {check.acciones.length === 0 && <p style={{fontSize:12.5,color:'var(--nd-ink-2)',margin:'4px 0 10px'}}>No hay nada para cargar: el registro ya coincide con lo leído.</p>}
            <div style={{maxHeight:220,overflowY:'auto',display:check.acciones.length?'block':'none',border:'0.5px solid var(--nd-border)',borderRadius:3,background:'var(--nd-white)',marginBottom:10}}>
              {check.acciones.map((a, i) => (
                <div key={i} style={{display:'flex',gap:10,fontSize:12,padding:'4px 10px',borderBottom:'0.5px solid var(--nd-border)',color: a.ok ? 'var(--nd-black)' : 'var(--nd-amber-ink)'}}>
                  <span style={{fontFamily:'var(--font-mono)',minWidth:150}}>{a.planoId}</span>
                  <span style={{minWidth:70}}>{a.accion === 'alta' ? 'Alta' : a.accion === 'emitir' ? 'Emitir' : 'Fecha'}</span>
                  <span style={{minWidth:60}}>Rev {a.rev}</span>
                  <span style={{minWidth:80}}>{a.fecha}</span>
                  <span style={{color:'var(--nd-ink-3)'}}>{a.ok ? '' : a.error}</span>
                </div>
              ))}
            </div>
            {informe && (
              <div style={{fontSize:12,color:'var(--nd-ink-2)',marginBottom:10}}>
                <div style={{marginBottom:6}}>Carpeta «{informe.carpeta}»: {informe.resumen.pdfVigentes} PDF vigentes y {informe.resumen.pdfSuperados} superados leídos · {informe.resumen.planos} planos reconocidos.</div>
                {informe.avisos.map((a, i) => (
                  <details key={i} style={{marginBottom:4}}>
                    <summary style={{cursor:'pointer',color:'var(--nd-amber-ink)',fontWeight:600}}>{a.titulo} ({a.items.length})</summary>
                    <div style={{maxHeight:110,overflowY:'auto',fontFamily:'var(--font-mono)',fontSize:11,padding:'4px 0 4px 14px'}}>{a.items.map((t, j) => <div key={j}>{t}</div>)}</div>
                  </details>
                ))}
                {informe.noReconocidos.length > 0 && (
                  <details>
                    <summary style={{cursor:'pointer',color:'var(--nd-ink-3)',fontWeight:600}}>{informe.noReconocidos.length} PDF vigentes con nombre no estándar (no se cargan)</summary>
                    <div style={{maxHeight:110,overflowY:'auto',fontFamily:'var(--font-mono)',fontSize:11,padding:'4px 0 4px 14px'}}>{informe.noReconocidos.map((t, j) => <div key={j}>{t}</div>)}</div>
                  </details>
                )}
              </div>
            )}
            <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
              <Btn variant="secondary" onClick={() => { setLote(null); setCheck(null); setInforme(null) }} disabled={aplicando}>Cancelar</Btn>
              <Btn variant="amber" onClick={aplicar} disabled={aplicando || !check.acciones.some(a => a.ok)}>
                {aplicando ? `Aplicando… ${progreso}` : `Aplicar ${check.acciones.filter(a => a.ok).length}`}
              </Btn>
            </div>
          </>
        )}
      </div>

      <Fila titulo="Arreglar IDs" texto="Corrige códigos con número y subrubro invertidos (10-ELE-01-IT → 10-ELE-IT-01), arrastrando revisiones e impresiones." onClick={h.arreglarIds} label="Revisar"/>
      <Fila titulo="Corregir subrubro y número" texto="Copia el subrubro y el número desde el código del plano cuando quedaron cruzados (ej. “05” / “CC”). No renombra nada." onClick={h.corregirCampos} label="Revisar"/>
      <Fila titulo="Sincronizar con revisión vigente" texto="Si un plano muestra una rev o un ‘documenta’ distinto a su revisión vigente, lo corrige." onClick={h.resincronizar} label="Revisar"/>

      <button onClick={() => setVerUnaVez(v => !v)} aria-expanded={verUnaVez} style={{display:'flex',alignItems:'center',gap:6,background:'none',border:'none',cursor:'pointer',color:'var(--nd-ink-3)',fontSize:12,padding:'12px 0 4px'}}>
        {verUnaVez ? <ChevronDown size={13}/> : <ChevronRight size={13}/>} Herramientas de uso único (ya aplicadas)
      </button>
      {verUnaVez && <>
        <Fila titulo="Importar planos desde Excel" texto="Carga inicial del registro de planos desde el Excel viejo." onClick={h.importar} label="Abrir"/>
        <Fila titulo="Reconstruir revisiones" texto="Genera las revisiones anteriores de planos que venían del Excel sin historial." onClick={h.reconstruirRevs} label="Ejecutar"/>
        <Fila titulo="Ordenar personas" texto="Deja la lista de ‘Documenta’ con las personas de la lista base y unifica siglas sueltas (AP → A.P)." onClick={h.ordenarPersonas} label="Ejecutar"/>
      </>}
    </Modal>
  )
}
