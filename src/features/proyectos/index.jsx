import React,{useState}from'react'
import{useStore}from'../../store/useStore'
import{Layout,PageWrap,Topbar,Card,CardTitle,Btn,Input,Select,Modal,Badge}from'../../components'
import{Plus,Edit2,Trash2}from'lucide-react'

export function Proyectos(){
  const{proyectos,agregarProyecto,editarProyecto}=useStore()
  const[modal,setModal]=useState(null)
  const empty={codigo:'',nombre:'',estado:'activo',m2Bruto:'',m2Neto:{}}
  const handleSave=()=>{const p={...modal,m2Bruto:parseFloat(modal.m2Bruto)||0};modal.id?editarProyecto(modal.id,p):agregarProyecto(p);setModal(null)}
  return(
    <Layout><PageWrap>
      <Topbar title="Proyectos" subtitle="Gestión de proyectos y superficies">
        <Btn onClick={()=>setModal({...empty})}><Plus size={13}/> Nuevo proyecto</Btn>
      </Topbar>
      <Card>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
          <thead><tr style={{borderBottom:'0.5px solid var(--nd-border)'}}>
            {['Código','Nombre','Estado','m² bruto','Acciones'].map(h=><th key={h} style={{textAlign:'left',padding:'7px 0',fontWeight:600,color:'var(--nd-ink-3)',fontSize:11}}>{h}</th>)}
          </tr></thead>
          <tbody>
            {proyectos.map(p=>(
              <tr key={p.id} style={{borderBottom:'0.5px solid var(--nd-border)'}}>
                <td style={{padding:'9px 0',fontWeight:700,fontFamily:'var(--font-title)',fontSize:14}}>{p.codigo}</td>
                <td style={{padding:'9px 0'}}>{p.nombre}</td>
                <td style={{padding:'9px 0'}}><Badge color={p.estado==='activo'?'mid':'soft'}>{p.estado}</Badge></td>
                <td style={{padding:'9px 0'}}>{(p.m2Bruto||0).toLocaleString()} m²</td>
                <td style={{padding:'9px 0'}}><button onClick={()=>setModal({...p})} style={{background:'none',border:'none',color:'var(--nd-ink-4)',cursor:'pointer'}}><Edit2 size={13}/></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {modal&&(
        <Modal title={modal.id?'Editar proyecto':'Nuevo proyecto'} onClose={()=>setModal(null)}>
          <Input label="Código" value={modal.codigo} onChange={e=>setModal(x=>({...x,codigo:e.target.value}))} placeholder="ej. 12"/>
          <Input label="Nombre" value={modal.nombre} onChange={e=>setModal(x=>({...x,nombre:e.target.value}))} placeholder="ej. Rosario"/>
          <Select label="Estado" value={modal.estado} onChange={e=>setModal(x=>({...x,estado:e.target.value}))}>
            <option value="activo">Activo</option><option value="pausado">Pausado</option><option value="finalizado">Finalizado</option>
          </Select>
          <Input label="Superficie bruta (m²)" type="number" value={modal.m2Bruto} onChange={e=>setModal(x=>({...x,m2Bruto:e.target.value}))}/>
          <p style={{fontSize:12,color:'var(--nd-ink-3)',marginBottom:8,fontWeight:600}}>Superficie neta por disciplina (m²)</p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:16}}>
            {['ARQ','EST','SAN','ELE','CMA','GAS','INC','VEN','MOB'].map(c=>(
              <div key={c}>
                <label style={{fontSize:11,color:'var(--nd-ink-3)',display:'block',marginBottom:3,fontWeight:600}}>{c}</label>
                <input type="number" value={modal.m2Neto?.[c]||''} onChange={e=>setModal(x=>({...x,m2Neto:{...x.m2Neto,[c]:parseFloat(e.target.value)||0}}))}
                  style={{width:'100%',height:30,padding:'0 8px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box'}}/>
              </div>
            ))}
          </div>
          <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
            <Btn variant="secondary" onClick={()=>setModal(null)}>Cancelar</Btn>
            <Btn onClick={handleSave}>Guardar</Btn>
          </div>
        </Modal>
      )}
    </PageWrap></Layout>
  )
}

export function Actividades(){
  const{disciplinas,areas,agregarDisciplina,editarDisciplina,agregarArea,eliminarArea}=useStore()
  const[modalDisc,setModalDisc]=useState(null)
  const[nuevoArea,setNuevoArea]=useState('')
  const empty={codigo:'',nombre:'',requiereArea:true,color:'#85A7D2'}

  // Paleta predefinida de la marca
  const PALETA=['#85A7D2','#537A21','#45D5C9','#ff6e42','#77316C','#FFDDA3','#6B8F71','#876EB5','#D498BD','#A89080','#7A9B80','#B89060','#906070','#3d657b','#013440','#1c2628']

  return(
    <Layout><PageWrap>
      <Topbar title="Actividades" subtitle="Disciplinas y áreas de trabajo"/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}}>
        <Card>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:16}}>
            <CardTitle>Disciplinas</CardTitle>
            <Btn onClick={()=>setModalDisc({...empty})} style={{height:28,fontSize:12}}><Plus size={12}/> Nueva</Btn>
          </div>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
            <thead><tr style={{borderBottom:'0.5px solid var(--nd-border)'}}>
              <th style={{textAlign:'left',padding:'6px 0',fontSize:11,fontWeight:600,color:'var(--nd-ink-3)',width:32}}/>
              <th style={{textAlign:'left',padding:'6px 0',fontSize:11,fontWeight:600,color:'var(--nd-ink-3)'}}>Código</th>
              <th style={{textAlign:'left',padding:'6px 0',fontSize:11,fontWeight:600,color:'var(--nd-ink-3)'}}>Nombre</th>
              <th style={{textAlign:'left',padding:'6px 0',fontSize:11,fontWeight:600,color:'var(--nd-ink-3)'}}>Área</th>
              <th style={{width:32}}/>
            </tr></thead>
            <tbody>
              {disciplinas.map(d=>(
                <tr key={d.id} style={{borderBottom:'0.5px solid var(--nd-border)'}}>
                  <td style={{padding:'7px 0'}}>
                    <div style={{width:18,height:18,borderRadius:4,background:d.color||'#85A7D2',border:'0.5px solid rgba(0,0,0,0.1)'}}/>
                  </td>
                  <td style={{padding:'7px 0'}}>
                    <span style={{fontWeight:700,color:d.color||'#85A7D2',fontFamily:'var(--font-title)',fontSize:12,padding:'2px 8px',borderRadius:3,background:(d.color||'#85A7D2')+'18'}}>{d.codigo}</span>
                  </td>
                  <td style={{padding:'7px 0',color:'var(--nd-ink-2)'}}>{d.nombre}</td>
                  <td style={{padding:'7px 0'}}><Badge color={d.requiereArea?'soft':'amber'}>{d.requiereArea?'Req.':'No req.'}</Badge></td>
                  <td style={{padding:'7px 0'}}><button onClick={()=>setModalDisc({...d})} style={{background:'none',border:'none',color:'var(--nd-ink-4)',cursor:'pointer'}}><Edit2 size={12}/></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card>
          <CardTitle>Áreas de trabajo</CardTitle>
          <div style={{display:'flex',gap:8,marginBottom:16}}>
            <input value={nuevoArea} onChange={e=>setNuevoArea(e.target.value)} placeholder="Nueva área..." onKeyDown={e=>{if(e.key==='Enter'&&nuevoArea.trim()){agregarArea(nuevoArea.trim());setNuevoArea('')}}}
              style={{flex:1,height:34,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box'}}/>
            <Btn onClick={()=>{if(nuevoArea.trim()){agregarArea(nuevoArea.trim());setNuevoArea('')}}}><Plus size={13}/></Btn>
          </div>
          {areas.map(a=>(
            <div key={a} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'9px 0',borderBottom:'0.5px solid var(--nd-border)',fontSize:13}}>
              <span style={{color:'var(--nd-ink-2)',fontWeight:500}}>{a}</span>
              <button onClick={()=>eliminarArea(a)} style={{background:'none',border:'none',color:'var(--nd-danger-ink)',cursor:'pointer'}}><Trash2 size={12}/></button>
            </div>
          ))}
          <p style={{fontSize:11,color:'var(--nd-ink-4)',marginTop:14,lineHeight:1.5}}>Las disciplinas sin área requerida (ADM, COORD, etc.) no muestran este campo en el timer.</p>
        </Card>
      </div>

      {modalDisc&&(
        <Modal title={modalDisc.id?'Editar disciplina':'Nueva disciplina'} onClose={()=>setModalDisc(null)}>
          <Input label="Código" value={modalDisc.codigo} onChange={e=>setModalDisc(x=>({...x,codigo:e.target.value}))} placeholder="ej. 10-INF"/>
          <Input label="Nombre" value={modalDisc.nombre} onChange={e=>setModalDisc(x=>({...x,nombre:e.target.value}))} placeholder="ej. Infraestructura"/>

          {/* Selector de color */}
          <div style={{marginBottom:16}}>
            <label style={{fontSize:12,color:'var(--nd-ink-2)',display:'block',marginBottom:8,fontWeight:600}}>Color</label>
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10}}>
              {PALETA.map(c=>(
                <button key={c} onClick={()=>setModalDisc(x=>({...x,color:c}))} style={{width:28,height:28,borderRadius:3,background:c,border:modalDisc.color===c?'3px solid var(--nd-black)':'2px solid transparent',cursor:'pointer',transition:'border 0.1s'}}/>
              ))}
            </div>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <label style={{fontSize:12,color:'var(--nd-ink-2)',fontWeight:500}}>Color personalizado:</label>
              <input type="color" value={modalDisc.color||'#85A7D2'} onChange={e=>setModalDisc(x=>({...x,color:e.target.value}))}
                style={{width:40,height:32,padding:2,border:'0.5px solid var(--nd-border2)',borderRadius:3,cursor:'pointer'}}/>
              <span style={{fontSize:12,color:'var(--nd-ink-3)',fontFamily:'var(--font-mono)'}}>{modalDisc.color}</span>
              <div style={{width:24,height:24,borderRadius:3,background:modalDisc.color,border:'0.5px solid rgba(0,0,0,0.15)'}}/>
            </div>
          </div>

          <div style={{marginBottom:16}}>
            <label style={{fontSize:12,color:'var(--nd-ink-2)',display:'block',marginBottom:8,fontWeight:600}}>¿Requiere área?</label>
            <div style={{display:'flex',gap:16}}>
              {[true,false].map(v=>(
                <label key={String(v)} style={{display:'flex',alignItems:'center',gap:6,fontSize:13,cursor:'pointer'}}>
                  <input type="radio" checked={modalDisc.requiereArea===v} onChange={()=>setModalDisc(x=>({...x,requiereArea:v}))} style={{cursor:'pointer'}}/>
                  {v?'Sí (Modelado, Documentación, Cómputos)':'No (ADM, COORD, PRES, OBRA)'}
                </label>
              ))}
            </div>
          </div>
          <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
            <Btn variant="secondary" onClick={()=>setModalDisc(null)}>Cancelar</Btn>
            <Btn onClick={()=>{modalDisc.id?editarDisciplina(modalDisc.id,modalDisc):agregarDisciplina(modalDisc);setModalDisc(null)}}>Guardar</Btn>
          </div>
        </Modal>
      )}
    </PageWrap></Layout>
  )
}

export function Usuarios(){
  const{usuarios,usuarioActual,editarHorarioUsuario,cambiarRolUsuario,confirmar}=useStore()
  const[nuevo,setNuevo]=useState({nombre:'',email:'',pass:'',rol:'usuario',color:'#5B9BD5'})
  const[creando,setCreando]=useState(false)
  const[error,setError]=useState('')
  const[ok,setOk]=useState('')
  const[resetEmail,setResetEmail]=useState(null)
  const[editandoHorario,setEditandoHorario]=useState(null) // {id, horaEntrada, horaSalida, almuerzoHoras}
  const isAdmin=usuarioActual?.rol==='admin'
  const COLORES=['#5B9BD5','#27AE60','#8E44AD','#F39C12','#C0392B','#16A085','#2980B9','#D35400']

  const handleCrear=async()=>{
    if(!nuevo.nombre||!nuevo.email||!nuevo.pass){setError('Completá todos los campos');return}
    setCreando(true);setError('')
    try{
      const{createUserWithEmailAndPassword}=await import('firebase/auth')
      const{auth}=await import('../../firebase')
      const{doc,setDoc}=await import('firebase/firestore')
      const{db}=await import('../../firebase')
      const cred=await createUserWithEmailAndPassword(auth,nuevo.email,nuevo.pass)
      const u={id:cred.user.uid,nombre:nuevo.nombre,iniciales:nuevo.nombre.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase(),email:nuevo.email,rol:nuevo.rol,color:nuevo.color}
      await setDoc(doc(db,'usuarios',u.id),u)
      setOk(`${nuevo.nombre} creado`)
      setNuevo({nombre:'',email:'',pass:'',rol:'usuario',color:'#5B9BD5'})
      setTimeout(()=>setOk(''),3000)
    }catch(e){ setError(e.code==='auth/email-already-in-use'?'Ese email ya existe':e.message) }
    setCreando(false)
  }

  const handleBorrar=async(u)=>{
    const ok=await confirmar({titulo:'Eliminar usuario',peligro:true,textoOk:'Eliminar',
      mensaje:`${u.nombre} perderá el acceso a la app. Esta acción no se puede deshacer.`})
    if(!ok)return
    try{
      const{db}=await import('../../firebase')
      const{doc,deleteDoc}=await import('firebase/firestore')
      await deleteDoc(doc(db,'usuarios',u.id))
      setOk(`${u.nombre} eliminado`); setTimeout(()=>setOk(''),3000)
    }catch(e){ setError(e.message) }
  }

  const handleResetPass=async(email)=>{
    try{
      const{sendPasswordResetEmail}=await import('firebase/auth')
      const{auth}=await import('../../firebase')
      await sendPasswordResetEmail(auth,email)
      setResetEmail(email); setTimeout(()=>setResetEmail(null),5000)
    }catch(e){ setError(e.message) }
  }

  const sel={width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box',marginBottom:12}
  return(
    <Layout><PageWrap>
      <Topbar title="Usuarios" subtitle="Gestión del equipo"/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 360px',gap:20}}>
        <Card>
          <CardTitle>Equipo actual</CardTitle>
          {ok&&<p style={{fontSize:12,color:'#16a34a',marginBottom:12,padding:'8px 12px',background:'#f0fdf4',borderRadius:3}}>{ok}</p>}
          {resetEmail&&<p style={{fontSize:12,color:'#2563eb',marginBottom:12,padding:'8px 12px',background:'#eff6ff',borderRadius:3}}>✓ Email de reseteo enviado a {resetEmail}</p>}
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
            <thead><tr style={{borderBottom:'0.5px solid var(--nd-border)'}}>
              {['Usuario','Email','Rol','Acciones'].map(h=><th key={h} style={{textAlign:'left',padding:'7px 0',fontSize:11,fontWeight:600,color:'var(--nd-ink-3)'}}>{h}</th>)}
            </tr></thead>
            <tbody>
              {usuarios.map(u=>(
                <tr key={u.id} style={{borderBottom:'0.5px solid var(--nd-border)'}}>
                  <td style={{padding:'10px 0'}}><div style={{display:'flex',alignItems:'center',gap:10}}>
                    <div style={{width:32,height:32,borderRadius:'50%',background:u.color||'var(--nd-mid)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:'#fff',fontFamily:'var(--font-title)'}}>{u.iniciales}</div>
                    <span style={{fontWeight:600}}>{u.nombre}</span>
                  </div></td>
                  <td style={{padding:'10px 0',color:'var(--nd-ink-3)',fontSize:12}}>{u.email}</td>
                  <td style={{padding:'10px 0'}}>
                    {isAdmin && u.id!==usuarioActual?.id ? (
                      <select value={u.rol||'usuario'} onChange={e=>cambiarRolUsuario(u.id,e.target.value)}
                        style={{fontSize:11,padding:'3px 8px',borderRadius:3,border:'0.5px solid var(--nd-border2)',background:'#fff',color:'var(--nd-ink-2)',cursor:'pointer'}}>
                        <option value="usuario">usuario</option>
                        <option value="admin">admin</option>
                        <option value="visor">visor</option>
                      </select>
                    ) : (
                      <Badge color={u.rol==='admin'?'mid':'soft'}>{u.rol}</Badge>
                    )}
                  </td>
                  <td style={{padding:'10px 0'}}>
                    {isAdmin&&u.id!==usuarioActual?.id&&<div style={{display:'flex',gap:6}}>
                      <button onClick={()=>setEditandoHorario({id:u.id,horaEntrada:u.horaEntrada||'09:00',horaSalida:u.horaSalida||'18:00',almuerzoHoras:u.almuerzoHoras??1})} style={{fontSize:11,padding:'3px 8px',borderRadius:3,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-2)',cursor:'pointer'}}>Horario</button>
                      <button onClick={()=>handleResetPass(u.email)} style={{fontSize:11,padding:'3px 8px',borderRadius:3,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-2)',cursor:'pointer'}}>Reset pass</button>
                      <button onClick={()=>handleBorrar(u)} style={{fontSize:11,padding:'3px 8px',borderRadius:3,border:'0.5px solid rgba(220,38,38,0.3)',background:'rgba(220,38,38,0.05)',color:'var(--nd-danger-ink)',cursor:'pointer'}}>Borrar</button>
                    </div>}
                    {u.id===usuarioActual?.id&&<div style={{display:'flex',gap:6}}>
                      <button onClick={()=>setEditandoHorario({id:u.id,horaEntrada:u.horaEntrada||'09:00',horaSalida:u.horaSalida||'18:00',almuerzoHoras:u.almuerzoHoras??1})} style={{fontSize:11,padding:'3px 8px',borderRadius:3,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-2)',cursor:'pointer'}}>Horario</button>
                      <span style={{fontSize:11,color:'var(--nd-ink-4)',alignSelf:'center'}}>Vos</span>
                    </div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{fontSize:11,color:'var(--nd-ink-4)',marginTop:12}}>"Reset pass" envía un email para que el usuario cambie su contraseña.</p>
        </Card>
        {isAdmin&&<Card>
          <CardTitle>Agregar usuario</CardTitle>
          <label className="nd-label">Nombre completo</label>
          <input value={nuevo.nombre} onChange={e=>setNuevo(x=>({...x,nombre:e.target.value}))} placeholder="Ej: Ana Pérez" style={sel}/>
          <label className="nd-label">Email</label>
          <input type="email" value={nuevo.email} onChange={e=>setNuevo(x=>({...x,email:e.target.value}))} placeholder="fb@empresa.com" style={sel}/>
          <label className="nd-label">Contraseña inicial</label>
          <input type="password" value={nuevo.pass} onChange={e=>setNuevo(x=>({...x,pass:e.target.value}))} placeholder="Mínimo 6 caracteres" style={sel}/>
          <label className="nd-label">Rol</label>
          <select value={nuevo.rol} onChange={e=>setNuevo(x=>({...x,rol:e.target.value}))} style={sel}>
            <option value="usuario">Usuario — puede cargar horas</option>
            <option value="admin">Admin — acceso total</option>
            <option value="visor">Visor — solo ve reportes</option>
          </select>
          <label style={{fontSize:12,color:'var(--nd-ink-2)',display:'block',marginBottom:8,fontWeight:600}}>Color</label>
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:14}}>
            {COLORES.map(c=>(
              <div key={c} onClick={()=>setNuevo(x=>({...x,color:c}))} style={{width:28,height:28,borderRadius:'50%',background:c,cursor:'pointer',border:nuevo.color===c?'3px solid var(--nd-black)':'2px solid transparent'}}/>
            ))}
          </div>
          {error&&<p style={{fontSize:12,color:'var(--nd-danger-ink)',marginBottom:8}}>{error}</p>}
          <button onClick={handleCrear} disabled={creando} style={{width:'100%',height:36,background:'var(--nd-black)',color:'var(--nd-light)',border:'none',borderRadius:3,fontSize:13,fontWeight:700,cursor:'pointer',fontFamily:'var(--font-title)',opacity:creando?0.7:1}}>
            {creando?'Creando...':'Crear usuario'}
          </button>
        </Card>}
      </div>

      {editandoHorario&&(
        <div style={{position:'fixed',inset:0,background:'rgba(28,38,40,0.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}} onClick={()=>setEditandoHorario(null)}>
          <div style={{background:'#fff',borderRadius:4,padding:'28px',width:340}} onClick={e=>e.stopPropagation()}>
            <h2 style={{fontFamily:'var(--font-title)',fontSize:17,fontWeight:700,marginBottom:20}}>
              Horario — {usuarios.find(u=>u.id===editandoHorario.id)?.nombre}
            </h2>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:14}}>
              <div>
                <label className="nd-label">Entrada</label>
                <input type="time" value={editandoHorario.horaEntrada} onChange={e=>setEditandoHorario(x=>({...x,horaEntrada:e.target.value}))} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid #ddd',borderRadius:3,fontSize:13,boxSizing:'border-box'}}/>
              </div>
              <div>
                <label className="nd-label">Salida</label>
                <input type="time" value={editandoHorario.horaSalida} onChange={e=>setEditandoHorario(x=>({...x,horaSalida:e.target.value}))} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid #ddd',borderRadius:3,fontSize:13,boxSizing:'border-box'}}/>
              </div>
            </div>
            <div style={{marginBottom:16}}>
              <label className="nd-label">Almuerzo (horas)</label>
              <input type="number" step="0.5" min="0" max="3" value={editandoHorario.almuerzoHoras} onChange={e=>setEditandoHorario(x=>({...x,almuerzoHoras:parseFloat(e.target.value)}))} style={{width:80,height:36,padding:'0 10px',border:'0.5px solid #ddd',borderRadius:3,fontSize:13,boxSizing:'border-box'}}/>
            </div>
            {(()=>{
              const[eh,em]=editandoHorario.horaEntrada.split(':').map(Number)
              const[sh,sm]=editandoHorario.horaSalida.split(':').map(Number)
              const hh=((sh+sm/60)-(eh+em/60)-(editandoHorario.almuerzoHoras||0)).toFixed(1)
              return <div style={{background:'rgba(61,101,123,0.06)',borderRadius:4,padding:'10px 14px',marginBottom:20,fontSize:12,color:'var(--nd-ink-2)'}}>
                Jornada efectiva: <strong style={{color:'var(--nd-mid)'}}>{hh}h/día</strong>
              </div>
            })()}
            <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
              <button onClick={()=>setEditandoHorario(null)} style={{height:34,padding:'0 14px',borderRadius:3,fontSize:13,border:'0.5px solid #ddd',background:'transparent',cursor:'pointer'}}>Cancelar</button>
              <button onClick={()=>{
                editarHorarioUsuario(editandoHorario.id,{horaEntrada:editandoHorario.horaEntrada,horaSalida:editandoHorario.horaSalida,almuerzoHoras:editandoHorario.almuerzoHoras})
                setEditandoHorario(null)
                setOk('Horario guardado')
                setTimeout(()=>setOk(''),2000)
              }} style={{height:34,padding:'0 14px',borderRadius:3,fontSize:13,background:'var(--nd-black)',color:'var(--nd-light)',border:'none',cursor:'pointer',fontWeight:600,fontFamily:'var(--font-title)'}}>Guardar</button>
            </div>
          </div>
        </div>
      )}

    </PageWrap></Layout>
  )
}

export function TiempoLibre(){
  const{tiempoLibre,editarTiempoLibre,usuarios,agregarFeriado,eliminarFeriado,agregarDiaNoLab,eliminarDiaNoLab,agregarDiaEstudio,eliminarDiaEstudio}=useStore()
  const[nuevoFeriado,setNuevoFeriado]=useState('')
  const[nuevoNoLab,setNuevoNoLab]=useState('')
  const[tabUser,setTabUser]=useState(usuarios[0]?.id)
  const[nuevoEstudio,setNuevoEstudio]=useState('')
  const tl=tiempoLibre
  const[eh,em]=(tl.horaEntrada||'09:00').split(':').map(Number)
  const[sh,sm]=(tl.horaSalida||'18:00').split(':').map(Number)
  const hhDia=((sh+sm/60)-(eh+em/60)-(tl.almuerzoHoras||1)).toFixed(1)
  const inp={flex:1,height:34,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:13,boxSizing:'border-box'}

  return(
    <Layout><PageWrap>
      <Topbar title="Tiempo libre" subtitle="Horario, feriados y días especiales"/>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20}}>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Card>
            <CardTitle>Horario laboral</CardTitle>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
              <div><label className="nd-label">Entrada</label>
                <input type="time" value={tl.horaEntrada} onChange={e=>editarTiempoLibre({horaEntrada:e.target.value})} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:14,boxSizing:'border-box'}}/></div>
              <div><label className="nd-label">Salida</label>
                <input type="time" value={tl.horaSalida} onChange={e=>editarTiempoLibre({horaSalida:e.target.value})} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:14,boxSizing:'border-box'}}/></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:16}}>
              <div><label className="nd-label">Almuerzo desde</label>
                <input type="time" value={tl.almuerzoInicio||'13:00'} onChange={e=>{
                  const ini=e.target.value, fin=tl.almuerzoFin||'14:00'
                  const[ih,im]=ini.split(':').map(Number); const[fh,fm]=fin.split(':').map(Number)
                  const horas=Math.max(0,((fh+fm/60)-(ih+im/60)))
                  editarTiempoLibre({almuerzoInicio:ini,almuerzoHoras:+horas.toFixed(2)})
                }} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:14,boxSizing:'border-box'}}/></div>
              <div><label className="nd-label">Almuerzo hasta</label>
                <input type="time" value={tl.almuerzoFin||'14:00'} onChange={e=>{
                  const fin=e.target.value, ini=tl.almuerzoInicio||'13:00'
                  const[ih,im]=ini.split(':').map(Number); const[fh,fm]=fin.split(':').map(Number)
                  const horas=Math.max(0,((fh+fm/60)-(ih+im/60)))
                  editarTiempoLibre({almuerzoFin:fin,almuerzoHoras:+horas.toFixed(2)})
                }} style={{width:'100%',height:36,padding:'0 10px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:14,boxSizing:'border-box'}}/></div>
            </div>
            <div style={{background:'rgba(61,101,123,0.06)',borderRadius:4,padding:'14px 18px'}}>
              <p style={{fontSize:11,color:'var(--nd-ink-3)',marginBottom:4}}>Jornada efectiva</p>
              <p style={{fontFamily:'var(--font-title)',fontSize:32,fontWeight:700,color:'var(--nd-mid)',lineHeight:1}}>{hhDia}<span style={{fontSize:14,fontWeight:500}}> h/día</span></p>
              <p style={{fontSize:11,color:'var(--nd-ink-3)',marginTop:6}}>{tl.horaEntrada} → {tl.horaSalida} · almuerzo {tl.almuerzoInicio||'13:00'}–{tl.almuerzoFin||'14:00'} ({tl.almuerzoHoras}h)</p>
              <p style={{fontSize:10.5,color:'var(--nd-ink-4)',marginTop:8,lineHeight:1.4}}>El timer descuenta automáticamente la franja de almuerzo de las tareas que la crucen. La carga manual no se ajusta.</p>
            </div>
          </Card>
          <Card>
            <CardTitle>Días no laborables</CardTitle>
            <p style={{fontSize:12,color:'var(--nd-ink-3)',marginBottom:10}}>Días en que la oficina no trabaja. Se descuentan del disponible de todos.</p>
            <div style={{display:'flex',gap:8,marginBottom:10}}>
              <input type="date" value={nuevoNoLab} onChange={e=>setNuevoNoLab(e.target.value)} style={inp}/>
              <Btn onClick={()=>{if(nuevoNoLab){agregarDiaNoLab(nuevoNoLab);setNuevoNoLab('')}}}><Plus size={13}/></Btn>
            </div>
            {(tl.diasNoLaborables||[]).map(f=>(
              <div key={f} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'6px 0',borderBottom:'0.5px solid var(--nd-border)',fontSize:13}}>
                <span style={{color:'var(--nd-ink-2)'}}>{f}</span>
                <button onClick={()=>eliminarDiaNoLab(f)} style={{background:'none',border:'none',color:'var(--nd-danger-ink)',cursor:'pointer',fontSize:16}}>×</button>
              </div>
            ))}
            {!(tl.diasNoLaborables||[]).length&&<p style={{color:'var(--nd-ink-4)',fontSize:12,marginTop:8}}>Sin días cargados</p>}
          </Card>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <Card style={{maxHeight:400,overflowY:'auto'}}>
            <CardTitle>Feriados</CardTitle>
            <div style={{display:'flex',gap:8,marginBottom:10}}>
              <input type="date" value={nuevoFeriado} onChange={e=>setNuevoFeriado(e.target.value)} style={inp}/>
              <Btn onClick={()=>{if(nuevoFeriado&&!tl.feriados.includes(nuevoFeriado)){agregarFeriado(nuevoFeriado);setNuevoFeriado('')}}}><Plus size={13}/></Btn>
            </div>
            {tl.feriados.map(f=>(
              <div key={f} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'5px 0',borderBottom:'0.5px solid var(--nd-border)',fontSize:13}}>
                <span style={{color:'var(--nd-ink-2)'}}>{f}</span>
                <button onClick={()=>eliminarFeriado(f)} title="Quitar feriado" aria-label={`Quitar feriado ${f}`} style={{background:'none',border:'none',color:'var(--nd-danger-ink)',cursor:'pointer',fontSize:16}}>×</button>
              </div>
            ))}
          </Card>
          <Card>
            <CardTitle>Días de estudio por usuario</CardTitle>
            <div style={{display:'flex',gap:4,marginBottom:12}}>
              {usuarios.map(u=>(
                <button key={u.id} onClick={()=>setTabUser(u.id)} style={{padding:'5px 12px',borderRadius:3,fontSize:12,fontWeight:600,border:'0.5px solid var(--nd-border2)',background:tabUser===u.id?(u.color||'var(--nd-mid)'):'transparent',color:tabUser===u.id?'#fff':'#888',cursor:'pointer',fontFamily:'var(--font-title)'}}>
                  {u.nombre.split(' ')[0]}
                </button>
              ))}
            </div>
            <div style={{display:'flex',gap:8,marginBottom:10}}>
              <input type="date" value={nuevoEstudio} onChange={e=>setNuevoEstudio(e.target.value)} style={inp}/>
              <Btn onClick={()=>{if(nuevoEstudio){agregarDiaEstudio(tabUser,nuevoEstudio);setNuevoEstudio('')}}}><Plus size={13}/></Btn>
            </div>
            {(tl.diasEstudioPorUsuario?.[tabUser]||[]).map(d=>(
              <div key={d} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'5px 0',borderBottom:'0.5px solid var(--nd-border)',fontSize:13}}>
                <span style={{color:'var(--nd-ink-2)'}}>{d}</span>
                <button onClick={()=>eliminarDiaEstudio(tabUser,d)} style={{background:'none',border:'none',color:'var(--nd-danger-ink)',cursor:'pointer',fontSize:16}}>×</button>
              </div>
            ))}
            {!(tl.diasEstudioPorUsuario?.[tabUser]||[]).length&&<p style={{color:'var(--nd-ink-4)',fontSize:12,marginTop:8}}>Sin días cargados</p>}
          </Card>
        </div>
      </div>
    </PageWrap></Layout>
  )
}
