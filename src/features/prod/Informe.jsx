import React, { useState, useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, Card, Btn, Input, Select, Modal, MetricCard } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { fechaLocal } from '../../utils'
import { FileDown, Plus, Edit2, Trash2, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react'

// Período por defecto: el mes calendario anterior
function mesAnterior() {
  const h = new Date()
  const ini = new Date(h.getFullYear(), h.getMonth() - 1, 1)
  const fin = new Date(h.getFullYear(), h.getMonth(), 0)
  return { desde: fechaLocal(ini), hasta: fechaLocal(fin) }
}
function mesActual() {
  const h = new Date()
  return { desde: fechaLocal(new Date(h.getFullYear(), h.getMonth(), 1)), hasta: fechaLocal(new Date(h.getFullYear(), h.getMonth() + 1, 0)) }
}
const fmtCorta = (f) => f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(2, 4)}` : '—'

// Nombre del archivo: un mes completo → AAAA-MM; si no, desde_hasta
function nombreArchivo(desde, hasta) {
  const [y, m] = desde.split('-').map(Number)
  const finMes = fechaLocal(new Date(y, m, 0))
  const mesCompleto = desde.endsWith('-01') && hasta === finMes
  return `ND-ExportOT_${mesCompleto ? desde.slice(0, 7) : `${desde}_a_${hasta}`}.json`
}

export function ProdInforme() {
  const { usuarioActual, proyectos, registros, confirmar, notificar } = useStore()
  const {
    initProd, planos, revisiones, tareas, actividad, avance, restricciones, snapshots,
    armarExportInforme, guardarSnapshot,
    crearRestriccion, actualizarRestriccion, borrarRestriccion,
  } = useProdStore()

  useEffect(() => { initProd() }, [])

  const isAdmin = usuarioActual?.rol === 'admin'
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol) || isAdmin

  const [periodo, setPeriodo] = useState(mesAnterior)
  const [exportando, setExportando] = useState(false)
  const [filtroObra, setFiltroObra] = useState('')
  const [verCerradas, setVerCerradas] = useState(false)
  const [modalR, setModalR] = useState(null)   // null | {} nueva | restricción a editar

  const periodoValido = !!periodo.desde && !!periodo.hasta && periodo.desde <= periodo.hasta

  // Vista previa: se recalcula con cualquier cambio de datos o de período
  const preview = useMemo(() => {
    if (!periodoValido) return null
    try { return armarExportInforme(periodo) } catch (e) { console.error(e); return null }
  }, [periodo, periodoValido, planos, revisiones, tareas, actividad, avance, restricciones, snapshots, registros])

  const nombreObra = (id) => {
    const p = proyectos.find(x => x.id === id)
    return p ? `${p.codigo || ''} ${p.nombre || ''}`.trim() : id
  }

  const exportar = async () => {
    if (!preview) return
    setExportando(true)
    try {
      // La foto del avance se fecha con "hasta", pero nunca con una fecha futura
      const hoyStr = fechaLocal()
      const fechaFoto = periodo.hasta > hoyStr ? hoyStr : periodo.hasta
      for (const a of preview.avance) await guardarSnapshot(a.proyectoId, fechaFoto)
      const data = { ...preview, meta: { ...preview.meta, foto_guardada_con_fecha: fechaFoto } }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = nombreArchivo(periodo.desde, periodo.hasta)
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    } catch (e) {
      notificar(`No se pudo exportar: ${e?.message || e}`, 'Error')
    } finally {
      setExportando(false)
    }
  }

  const listaR = useMemo(() => restricciones
    .filter(r => (!filtroObra || r.proyectoId === filtroObra) && (verCerradas || r.estado !== 'cerrada'))
    .sort((a, b) => (a.estado === b.estado ? 0 : a.estado === 'abierta' ? -1 : 1)
      || (a.proyectoId || '').localeCompare(b.proyectoId || '')
      || (a.codigo || '').localeCompare(b.codigo || ''))
  , [restricciones, filtroObra, verCerradas])

  const hoyStr = fechaLocal()
  const emitidos = preview?.documentos.emitidos || []
  const nIniciales = emitidos.filter(e => e.tipo === 'emision_inicial').length

  return (
    <Layout><PageWrap>
      <Topbar title="Informe mensual" subtitle="Export para el reporte de Oficina Técnica · Restricciones"/>

      {/* ── PERÍODO Y EXPORT ── */}
      <Card style={{padding:'18px 20px',marginBottom:16}}>
        <div style={{display:'flex',gap:12,alignItems:'flex-end',flexWrap:'wrap'}}>
          <div style={{width:170}}><Input label="Desde" type="date" value={periodo.desde} onChange={e => setPeriodo(p => ({ ...p, desde: e.target.value }))}/></div>
          <div style={{width:170}}><Input label="Hasta" type="date" value={periodo.hasta} onChange={e => setPeriodo(p => ({ ...p, hasta: e.target.value }))}/></div>
          <div style={{display:'flex',gap:8,marginBottom:14}}>
            <Btn variant="secondary" onClick={() => setPeriodo(mesAnterior())}>Mes anterior</Btn>
            <Btn variant="secondary" onClick={() => setPeriodo(mesActual())}>Mes actual</Btn>
          </div>
          <div style={{flex:1}}/>
          {isAdmin && (
            <div style={{marginBottom:14}}>
              <Btn variant="amber" onClick={exportar} disabled={!preview || exportando}>
                <FileDown size={15}/>{exportando ? 'Exportando…' : 'Exportar JSON'}
              </Btn>
            </div>
          )}
        </div>
        {!periodoValido && <p style={{fontSize:12,color:'var(--nd-danger-ink)',marginTop:-4}}>Revisá el período: “desde” tiene que ser anterior o igual a “hasta”.</p>}
        {isAdmin && periodoValido && (
          <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:-4}}>
            Al exportar se guarda la foto del avance de hoy de cada obra (fecha {fmtCorta(periodo.hasta > hoyStr ? hoyStr : periodo.hasta)}). El próximo informe la usa como “anterior”.
          </p>
        )}
      </Card>

      {preview && (
        <>
          <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:16}}>
            <MetricCard label="Horas del período" value={`${preview.horas.periodo.total_h}h`} sub={`${preview.horas.periodo.registros} registros · ${preview.horas.acumulado.total_h}h acumuladas`} color="var(--nd-mid)"/>
            <MetricCard label="Documentos emitidos" value={emitidos.length} sub={`${nIniciales} emisión inicial · ${emitidos.length - nIniciales} nuevas revisiones`} color="#60a2ca"/>
            <MetricCard label="Tareas completadas" value={preview.planificacion.completadas.length} sub={`${preview.planificacion.proximas.length} próximas (30 días)`} color="#a8918a"/>
            <MetricCard label="Restricciones abiertas" value={preview.restricciones.filter(r => r.estado === 'abierta').length} sub={`${preview.restricciones.filter(r => r.vencida).length} vencidas`} color="var(--nd-amber)"/>
          </div>

          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:16}}>
            <Card style={{padding:'16px 20px'}}>
              <h3 style={{fontFamily:'var(--font-title)',fontSize:14,fontWeight:700,marginBottom:10}}>Horas por obra</h3>
              {preview.horas.periodo.por_obra.length === 0 && <p style={{fontSize:12,color:'var(--nd-ink-4)'}}>Sin horas en el período.</p>}
              {preview.horas.periodo.por_obra.map(o => (
                <div key={o.proyectoId} style={{display:'flex',justifyContent:'space-between',fontSize:13,padding:'4px 0',borderBottom:'0.5px solid var(--nd-border)'}}>
                  <span>{o.nombre}</span><b>{o.h}h</b>
                </div>
              ))}
              <h3 style={{fontFamily:'var(--font-title)',fontSize:14,fontWeight:700,margin:'16px 0 10px'}}>Avance (hoy vs foto anterior)</h3>
              {preview.avance.map(a => (
                <div key={a.proyectoId} style={{fontSize:12.5,padding:'4px 0',borderBottom:'0.5px solid var(--nd-border)'}}>
                  <b>{a.obra}</b> · Mod {a.actual.modelado}% · Doc {a.actual.documentacion}% · Cóm {a.actual.computos == null ? 'sin rubros' : `${a.actual.computos}%`} · Pres {a.actual.presupuesto == null ? '—' : `${a.actual.presupuesto}%`}
                  <span style={{color:'var(--nd-ink-3)'}}>{a.anterior ? `  (al ${fmtCorta(a.anterior.fecha)}: ${a.anterior.modelado}/${a.anterior.documentacion}/${a.anterior.computos_modelo_viejo ? 'cóm. modelo viejo' : a.anterior.computos})` : '  (sin foto anterior)'}</span>
                </div>
              ))}
            </Card>

            <Card style={{padding:'16px 20px'}}>
              <h3 style={{fontFamily:'var(--font-title)',fontSize:14,fontWeight:700,marginBottom:10,display:'flex',alignItems:'center',gap:6}}>
                {preview.avisos.length ? <AlertTriangle size={15} color="#c47436"/> : <CheckCircle2 size={15} color="var(--nd-ok)"/>}
                Avisos antes de exportar
              </h3>
              {preview.avisos.length === 0 && <p style={{fontSize:12.5,color:'var(--nd-ok)'}}>Todo en orden para el período elegido.</p>}
              {preview.avisos.map((t, i) => (
                <p key={i} style={{fontSize:12.5,color:'#7a4a1c',background:'rgba(255,110,66,0.08)',borderLeft:'2px solid var(--nd-amber)',padding:'6px 10px',borderRadius:3,marginBottom:6}}>{t}</p>
              ))}
              {preview.documentos.sin_fecha_emision.length > 0 && (
                <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:4}}>
                  Sin fecha: {preview.documentos.sin_fecha_emision.slice(0, 8).map(x => x.codigo).join(', ')}{preview.documentos.sin_fecha_emision.length > 8 ? '…' : ''}
                </p>
              )}
            </Card>
          </div>
        </>
      )}

      {/* ── RESTRICCIONES ── */}
      <Card style={{padding:0,overflow:'hidden'}}>
        <div style={{display:'flex',alignItems:'center',gap:12,padding:'14px 18px',borderBottom:'0.5px solid var(--nd-border)',flexWrap:'wrap'}}>
          <h3 style={{fontFamily:'var(--font-title)',fontSize:15,fontWeight:700,flex:1}}>Restricciones</h3>
          <div style={{width:220,marginBottom:-14}}>
            <Select value={filtroObra} onChange={e => setFiltroObra(e.target.value)}>
              <option value="">Todas las obras</option>
              {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} {p.nombre}</option>)}
            </Select>
          </div>
          <label style={{fontSize:12,color:'var(--nd-ink-2)',display:'flex',alignItems:'center',gap:6,cursor:'pointer'}}>
            <input type="checkbox" checked={verCerradas} onChange={e => setVerCerradas(e.target.checked)}/>Ver cerradas
          </label>
          {puedeEditar && <Btn onClick={() => setModalR({})}><Plus size={15}/>Nueva restricción</Btn>}
        </div>
        {listaR.length === 0 ? (
          <p style={{padding:'24px 18px',fontSize:13,color:'var(--nd-ink-4)'}}>No hay restricciones {verCerradas ? '' : 'abiertas '}cargadas.</p>
        ) : (
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
            <thead>
              <tr style={{background:'var(--nd-bg)',textAlign:'left',fontSize:11,color:'var(--nd-ink-3)',textTransform:'uppercase',letterSpacing:'0.05em'}}>
                <th style={th}>Cód.</th><th style={th}>Obra</th><th style={th}>Restricción</th><th style={th}>Resp.</th>
                <th style={th}>Necesaria</th><th style={th}>Frena</th><th style={th}>Estado</th><th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {listaR.map((r, i) => {
                const vencida = r.estado === 'abierta' && r.fechaNecesaria && r.fechaNecesaria < hoyStr
                return (
                  <tr key={r.id} style={{borderTop:'0.5px solid var(--nd-border)',background: i % 2 ? 'rgba(28,38,40,0.045)' : 'transparent',opacity: r.estado === 'cerrada' ? 0.6 : 1}}>
                    <td style={{...td,fontWeight:700,fontFamily:'var(--font-mono)'}}>{r.codigo}</td>
                    <td style={td}>{nombreObra(r.proyectoId)}</td>
                    <td style={td}>{r.descripcion}</td>
                    <td style={td}>{r.responsable || '—'}</td>
                    <td style={{...td,color: vencida ? 'var(--nd-danger-ink)' : undefined,fontWeight: vencida ? 700 : 400}}>{fmtCorta(r.fechaNecesaria)}{vencida ? ' · vencida' : ''}</td>
                    <td style={{...td,fontSize:11.5,color:'var(--nd-ink-2)'}} title={(r.frena || []).join('\n')}>{(r.frena || []).length ? `${r.frena.length} plano${r.frena.length === 1 ? '' : 's'}` : '—'}</td>
                    <td style={td}>{r.estado === 'abierta' ? 'Abierta' : `Cerrada ${fmtCorta(r.fechaCierre)}`}</td>
                    <td style={{...td,whiteSpace:'nowrap',textAlign:'right'}}>
                      {puedeEditar && <>
                        <button title={r.estado === 'abierta' ? 'Cerrar' : 'Reabrir'} style={iconBtn}
                          onClick={() => actualizarRestriccion(r.id, { estado: r.estado === 'abierta' ? 'cerrada' : 'abierta' })}>
                          {r.estado === 'abierta' ? <CheckCircle2 size={15}/> : <RotateCcw size={15}/>}
                        </button>
                        <button title="Editar" style={iconBtn} onClick={() => setModalR(r)}><Edit2 size={14}/></button>
                      </>}
                      {isAdmin && <button title="Borrar" style={{...iconBtn,color:'var(--nd-danger-ink)'}} onClick={async () => {
                        const ok = await confirmar({ titulo: 'Borrar restricción', peligro: true, textoOk: 'Borrar',
                          mensaje: `Se va a borrar ${r.codigo} · ${r.descripcion}. Si ya se resolvió, mejor cerrala: así queda en el informe del mes.` })
                        if (ok) borrarRestriccion(r.id)
                      }}><Trash2 size={14}/></button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>

      {modalR && (
        <ModalRestriccion
          inicial={modalR}
          proyectos={proyectos}
          planos={planos}
          defaultProyecto={filtroObra || 'p10'}
          onClose={() => setModalR(null)}
          onGuardar={async (data) => {
            if (modalR.id) await actualizarRestriccion(modalR.id, data)
            else await crearRestriccion(data)
            setModalR(null)
          }}
          notificar={notificar}
        />
      )}
    </PageWrap></Layout>
  )
}

function ModalRestriccion({ inicial, proyectos, planos, defaultProyecto, onClose, onGuardar, notificar }) {
  const editar = !!inicial.id
  const [proyectoId, setProyectoId] = useState(inicial.proyectoId || defaultProyecto)
  const [descripcion, setDescripcion] = useState(inicial.descripcion || '')
  const [responsable, setResponsable] = useState(inicial.responsable || '')
  const [fechaNecesaria, setFechaNecesaria] = useState(inicial.fechaNecesaria || '')
  const [frena, setFrena] = useState(inicial.frena || [])
  const [busca, setBusca] = useState('')

  const planosObra = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return planos
      .filter(p => p.proyectoId === proyectoId)
      .filter(p => !q || p.id.toLowerCase().includes(q) || (p.titulo || '').toLowerCase().includes(q))
      .sort((a, b) => a.id.localeCompare(b.id))
  }, [planos, proyectoId, busca])

  const toggle = (id) => setFrena(arr => arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id])
  // Marcar / quitar todos los planos que se ven (respeta la búsqueda), sin importar su estado
  const todosMarcados = planosObra.length > 0 && planosObra.every(p => frena.includes(p.id))
  const marcarVisibles = () => setFrena(arr => {
    const ids = planosObra.map(p => p.id)
    return todosMarcados ? arr.filter(x => !ids.includes(x)) : [...new Set([...arr, ...ids])]
  })

  const guardar = () => {
    if (!descripcion.trim()) { notificar('Escribí qué hay que definir.'); return }
    onGuardar({ proyectoId, descripcion: descripcion.trim(), responsable: responsable.trim(), fechaNecesaria, frena })
  }

  return (
    <Modal title={editar ? `Editar ${inicial.codigo}` : 'Nueva restricción'} onClose={onClose} width={560}>
      <Select label="Obra" value={proyectoId} disabled={editar} onChange={e => { setProyectoId(e.target.value); setFrena([]) }}>
        {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} {p.nombre}</option>)}
      </Select>
      <Input label="Qué hay que definir" value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="ej. Definir BTE en PB"/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        <Input label="Responsable" value={responsable} onChange={e => setResponsable(e.target.value)} placeholder="ej. FB/LV"/>
        <Input label="Fecha necesaria" type="date" value={fechaNecesaria} onChange={e => setFechaNecesaria(e.target.value)}/>
      </div>
      <label className="nd-label">Planos que frena ({frena.length})</label>
      {frena.length > 0 && (
        <div style={{display:'flex',flexWrap:'wrap',gap:5,marginBottom:8}}>
          {frena.map(id => (
            <span key={id} onClick={() => toggle(id)} title="Quitar"
              style={{fontSize:11,fontFamily:'var(--font-mono)',background:'rgba(96,162,202,0.15)',color:'var(--nd-black)',padding:'2px 7px',borderRadius:3,cursor:'pointer'}}>{id} ×</span>
          ))}
        </div>
      )}
      <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar plano por código o título…"
        style={{width:'100%',height:32,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box',marginBottom:6}}/>
      {planosObra.length > 0 && (
        <button type="button" onClick={marcarVisibles}
          style={{background:'none',border:'none',color:'var(--nd-blue, #3D657B)',cursor:'pointer',fontSize:12,fontWeight:600,padding:'0 0 6px'}}>
          {todosMarcados ? `Quitar los ${planosObra.length} planos de la lista` : `Marcar los ${planosObra.length} planos de la lista`}
        </button>
      )}
      <div style={{maxHeight:240,overflowY:'auto',border:'0.5px solid var(--nd-border)',borderRadius:3,marginBottom:18}}>
        {planosObra.length === 0 && <p style={{fontSize:12,color:'var(--nd-ink-4)',padding:10}}>Sin planos para mostrar.</p>}
        {planosObra.map(p => (
          <label key={p.id} style={{display:'flex',gap:8,alignItems:'center',padding:'5px 10px',fontSize:12.5,cursor:'pointer',borderBottom:'0.5px solid var(--nd-border)'}}>
            <input type="checkbox" checked={frena.includes(p.id)} onChange={() => toggle(p.id)}/>
            <span style={{fontFamily:'var(--font-mono)',minWidth:140}}>{p.id}-{p.revActual || '00'}</span>
            <span style={{color:'var(--nd-ink-2)'}}>{p.titulo}</span>
          </label>
        ))}
      </div>
      <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>{editar ? 'Guardar' : 'Crear'}</Btn>
      </div>
    </Modal>
  )
}

const th = { padding:'9px 10px', fontWeight:700 }
const td = { padding:'9px 10px', verticalAlign:'top' }
const iconBtn = { background:'none', border:'none', cursor:'pointer', color:'var(--nd-ink-3)', padding:4 }
