import React,{useState}from'react'
import{useStore}from'../../store/useStore'
import{Layout,PageWrap,Topbar,Card,CardTitle,Btn,Avatar}from'../../components'

const PALETA=['#5B9BD5','#7F8C8D','#C0392B','#2980B9','#F4C430','#E74C3C','#8E44AD','#27AE60','#795548','#F39C12','#90A4AE','#16A085','#D35400','#2C3E50','#1ABC9C','#E91E63']

export function Perfil(){
  const{usuarioActual,editarColorUsuario}=useStore()
  const[color,setColor]=useState(usuarioActual?.color||'#5B9BD5')
  const[saved,setSaved]=useState(false)
  const handleSave=()=>{ editarColorUsuario(usuarioActual.id,color); setSaved(true); setTimeout(()=>setSaved(false),2000) }
  return(
    <Layout><PageWrap>
      <Topbar title="Mi perfil"/>
      <div style={{maxWidth:480}}>
        <Card>
          <div style={{display:'flex',alignItems:'center',gap:20,marginBottom:28,paddingBottom:20,borderBottom:'0.5px solid var(--nd-border)'}}>
            <Avatar iniciales={usuarioActual?.iniciales} color={color} size={64}/>
            <div>
              <h2 style={{fontFamily:'var(--font-title)',fontSize:20,fontWeight:700}}>{usuarioActual?.nombre}</h2>
              <p style={{fontSize:13,color:'var(--nd-ink-3)',marginTop:4}}>{usuarioActual?.email}</p>
              <span style={{fontSize:11,padding:'2px 8px',borderRadius:3,background:usuarioActual?.rol==='admin'?'rgba(61,101,123,0.12)':'rgba(0,0,0,0.05)',color:usuarioActual?.rol==='admin'?'var(--nd-mid)':'var(--nd-ink-3)',fontWeight:600,marginTop:6,display:'inline-block'}}>{usuarioActual?.rol}</span>
            </div>
          </div>
          <CardTitle>Color de perfil</CardTitle>
          <p style={{fontSize:12,color:'var(--nd-ink-3)',marginBottom:14}}>Aparece en historial, dashboard y métricas para identificar tus registros.</p>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:14}}>
            {PALETA.map(c=>(
              <button key={c} onClick={()=>setColor(c)} title={`Usar ${c}`} aria-label={`Color ${c}`} aria-pressed={color===c} style={{width:32,height:32,borderRadius:4,background:c,border:color===c?'3px solid var(--nd-black)':'2px solid transparent',cursor:'pointer'}}/>
            ))}
          </div>
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:20}}>
            <label style={{fontSize:12,color:'var(--nd-ink-2)',fontWeight:600}}>Personalizado:</label>
            <input type="color" value={color} onChange={e=>setColor(e.target.value)} style={{width:40,height:32,padding:2,border:'0.5px solid var(--nd-border2)',borderRadius:3,cursor:'pointer'}}/>
            <span style={{fontSize:12,color:'var(--nd-ink-3)',fontFamily:'var(--font-mono)'}}>{color}</span>
            <Avatar iniciales={usuarioActual?.iniciales} color={color} size={36}/>
          </div>
          <Btn onClick={handleSave} style={{width:'100%',justifyContent:'center'}}>{saved?'Guardado':'Guardar color'}</Btn>
        </Card>
      </div>
    </PageWrap></Layout>
  )
}
