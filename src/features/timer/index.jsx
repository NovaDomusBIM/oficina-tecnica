import React,{useState,useEffect}from'react'
import{useStore}from'../../store/useStore'
import{Layout,PageWrap,Topbar,Card,CardTitle,Btn,Segmented}from'../../components'
import{formatTimer,hoy}from'../../utils'
import{FASES}from'../../data/mock'
import{RefreshCw,Square,Play,FileText}from'lucide-react'

export function Timer(){
  const{notificar,proyectos,disciplinas,areas,usuarios,timerActivo,timerInicio,timerProyectoId,timerDisciplinaId,timerArea,timerFase,timerNota,startTimer,stopTimer,cambiarTarea,editarNotaTimer,ajustarInicioTimer,agregarRegistro,usuarioActual}=useStore()
  const[elapsed,setElapsed]=useState(0)
  const[form,setForm]=useState({proyectoId:'',disciplinaId:'',area:'',fase:'',nota:''})
  const[manual,setManual]=useState({usuarioId:'',proyectoId:'',disciplinaId:'',area:'',fase:'',fecha:hoy(),horas:'',horaInicio:'',horaFin:'',nota:''})
  const isAdmin=usuarioActual?.rol==='admin'
  const[saved,setSaved]=useState(false)
  const[tab,setTab]=useState('timer')

  const activos=proyectos.filter(p=>p.estado==='activo')
  useEffect(()=>{if(!timerActivo){setElapsed(0);return};const id=setInterval(()=>setElapsed(Date.now()-timerInicio),1000);return()=>clearInterval(id)},[timerActivo,timerInicio])

  const discSel=disciplinas.find(d=>d.id===form.disciplinaId)
  const reqArea=discSel?.requiereArea!==false
  const canStart=form.proyectoId&&form.disciplinaId&&form.fase&&(!reqArea||form.area)
  const discSelManual=disciplinas.find(d=>d.id===manual.disciplinaId)
  const reqAreaManual=discSelManual?.requiereArea!==false
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  const setM=(k,v)=>setManual(f=>({...f,[k]:v}))

  const handleStart=()=>{ if(!canStart)return; startTimer(form.proyectoId,form.disciplinaId,reqArea?form.area:null,form.fase,form.nota||null) }
  const handleCambiar=()=>{ if(!canStart)return; cambiarTarea(form.proyectoId,form.disciplinaId,reqArea?form.area:null,form.fase,form.nota||null) }
  const handleManual=()=>{
    // Calcular horas desde rango si se ingresaron
    let horasFinales = parseFloat(manual.horas)
    if (manual.horaInicio && manual.horaFin) {
      const [hi,mi] = manual.horaInicio.split(':').map(Number)
      const [hf,mf] = manual.horaFin.split(':').map(Number)
      horasFinales = parseFloat(((hf+mf/60)-(hi+mi/60)).toFixed(2))
    }
    // Antes, si faltaba algo el botón no hacía nada y no avisaba.
    if(!manual.proyectoId||!manual.disciplinaId||!manual.fase){notificar('Completá obra, disciplina y fase.','Carga manual');return}
    if(reqAreaManual&&!manual.area){notificar('Esta disciplina necesita un área.','Carga manual');return}
    if(isNaN(horasFinales)||horasFinales<=0){notificar(manual.horaInicio&&manual.horaFin?'La hora de fin tiene que ser posterior a la de inicio.':'Cargá las horas o el rango horario.','Carga manual');return}
    if(!manual.fecha){notificar('Elegí la fecha.','Carga manual');return}
    const uid = (isAdmin && manual.usuarioId) ? manual.usuarioId : usuarioActual?.id
    agregarRegistro({...manual,area:reqAreaManual?manual.area:null,usuarioId:uid,horas:horasFinales,horaInicio:manual.horaInicio||null,horaFin:manual.horaFin||null})
    setManual({usuarioId:'',proyectoId:'',disciplinaId:'',area:'',fase:'',fecha:hoy(),horas:'',horaInicio:'',horaFin:'',nota:''})
    setSaved(true);setTimeout(()=>setSaved(false),2000)
  }

  const discActual=disciplinas.find(d=>d.id===timerDisciplinaId)
  const proyActual=proyectos.find(p=>p.id===timerProyectoId)
  const selStyle={marginBottom:12}

  return(
    <Layout><PageWrap>
      <Topbar title="Timer" subtitle="Se descuenta una hora de almuerzo por día (la carga manual no descuenta)"/>
      <div style={{marginBottom:16}}><Segmented label="Modo de carga" value={tab} onChange={setTab} options={[['timer','Timer en vivo'],['manual','Carga manual']]}/></div>

      {tab==='timer'&&(
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}}>
          {/* Config */}
          <Card>
            <CardTitle>Configurar tarea</CardTitle>
            <label className="nd-label">Proyecto</label>
            <select value={form.proyectoId} onChange={e=>set('proyectoId',e.target.value)} className="nd-input" style={selStyle}>
              <option value="">Seleccioná un proyecto</option>
              {activos.map(p=><option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
            </select>
            <label className="nd-label">Disciplina</label>
            <select value={form.disciplinaId} onChange={e=>set('disciplinaId',e.target.value)} className="nd-input" style={selStyle}>
              <option value="">Seleccioná una disciplina</option>
              {disciplinas.map(d=><option key={d.id} value={d.id}>{d.codigo} — {d.nombre}</option>)}
            </select>
            {reqArea&&<>
              <label className="nd-label">Área</label>
              <select value={form.area} onChange={e=>set('area',e.target.value)} className="nd-input" style={selStyle}>
                <option value="">Seleccioná un área</option>
                {areas.map(a=><option key={a} value={a}>{a}</option>)}
              </select>
            </>}
            <label className="nd-label">Fase</label>
            <select value={form.fase} onChange={e=>set('fase',e.target.value)} className="nd-input" style={selStyle}>
              <option value="">Seleccioná una fase</option>
              {FASES.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
            <label className="nd-label">Nota (opcional)</label>
            <input placeholder="ej. Planta tipo piso 3, revisión interferencias..." value={form.nota} onChange={e=>set('nota',e.target.value)}
              className="nd-input" style={{marginBottom:16}}/>
            <div style={{display:'flex',gap:8}}>
              {!timerActivo
                ?<Btn onClick={handleStart} disabled={!canStart} style={{flex:1,justifyContent:'center'}}><Play size={13}/>Iniciar timer</Btn>
                :<Btn onClick={handleCambiar} disabled={!canStart} variant="amber" style={{flex:1,justifyContent:'center'}}><RefreshCw size={13}/>Cambiar tarea</Btn>
              }
              {timerActivo&&<Btn onClick={stopTimer} variant="danger"><Square size={13}/>Detener</Btn>}
            </div>
          </Card>

          {/* Timer en vivo */}
          <Card style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',minHeight:300}}>
            {timerActivo?<>
              <div style={{width:12,height:12,borderRadius:'50%',background:discActual?.color||'var(--nd-light)',animation:'pulse 2s infinite',marginBottom:16,}}/>
              <div style={{fontFamily:'var(--font-title)',fontSize:54,fontWeight:700,fontVariantNumeric:'tabular-nums',color:'var(--nd-black)',letterSpacing:2,lineHeight:1}}>
                {formatTimer(elapsed)}
              </div>
              <p style={{fontSize:14,color:'var(--nd-mid)',marginTop:12,fontWeight:600}}>{proyActual?.codigo} · {proyActual?.nombre}</p>
              <p style={{fontSize:13,marginTop:4}}><span style={{color:discActual?.color||'var(--nd-mid)',fontWeight:700}}>{discActual?.codigo}</span>{timerArea&&<span style={{color:'var(--nd-ink-3)'}}> · {timerArea}</span>}</p>
              <p style={{fontSize:11,color:'var(--nd-ink-4)',marginTop:4}}>{timerFase}</p>
              {/* Nota editable en vivo */}
              <div style={{marginTop:16,width:'100%',maxWidth:280}}>
                <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:6}}>
                  <FileText size={12} color="var(--nd-ink-3)"/>
                  <span style={{fontSize:11,color:'var(--nd-ink-3)'}}>Nota del registro</span>
                </div>
                <input value={timerNota||''} onChange={e=>editarNotaTimer(e.target.value)}
                  placeholder="Agregá una nota..."
                  className="nd-input" aria-label="Nota del registro" style={{textAlign:'center'}}/>
              </div>
              {/* Ajuste hora inicio — solo Admin */}
              {usuarioActual?.rol==='admin'&&<div style={{marginTop:12,width:'100%',maxWidth:280}}>
                <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:6}}>
                  <span style={{fontSize:11,color:'var(--nd-ink-3)'}}>Ajustar hora de inicio</span>
                </div>
                <div style={{display:'flex',gap:8,alignItems:'center'}}>
                  <input type="time" className="nd-input" aria-label="Hora de inicio del timer"
                    defaultValue={timerInicio?new Date(timerInicio).toTimeString().slice(0,5):''}
                    key={timerInicio}
                    onBlur={e=>e.target.value&&ajustarInicioTimer(e.target.value)}
                    style={{flex:1,textAlign:'center'}}/>
                  <span style={{fontSize:10,color:'var(--nd-ink-4)'}}>HH:MM</span>
                </div>
                <p style={{fontSize:10,color:'var(--nd-ink-4)',marginTop:4,textAlign:'center'}}>Si llegaste antes de abrir el timer, corregí la hora acá</p>
              </div>}
            </>:<>
              <div style={{fontSize:54,fontFamily:'var(--font-title)',fontWeight:700,color:'var(--nd-ink-4)',letterSpacing:2}}>00:00:00</div>
              <p style={{fontSize:13,color:'var(--nd-ink-4)',marginTop:16}}>Configurá una tarea y presioná Iniciar</p>
            </>}
          </Card>
        </div>
      )}

      {tab==='manual'&&(
        <Card style={{maxWidth:520}}>
          <CardTitle>Carga manual de horas</CardTitle>
          {isAdmin&&<>
            <label className="nd-label">Cargar horas de</label>
            <select value={manual.usuarioId} onChange={e=>setM('usuarioId',e.target.value)} className="nd-input" style={selStyle}>
              <option value="">Yo mismo ({usuarioActual?.nombre})</option>
              {usuarios.filter(u=>u.id!==usuarioActual?.id).map(u=><option key={u.id} value={u.id}>{u.nombre}</option>)}
            </select>
          </>}
          <label className="nd-label">Proyecto</label>
          <select value={manual.proyectoId} onChange={e=>setM('proyectoId',e.target.value)} className="nd-input" style={selStyle}>
            <option value="">Seleccioná un proyecto</option>
            {proyectos.map(p=><option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
          </select>
          <label className="nd-label">Disciplina</label>
          <select value={manual.disciplinaId} onChange={e=>setM('disciplinaId',e.target.value)} className="nd-input" style={selStyle}>
            <option value="">Seleccioná una disciplina</option>
            {disciplinas.map(d=><option key={d.id} value={d.id}>{d.codigo} — {d.nombre}</option>)}
          </select>
          {reqAreaManual&&<>
            <label className="nd-label">Área</label>
            <select value={manual.area} onChange={e=>setM('area',e.target.value)} className="nd-input" style={selStyle}>
              <option value="">Seleccioná un área</option>
              {areas.map(a=><option key={a} value={a}>{a}</option>)}
            </select>
          </>}
          <label className="nd-label">Fase</label>
          <select value={manual.fase} onChange={e=>setM('fase',e.target.value)} className="nd-input" style={selStyle}>
            <option value="">Seleccioná una fase</option>
            {FASES.map(f=><option key={f} value={f}>{f}</option>)}
          </select>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12}}>
            <div>
              <label className="nd-label">Fecha</label>
              <input type="date" value={manual.fecha} onChange={e=>setM('fecha',e.target.value)} className="nd-input"/>
            </div>
            <div>
              <label className="nd-label">Horas directas</label>
              <input type="number" min="0.5" max="16" step="0.5" placeholder="ej. 3.5" value={manual.horas} onChange={e=>setM('horas',e.target.value)} disabled={!!(manual.horaInicio&&manual.horaFin)} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box',opacity:manual.horaInicio&&manual.horaFin?0.4:1}}/>
            </div>
          </div>
          {/* Rango horario */}
          <div style={{background:'rgba(61,101,123,0.04)',borderRadius:4,padding:'12px 14px',marginBottom:12,border:'0.5px solid var(--nd-border)'}}>
            <label style={{fontSize:11,color:'var(--nd-mid)',display:'block',marginBottom:8,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>O ingresá el rango horario</label>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10}}>
              <div>
                <label className="nd-label">Hora inicio</label>
                <input type="time" value={manual.horaInicio} onChange={e=>setM('horaInicio',e.target.value)} className="nd-input"/>
              </div>
              <div>
                <label className="nd-label">Hora fin</label>
                <input type="time" value={manual.horaFin} onChange={e=>setM('horaFin',e.target.value)} className="nd-input"/>
              </div>
            </div>
            {manual.horaInicio&&manual.horaFin&&(()=>{
              const[hi,mi]=manual.horaInicio.split(':').map(Number)
              const[hf,mf]=manual.horaFin.split(':').map(Number)
              const hh=((hf+mf/60)-(hi+mi/60)).toFixed(2)
              return <p style={{fontSize:12,color:'var(--nd-mid)',marginTop:8,fontWeight:600}}>→ {hh}h calculadas automáticamente</p>
            })()}
          </div>
          <label className="nd-label">Nota (opcional)</label>
          <input placeholder="ej. Revisión de interferencias piso 3..." value={manual.nota||''} onChange={e=>setM('nota',e.target.value)}
            className="nd-input" style={{marginBottom:16}}/>
          <Btn onClick={handleManual} style={{width:'100%',justifyContent:'center'}}>{saved?'Guardado':'Guardar registro'}</Btn>
        </Card>
      )}
    </PageWrap></Layout>
  )
}
