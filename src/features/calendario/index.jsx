import React,{useState}from'react'
import{useStore}from'../../store/useStore'
import{Layout,PageWrap,Topbar,Card,Segmented,IconBtn}from'../../components'
import{ChevronLeft,ChevronRight}from'lucide-react'
import{format,parseISO,startOfMonth,endOfMonth,startOfWeek,endOfWeek,eachDayOfInterval,getDay,addMonths,subMonths,addWeeks,subWeeks,isToday}from'date-fns'
import{es}from'date-fns/locale'

const DS=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']

export function Calendario(){
  const{registros,usuarioActual,disciplinas,tiempoLibre}=useStore()
  const isAdmin=usuarioActual?.rol==='admin'
  const[ref,setRef]=useState(new Date())
  const[vista,setVista]=useState('mes')
  const misReg=isAdmin?registros:registros.filter(r=>r.usuarioId===usuarioActual?.id)
  const discMap=Object.fromEntries(disciplinas.map(d=>[d.id,d]))
  const feriados=new Set(tiempoLibre.feriados||[])
  const noLab=new Set(tiempoLibre.diasNoLaborables||[])
  const porDia={}
  misReg.forEach(r=>{if(!porDia[r.fecha])porDia[r.fecha]={horas:0,regs:[]};porDia[r.fecha].horas+=r.horas;porDia[r.fecha].regs.push(r)})
  const prev=()=>vista==='mes'?setRef(subMonths(ref,1)):setRef(subWeeks(ref,1))
  const next=()=>vista==='mes'?setRef(addMonths(ref,1)):setRef(addWeeks(ref,1))
  const dias=vista==='mes'
    ?eachDayOfInterval({start:startOfMonth(ref),end:endOfMonth(ref)})
    :eachDayOfInterval({start:startOfWeek(ref,{weekStartsOn:1}),end:endOfWeek(ref,{weekStartsOn:1})})
  const offset=vista==='mes'?(getDay(startOfMonth(ref))+6)%7:0
  // Total y días del período que se está viendo (antes sumaba todo el historial)
  const clavesVisibles=new Set(dias.map(d=>format(d,'yyyy-MM-dd')))
  const regsPeriodo=misReg.filter(r=>clavesVisibles.has(r.fecha))
  const totalPeriodo=regsPeriodo.reduce((a,r)=>a+(+r.horas||0),0)
  const diasConRegistro=new Set(regsPeriodo.map(r=>r.fecha)).size

  return(
    <Layout><PageWrap>
      <Topbar title="Calendario" subtitle={isAdmin?'Horas de todo el equipo por día':'Mis horas por día'}/>
      <div style={{marginBottom:12}}><Segmented label="Vista" value={vista} onChange={setVista} options={[['mes','Mes'],['semana','Semana']]}/></div>

      <Card style={{padding:'20px 20px 16px'}}>
        {/* Header nav */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:16}}>
          <IconBtn icon={ChevronLeft} title="Anterior" onClick={prev} size={18}/>
          <h2 style={{fontFamily:'var(--font-title)',fontSize:19,fontWeight:700,textTransform:'capitalize',color:'var(--nd-black)'}}>
            {vista==='mes'?format(ref,'MMMM yyyy',{locale:es}):`Semana del ${format(startOfWeek(ref,{weekStartsOn:1}),'d MMM',{locale:es})} al ${format(endOfWeek(ref,{weekStartsOn:1}),'d MMM yyyy',{locale:es})}`}
          </h2>
          <IconBtn icon={ChevronRight} title="Siguiente" onClick={next} size={18}/>
        </div>

        {vista==='mes'&&(
          <>
            {/* Días de la semana header */}
            <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:3,marginBottom:3}}>
              {DS.map(d=>(
                <div key={d} style={{textAlign:'center',fontSize:11,color:'var(--nd-mid)',fontWeight:700,padding:'7px 0',fontFamily:'var(--font-title)',letterSpacing:'0.06em',background:'rgba(61,101,123,0.07)',borderRadius:3}}>
                  {d}
                </div>
              ))}
            </div>
            {/* Grid días */}
            <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:3}}>
              {Array.from({length:offset}).map((_,i)=><div key={'e'+i} style={{minHeight:100}}/>)}
              {dias.map(dia=>{
                const k=format(dia,'yyyy-MM-dd')
                const data=porDia[k]
                const esFinde=[0,6].includes(getDay(dia))
                const esFeriado=feriados.has(k)||noLab.has(k)
                const esHoy=isToday(dia)
                return(
                  <div key={k} style={{
                    padding:'9px 8px 8px',
                    borderRadius:3,
                    minHeight:100,
                    border:`0.5px solid ${esHoy?'var(--nd-mid)':esFeriado?'rgba(255,110,66,0.5)':data?'rgba(61,101,123,0.25)':'var(--nd-border)'}`,
                    background:esHoy?'rgba(61,101,123,0.05)':esFeriado?'rgba(255,110,66,0.06)':data?'rgba(91,155,213,0.04)':esFinde?'rgba(0,0,0,0.015)':'#fff',
                    boxSizing:'border-box',
                  }}>
                    <div style={{fontFamily:'var(--font-title)',fontSize:13,fontWeight:esHoy?700:500,color:esHoy?'var(--nd-mid)':esFeriado?'var(--nd-amber-ink)':esFinde?'#ccc':'var(--nd-black)',marginBottom:2}}>
                      {format(dia,'d')}
                    </div>
                    {esFeriado&&<div style={{fontSize:9,color:'var(--nd-amber-ink)',fontWeight:700,letterSpacing:'0.05em',marginBottom:4}}>FERIADO</div>}
                    {data&&<>
                      <div style={{fontFamily:'var(--font-title)',fontSize:16,fontWeight:700,color:'var(--nd-mid)',lineHeight:1,marginTop:4}}>
                        {data.horas.toFixed(1)}<span style={{fontSize:11,fontWeight:500}}>h</span>
                      </div>
                      {/* Chips disciplinas */}
                      <div style={{display:'flex',gap:3,marginTop:6,flexWrap:'wrap'}}>
                        {[...new Set(data.regs.map(r=>r.disciplinaId))].slice(0,5).map(id=>{
                          const disc=discMap[id]
                          return disc?<div key={id} style={{width:8,height:8,borderRadius:2,background:disc.color||'#7F8C8D',flexShrink:0}} title={disc.codigo}/>:null
                        })}
                      </div>
                    </>}
                  </div>
                )
              })}
            </div>
          </>
        )}

        {vista==='semana'&&(
          <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:8}}>
            {dias.map(dia=>{
              const k=format(dia,'yyyy-MM-dd')
              const data=porDia[k]
              const esFeriado=feriados.has(k)||noLab.has(k)
              const esHoy=isToday(dia)
              const esFinde=[0,6].includes(getDay(dia))
              return(
                <div key={k} style={{
                  border:`0.5px solid ${esHoy?'var(--nd-mid)':esFeriado?'rgba(255,110,66,0.5)':'var(--nd-border)'}`,
                  borderRadius:4,padding:'14px 12px',minHeight:240,
                  background:esFeriado?'rgba(255,110,66,0.04)':esHoy?'rgba(61,101,123,0.04)':'#fff',
                }}>
                  <div style={{fontFamily:'var(--font-title)',fontSize:10,fontWeight:700,color:esFinde?'var(--nd-ink-4)':'var(--nd-soft)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:4}}>{format(dia,'EEEE',{locale:es})}</div>
                  <div style={{fontFamily:'var(--font-title)',fontSize:24,fontWeight:700,color:esHoy?'var(--nd-mid)':esFeriado?'var(--nd-amber-ink)':'var(--nd-black)',lineHeight:1,marginBottom:4}}>{format(dia,'d')}</div>
                  {esFeriado&&<div style={{fontSize:9,color:'var(--nd-amber-ink)',fontWeight:700,letterSpacing:'0.05em',marginBottom:8}}>FERIADO</div>}
                  {data?<>
                    <div style={{fontFamily:'var(--font-title)',fontSize:22,fontWeight:700,color:'var(--nd-mid)',marginTop:8,marginBottom:8}}>
                      {data.horas.toFixed(1)}<span style={{fontSize:13,fontWeight:500}}>h</span>
                    </div>
                    {data.regs.slice(0,5).map(r=>{
                      const disc=discMap[r.disciplinaId]
                      return(
                        <div key={r.id} style={{display:'flex',alignItems:'center',gap:5,padding:'3px 7px',borderRadius:3,marginBottom:3,borderLeft:`3px solid ${disc?.color||'#7F8C8D'}`,background:(disc?.color||'#7F8C8D')+'12'}}>
                          <span style={{fontSize:10,fontWeight:700,color:disc?.color||'#7F8C8D',fontFamily:'var(--font-title)'}}>{disc?.codigo}</span>
                          <span style={{fontSize:10,color:'var(--nd-ink-3)',marginLeft:'auto'}}>{r.horas}h</span>
                        </div>
                      )
                    })}
                    {data.regs.length>5&&<div style={{fontSize:10,color:'var(--nd-ink-3)',marginTop:3}}>+{data.regs.length-5} más</div>}
                  </>:<div style={{marginTop:16,fontSize:12,color:esFinde?'var(--nd-ink-4)':'var(--nd-ink-4)',fontStyle:'italic'}}>{esFinde?'Fin de semana':'Sin registros'}</div>}
                </div>
              )
            })}
          </div>
        )}

        {/* Footer */}
        <div style={{display:'flex',gap:20,marginTop:14,paddingTop:12,borderTop:'0.5px solid var(--nd-border)',fontSize:12,alignItems:'center',flexWrap:'wrap'}}>
          <span style={{color:'var(--nd-ink-2)'}}>Total del período: <strong style={{color:'var(--nd-black)'}}>{totalPeriodo.toFixed(1)}h</strong></span>
          <span style={{color:'var(--nd-ink-2)'}}>Días con registro: <strong style={{color:'var(--nd-black)'}}>{diasConRegistro}</strong></span>
          <div style={{display:'flex',alignItems:'center',gap:5,marginLeft:'auto'}}>
            <div style={{width:10,height:10,borderRadius:2,background:'rgba(255,110,66,0.35)',border:'1px solid var(--nd-amber)'}}/>
            <span style={{fontSize:11,color:'var(--nd-ink-3)'}}>Feriado</span>
          </div>
        </div>
      </Card>
    </PageWrap></Layout>
  )
}
