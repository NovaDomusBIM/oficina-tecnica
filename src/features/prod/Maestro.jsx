import React, { useState } from 'react'
import { Layout, PageWrap, Topbar, Card, Btn, Modal, Input } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { Layers, Plus, Edit2, Trash2, ChevronDown, ChevronRight } from 'lucide-react'

export function ProdMaestro() {
  const { usuarioActual } = useStore()
  const { confirmar, notificar } = useStore()
  const {
    initProd, rubrosCompletos, subrubrosDe, catalogo, maestro,
    crearRubro, editarRubro, ocultarRubro,
    agregarSubrubro, editarSubrubro, ocultarSubrubro, planosConSubrubro, ocultosMaestro, restaurarOculto,
  } = useProdStore()
  const ocultos = React.useMemo(() => ocultosMaestro(), [maestro])

  React.useEffect(() => { initProd() }, [])

  const isAdmin = usuarioActual?.rol === 'admin'
  const puedeEditar = ['admin', 'lider', 'jefe_obra', 'dirección', 'usuario'].includes(usuarioActual?.rol) || isAdmin

  // Recalcular reactivo: al cambiar catalogo/maestro, se re-renderiza
  const rubros = rubrosCompletos()  // eslint-disable-line

  const [abiertos, setAbiertos] = useState(() => new Set())
  const toggle = (cod) => setAbiertos(s => {
    const n = new Set(s); n.has(cod) ? n.delete(cod) : n.add(cod); return n
  })

  const [modalRubro, setModalRubro] = useState(null)   // {} nuevo | {cod,nombre} editar
  const [modalSub, setModalSub]     = useState(null)   // { rubroCod, sub? }

  return (
    <Layout><PageWrap>
      <Topbar title="Maestro de rubros" subtitle="Rubros y subrubros del sistema de planos">
        {puedeEditar && <Btn onClick={() => setModalRubro({})}><Plus size={15}/>Nuevo rubro</Btn>}
      </Topbar>

      <Card style={{padding:0,overflow:'hidden'}}>
        {rubros.map((r, i) => {
          const subs = subrubrosDe(r.cod)
          const abierto = abiertos.has(r.cod)
          return (
            <div key={r.cod} style={{borderTop: i ? '0.5px solid var(--nd-border)' : 'none'}}>
              {/* Fila rubro */}
              <div style={{display:'flex',alignItems:'center',gap:10,padding:'12px 16px',
                background: i % 2 ? 'rgba(28,38,40,0.03)' : 'transparent'}}>
                <button onClick={() => toggle(r.cod)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--nd-ink-3)',display:'flex'}}>
                  {abierto ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
                </button>
                <span style={{fontFamily:'var(--font-mono)',fontSize:13,fontWeight:700,color:'var(--nd-blue)',minWidth:64}}>{r.cod}</span>
                <span style={{flex:1,fontWeight:600,color:'var(--nd-black)'}}>{r.nombre}</span>
                <span style={{fontSize:11.5,color:'var(--nd-ink-3)'}}>{subs.length} subrubro{subs.length===1?'':'s'}</span>
                {puedeEditar && (
                  <>
                    <button title="Editar rubro" onClick={() => setModalRubro({ cod: r.cod, nombre: r.nombre })} style={iconBtn}><Edit2 size={14}/></button>
                    {isAdmin && <button title="Ocultar/quitar rubro" onClick={async () => {
                      const n = subs.length
                      const ok = await confirmar({ titulo: 'Quitar rubro', peligro: true, textoOk: 'Quitar',
                        mensaje: `Se va a quitar el rubro ${r.cod} · ${r.nombre} del maestro${n?` (tiene ${n} subrubros)`:''}. Los planos existentes NO se borran. ${r.seed ? 'Es un rubro base: se oculta y se puede restaurar desde «Ocultos», abajo.' : ''}` })
                      if (ok) { await ocultarRubro(r.cod); notificar('Rubro quitado del maestro.') }
                    }} style={{...iconBtn,color:'var(--nd-danger-ink)'}}><Trash2 size={14}/></button>}
                  </>
                )}
              </div>

              {/* Subrubros */}
              {abierto && (
                <div style={{padding:'4px 16px 14px 46px'}}>
                  {subs.length === 0 && <p style={{fontSize:12.5,color:'var(--nd-ink-4)',padding:'6px 0'}}>Sin subrubros.</p>}
                  {subs.map(s => (
                    <div key={s.cod} style={{display:'flex',alignItems:'center',gap:10,padding:'6px 8px',borderRadius:3}}>
                      <span style={{fontFamily:'var(--font-mono)',fontSize:12,fontWeight:700,color:'var(--nd-ink-2)',minWidth:52,
                        padding:'2px 8px',borderRadius:3,background:'var(--nd-bg)'}}>{s.cod}</span>
                      <span style={{flex:1,fontSize:13,color:'var(--nd-ink-2)'}}>{s.desc}</span>
                      {!s.seed && <span style={{fontSize:10,color:'var(--nd-ink-4)'}}>agregado</span>}
                      {puedeEditar && (
                        <>
                          <button title="Editar subrubro" onClick={() => setModalSub({ rubroCod: r.cod, sub: s })} style={iconBtn}><Edit2 size={13}/></button>
                          <button title="Quitar subrubro" onClick={async () => {
                            const n = planosConSubrubro(r.cod, s.cod)
                            const ok = await confirmar({ titulo: 'Quitar subrubro', peligro: true, textoOk: 'Quitar',
                              mensaje: `Se va a quitar el subrubro ${s.cod} · ${s.desc}${n?`. Hay ${n} plano(s) que lo usan; esos planos NO se borran ni cambian, solo desaparece de la lista de opciones.`:'.'} ${s.seed ? 'Es un subrubro base: se oculta y se puede recuperar.' : ''}` })
                            if (ok) { await ocultarSubrubro(r.cod, s); notificar('Subrubro quitado.') }
                          }} style={{...iconBtn,color:'var(--nd-danger-ink)'}}><Trash2 size={13}/></button>
                        </>
                      )}
                    </div>
                  ))}
                  {puedeEditar && (
                    <button onClick={() => setModalSub({ rubroCod: r.cod, sub: null })}
                      style={{marginTop:8,marginLeft:8,background:'none',border:'0.5px dashed var(--nd-border2)',borderRadius:3,
                        color:'var(--nd-blue)',fontSize:12.5,fontWeight:600,padding:'5px 12px',cursor:'pointer',display:'inline-flex',alignItems:'center',gap:6}}>
                      <Plus size={13}/> Agregar subrubro
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </Card>

      {/* Ocultos: rubros y subrubros base que se quitaron. Se pueden volver a mostrar. */}
      {puedeEditar && (ocultos.rubros.length > 0 || ocultos.subs.length > 0) && (
        <Card style={{marginTop:12}}>
          <p className="nd-card-title">Ocultos ({ocultos.rubros.length + ocultos.subs.length})</p>
          <p className="nd-hint" style={{marginBottom:8}}>Se quitaron del maestro pero siguen guardados. Restaurarlos no cambia ningún plano.</p>
          <table className="nd-table">
            <tbody>
              {ocultos.rubros.map(r => (
                <tr key={r.docId}><td className="cod" style={{width:110}}>{r.cod}</td><td>{r.nombre}</td><td className="dim" style={{width:110}}>Rubro</td>
                  <td className="acc"><Btn variant="secondary" size="sm" onClick={async () => { try { await restaurarOculto(r.docId); notificar(`Rubro ${r.cod} restaurado.`) } catch (e) { notificar(`No se pudo restaurar: ${e.message}`, 'Error') } }}>Restaurar</Btn></td></tr>
              ))}
              {ocultos.subs.map(x => (
                <tr key={x.docId}><td className="cod" style={{width:110}}>{x.rubro.replace(/^\d+-/, '')}-{x.cod}</td><td>{x.desc}</td><td className="dim" style={{width:110}}>Subrubro de {x.rubro}</td>
                  <td className="acc"><Btn variant="secondary" size="sm" onClick={async () => { try { await restaurarOculto(x.docId); notificar(`Subrubro ${x.cod} restaurado.`) } catch (e) { notificar(`No se pudo restaurar: ${e.message}`, 'Error') } }}>Restaurar</Btn></td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {modalRubro && <ModalRubro rubro={modalRubro}
        onClose={() => setModalRubro(null)}
        onGuardar={async ({ cod, nombre }) => {
          if (modalRubro.cod) { await editarRubro(modalRubro.cod, nombre); notificar('Rubro actualizado.') }
          else {
            const res = await crearRubro(cod, nombre)
            if (!res.ok) { notificar(res.error, 'Error'); return }
            notificar('Rubro creado.')
          }
          setModalRubro(null)
        }}/>}

      {modalSub && <ModalSub datos={modalSub}
        planosConSubrubro={planosConSubrubro}
        onClose={() => setModalSub(null)}
        onGuardar={async ({ desc, cod }) => {
          const { rubroCod, sub } = modalSub
          if (sub) {
            // Editar: si cambia el código y hay planos, avisar
            const cambiaCod = cod.toUpperCase().trim() !== sub.cod
            if (cambiaCod) {
              const n = planosConSubrubro(rubroCod, sub.cod)
              if (n > 0) {
                const ok = await confirmar({ titulo: 'Cambiar código en uso', textoOk: `Renombrar ${n} plano(s)`,
                  mensaje: `Hay ${n} plano(s) con el código "${sub.cod}". Al cambiarlo a "${cod.toUpperCase().trim()}" esos planos se van a renombrar (${sub.cod} → ${cod.toUpperCase().trim()}), arrastrando su historial de revisiones e impresiones. ¿Confirmás?` })
                if (!ok) return
              }
            }
            const res = await editarSubrubro(rubroCod, sub, desc, cod)
            if (!res.ok) { notificar(res.error, 'Error'); return }
            notificar(res.renombrados ? `Subrubro actualizado. Se renombraron ${res.renombrados} plano(s).` : 'Subrubro actualizado.')
          } else {
            // Nuevo
            if (subrubrosDe(rubroCod).some(x => x.cod === cod.toUpperCase().trim())) {
              notificar(`Ya existe el código ${cod.toUpperCase().trim()} en este rubro.`, 'Error'); return
            }
            await agregarSubrubro(rubroCod, desc, cod)
            notificar('Subrubro agregado.')
          }
          setModalSub(null)
        }}/>}
    </PageWrap></Layout>
  )
}

const iconBtn = { background:'none', border:'none', cursor:'pointer', color:'var(--nd-ink-3)', padding:'4px 5px', display:'inline-flex', alignItems:'center' }

// ── Modal rubro ─────────────────────────────────────────────────────────────
function ModalRubro({ rubro, onClose, onGuardar }) {
  const esNuevo = !rubro.cod
  const [cod, setCod] = useState(rubro.cod || '')
  const [nombre, setNombre] = useState(rubro.nombre || '')
  const { notificar } = useStore()
  const guardar = () => {
    if ((esNuevo && !cod.trim()) || !nombre.trim()) { notificar('Completá código y nombre.'); return }
    onGuardar({ cod: cod.trim(), nombre: nombre.trim() })
  }
  return (
    <Modal title={esNuevo ? 'Nuevo rubro' : `Editar ${rubro.cod}`} onClose={onClose} width={440}>
      <Input label="Código (ej: 12-XXX)" value={cod} onChange={e=>setCod(e.target.value.toUpperCase())} disabled={!esNuevo}
        placeholder="12-PAI"/>
      {esNuevo && <p style={{fontSize:11.5,color:'var(--nd-ink-3)',marginTop:-8,marginBottom:10}}>Formato NN-SIGLA (ej: 12-PAI para Paisajismo).</p>}
      <Input label="Nombre" value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Paisajismo"/>
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>{esNuevo ? 'Crear' : 'Guardar'}</Btn>
      </div>
    </Modal>
  )
}

// ── Modal subrubro ──────────────────────────────────────────────────────────
function ModalSub({ datos, planosConSubrubro, onClose, onGuardar }) {
  const { rubroCod, sub } = datos
  const esNuevo = !sub
  const [desc, setDesc] = useState(sub?.desc || '')
  const [cod, setCod] = useState(sub?.cod || '')
  const { notificar } = useStore()
  const enUso = sub ? planosConSubrubro(rubroCod, sub.cod) : 0

  const guardar = () => {
    if (!desc.trim() || !cod.trim()) { notificar('Completá descripción y código.'); return }
    onGuardar({ desc: desc.trim(), cod: cod.trim() })
  }
  return (
    <Modal title={esNuevo ? `Nuevo subrubro · ${rubroCod}` : `Editar subrubro · ${rubroCod}`} onClose={onClose} width={460}>
      <div style={{display:'grid',gridTemplateColumns:'2fr 1fr',gap:'0 12px'}}>
        <Input label="Descripción" value={desc} onChange={e=>setDesc(e.target.value.toUpperCase())} placeholder="PLANTAS ARQUITECTURA"/>
        <Input label="Código" value={cod} onChange={e=>setCod(e.target.value.toUpperCase())} placeholder="PA"/>
      </div>
      {!esNuevo && enUso > 0 && cod.toUpperCase().trim() !== sub.cod && (
        <p style={{fontSize:12,color:'var(--nd-amber-ink)',marginTop:4}}>
          Atención: {enUso} plano(s) usan "{sub.cod}". Al guardar se renombran a "{cod.toUpperCase().trim()}".
        </p>
      )}
      <div style={{display:'flex',gap:10,justifyContent:'flex-end',marginTop:18}}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn onClick={guardar}>{esNuevo ? 'Agregar' : 'Guardar'}</Btn>
      </div>
    </Modal>
  )
}
