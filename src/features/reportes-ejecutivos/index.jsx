import React,{useState,useCallback,useEffect,useRef}from'react'
import GridLayout from'react-grid-layout'
import'react-grid-layout/css/styles.css'
import'react-resizable/css/styles.css'
import{useStore}from'../../store/useStore'
import{Layout,PageWrap,Topbar,Btn}from'../../components'
import{DonutChart,StackedBarChart,DiscLegend,ComparadorLineChart}from'../../components/charts'
import{calcularHHm2,calcularOcupacion,agruparHHporFechaYDisc,curvaAcumulada,hoy,fechaLocal,exportPDF}from'../../utils'
import{setItem,getCol,deleteItem}from'../../services/firebase'
import{FileDown,Plus,Save,Trash2,Edit2,EyeOff,Eye,Lock,Unlock}from'lucide-react'
import{ResponsiveContainer,AreaChart,Area,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid}from'recharts'

const COLS=24, ROW_H=20

const BLOQUES_DEF=[
  {tipo:'kpis',          titulo:'Resumen del período',           w:24,h:6,  icono:'📊',desc:'Totales, días, disciplinas y HH/m²'},
  {tipo:'distribucion',  titulo:'Distribución por disciplina',   w:8, h:11, icono:'🍩',desc:'Donut + barras con porcentajes'},
  {tipo:'evolucion',     titulo:'Evolución semanal',             w:12,h:11, icono:'📈',desc:'Barras apiladas por semana'},
  {tipo:'evolucion_dia', titulo:'Evolución diaria',              w:12,h:10, icono:'📉',desc:'Línea de horas por día'},
  {tipo:'curvas',        titulo:'Progreso acumulado',            w:24,h:11, icono:'〰️',desc:'Curvas de HH acumuladas por proyecto'},
  {tipo:'proyecto_card', titulo:'Resumen de proyecto',           w:8, h:9,  icono:'🏗️',desc:'KPIs + distribución de una obra'},
  {tipo:'fases',         titulo:'Horas por fase',                w:8, h:9,  icono:'🔄',desc:'Diseño, Proyecto y Construcción'},
  {tipo:'areas',         titulo:'Horas por área',                w:8, h:9,  icono:'🔧',desc:'Modelado, Documentación y Cómputos'},
  {tipo:'personas',      titulo:'Horas por integrante',          w:8, h:9,  icono:'👤',desc:'Distribución entre el equipo'},
  {tipo:'ocupacion',     titulo:'Ocupación del equipo',          w:24,h:9,  icono:'👥',desc:'Porcentaje de ocupación del mes'},
  {tipo:'hhm2',          titulo:'Productividad HH/m²',           w:24,h:11, icono:'📐',desc:'Ratio de horas por m² por disciplina'},
  {tipo:'actividades',   titulo:'Detalle de actividades',        w:24,h:13, icono:'📋',desc:'Tabla de registros del período'},
]

const FD={proyectoId:'todos',usuarioId:'',desde:'',hasta:''}

// ── LineaSVG — Recharts AreaChart ─────────────────────────────────────────
function LineaSVG({datos,color='#3d657b',height=80}){
  if(!datos||datos.length<2)return<p style={{color:'var(--nd-ink-4)',fontSize:11,textAlign:'center',padding:'20px 0',fontStyle:'italic'}}>Sin datos suficientes</p>
  return(
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={datos} margin={{top:8,right:8,left:-30,bottom:0}}>
        <defs>
          <linearGradient id="lineasvg-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.2}/>
            <stop offset="100%" stopColor={color} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" vertical={false}/>
        <XAxis dataKey="f" tick={{fontSize:9,fill:'#bbb'}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
        <YAxis tick={{fontSize:9,fill:'#bbb'}} axisLine={false} tickLine={false}/>
        <Tooltip
          contentStyle={{fontSize:11,fontFamily:'var(--font-body)',borderRadius:4,border:'0.5px solid var(--nd-border2)'}}
          formatter={v=>[`${v}h`,'Horas']}
        />
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2}
          fill="url(#lineasvg-grad)"
          dot={{r:3,fill:'#fff',stroke:color,strokeWidth:2}}
          activeDot={{r:4}}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ── Contexto ──────────────────────────────────────────────────────────────
function Contexto({f,proyectos,usuarios}){
  const pts=[]
  if(f.proyectoId==='todos')pts.push('Todos los proyectos')
  else{const p=proyectos.find(x=>x.id===f.proyectoId);if(p)pts.push(`${p.codigo} · ${p.nombre}`)}
  if(f.usuarioId){const u=usuarios.find(x=>x.id===f.usuarioId);if(u)pts.push(u.nombre)}
  if(f.desde&&f.hasta)pts.push(`${f.desde} → ${f.hasta}`)
  else if(f.desde)pts.push(`desde ${f.desde}`)
  else if(f.hasta)pts.push(`hasta ${f.hasta}`)
  if(!pts.length)return null
  return<p style={{fontSize:10,color:'var(--nd-ink-3)',marginBottom:10,fontStyle:'italic'}}>{pts.join(' · ')}</p>
}

// ── Contenidos ────────────────────────────────────────────────────────────
function Empty({msg='Sin datos para el período'}){
  return<div style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:60}}>
    <p style={{color:'var(--nd-ink-4)',fontSize:12,fontStyle:'italic'}}>{msg}</p>
  </div>
}

function ContenidoKpis({regs,proyectos,disciplinas,f}){
  const total=+regs.reduce((a,r)=>a+r.horas,0).toFixed(1)
  const m=calcularHHm2(regs,proyectos,disciplinas)
  const activas=disciplinas.filter(d=>regs.some(r=>r.disciplinaId===d.id)).length
  const hhm2=f.proyectoId!=='todos'?m[f.proyectoId]?.hhm2Bruto:null
  const dias=[...new Set(regs.map(r=>r.fecha))].length
  const items=[
    {l:'Horas totales',v:total+'h',s:`${regs.length} registros`,c:'var(--nd-mid)'},
    {l:'Días trabajados',v:dias,s:'Con al menos 1 registro',c:'#5B9BD5'},
    {l:'Disciplinas activas',v:`${activas}/${disciplinas.length}`,s:'En el período',c:'#27AE60'},
    {l:'HH/m² bruto',v:hhm2||'—',s:hhm2?'Productividad':'Elegí un proyecto',c:'#8E44AD'},
  ]
  return<div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
    {items.map((k,i)=>(
      <div key={i} style={{padding:'12px 14px',background:'var(--nd-bg)',borderRadius:4,borderTop:`3px solid ${k.c}`}}>
        <p style={{fontSize:9,color:'var(--nd-ink-3)',fontWeight:700,letterSpacing:'0.08em',textTransform:'uppercase',marginBottom:4,fontFamily:'var(--font-title)'}}>{k.l}</p>
        <p style={{fontSize:24,fontWeight:700,fontFamily:'var(--font-title)',color:k.c,lineHeight:1}}>{k.v}</p>
        <p style={{fontSize:10,color:'var(--nd-ink-3)',marginTop:3}}>{k.s}</p>
      </div>
    ))}
  </div>
}

function ContenidoDistribucion({regs,disciplinas}){
  const total=+regs.reduce((a,r)=>a+r.horas,0).toFixed(1)
  const data=disciplinas.map(d=>({
    label:d.nombre,codigo:d.codigo,
    valor:+regs.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0).toFixed(1),
    color:d.color
  })).filter(d=>d.valor>0).sort((a,b)=>b.valor-a.valor)
  if(!data.length)return<Empty/>
  const pie=data.map(d=>({label:d.codigo,valor:d.valor,color:d.color}))
  return<div style={{display:'flex',gap:14,alignItems:'center'}}>
    <DonutChart data={pie} size={120}/>
    <div style={{flex:1,overflow:'auto'}}>
      {data.map(d=>{
        const pct=total>0?Math.round((d.valor/total)*100):0
        return<div key={d.codigo} style={{marginBottom:7}}>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:2}}>
            <div style={{display:'flex',alignItems:'center',gap:5}}>
              <div style={{width:6,height:6,borderRadius:2,background:d.color,flexShrink:0}}/>
              <span style={{fontSize:11,color:'var(--nd-ink-2)',fontWeight:500}}>{d.label}</span>
            </div>
            <div style={{display:'flex',gap:6}}>
              <span style={{fontSize:11,fontWeight:700,color:d.color}}>{d.valor}h</span>
              <span style={{fontSize:10,color:'var(--nd-ink-3)',minWidth:24,textAlign:'right'}}>{pct}%</span>
            </div>
          </div>
          <div style={{height:3,background:'#f3f4f6',borderRadius:2}}>
            <div style={{width:`${pct}%`,height:3,background:d.color,borderRadius:2}}/>
          </div>
        </div>
      })}
    </div>
  </div>
}

function ContenidoEvolucion({regs,disciplinas}){
  if(!regs.length)return<Empty/>
  const data=agruparHHporFechaYDisc(regs,disciplinas,'semana')
  return<><StackedBarChart data={data} disciplinas={disciplinas} height={110}/><DiscLegend disciplinas={disciplinas} registros={regs}/></>
}

function ContenidoEvolucionDia({regs}){
  if(!regs.length)return<Empty/>
  const porFecha={}
  regs.forEach(r=>{porFecha[r.fecha]=(porFecha[r.fecha]||0)+r.horas})
  const fechas=Object.keys(porFecha).sort()
  if(fechas.length<2)return<Empty msg="Se necesitan registros de al menos 2 días"/>
  const datos=fechas.map(f=>({f,v:+porFecha[f].toFixed(1)}))
  return<LineaSVG datos={datos} color="var(--nd-mid)" height={90}/>
}

function ContenidoProyectoCard({regs,proyectos,disciplinas,f}){
  const proy=proyectos.find(p=>p.id===f.proyectoId)
  if(!proy||f.proyectoId==='todos')return<div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100%'}}>
    <p style={{color:'var(--nd-ink-4)',fontSize:12,fontStyle:'italic'}}>Elegí un proyecto en los filtros del bloque</p>
  </div>
  const total=+regs.reduce((a,r)=>a+r.horas,0).toFixed(1)
  const m=calcularHHm2(regs,proyectos,disciplinas)
  const pm=m[proy.id]||{}
  const pie=disciplinas.filter(d=>regs.some(r=>r.disciplinaId===d.id)).map(d=>({
    label:d.codigo,valor:+regs.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0).toFixed(1),color:d.color
  }))
  return<>
    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:12,paddingBottom:10,borderBottom:'0.5px solid #f3f4f6'}}>
      <div style={{flex:1}}>
        <p style={{fontSize:16,fontWeight:700,fontFamily:'var(--font-title)',color:'var(--nd-black)'}}>{proy.codigo}</p>
        <p style={{fontSize:11,color:'var(--nd-ink-3)'}}>{proy.nombre}</p>
      </div>
      <div style={{textAlign:'right'}}>
        <p style={{fontSize:20,fontWeight:700,color:'var(--nd-mid)',fontFamily:'var(--font-title)'}}>{total}h</p>
        {pm.hhm2Bruto&&<p style={{fontSize:10,color:'var(--nd-ink-3)'}}>{pm.hhm2Bruto} HH/m²</p>}
      </div>
    </div>
    <div style={{display:'flex',gap:12,alignItems:'center'}}>
      <DonutChart data={pie} size={90}/>
      <div style={{flex:1}}>
        {pie.slice(0,5).map(d=><div key={d.label} style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:4}}>
          <div style={{display:'flex',alignItems:'center',gap:5}}>
            <div style={{width:6,height:6,borderRadius:2,background:d.color}}/>
            <span style={{fontSize:10,color:'var(--nd-ink-2)'}}>{d.label}</span>
          </div>
          <span style={{fontSize:10,fontWeight:700,color:d.color}}>{d.valor}h</span>
        </div>)}
      </div>
    </div>
  </>
}

function ContenidoCurvas({regs,proyectos,disciplinas,f}){
  const proyList=f.proyectoId==='todos'?proyectos:[proyectos.find(p=>p.id===f.proyectoId)].filter(Boolean)
  const curvas=proyList.map(p=>({p,data:curvaAcumulada(regs.filter(r=>r.proyectoId===p.id),p.id,disciplinas)}))
  const meses=[...new Set(curvas.flatMap(c=>c.data.map(d=>d.mes)))].sort()
  if(meses.length<2)return<Empty msg="Se necesitan al menos 2 meses de registros"/>
  const labels=meses.map(m=>curvas[0]?.data.find(d=>d.mes===m)?.label||m)
  const series=curvas.map((c,i)=>({id:c.p.id,label:`${c.p.codigo}·${c.p.nombre}`,color:['#3d657b','#5B9BD5','#27AE60','#8E44AD'][i%4],data:meses.map(m=>c.data.find(d=>d.mes===m)?.total||0)}))
  return<>
    <ComparadorLineChart series={series} labels={labels} height={150}/>
    <div style={{display:'flex',gap:12,marginTop:8,flexWrap:'wrap'}}>
      {series.map(s=><div key={s.id} style={{display:'flex',alignItems:'center',gap:5,fontSize:11,color:'var(--nd-ink-3)'}}>
        <div style={{width:12,height:2.5,background:s.color,borderRadius:1}}/>{s.label}
      </div>)}
    </div>
  </>
}

function BarrasH({items,colorFn}){
  const max=Math.max(...items.map(i=>i.v),1)
  return<div style={{display:'flex',flexDirection:'column',gap:10}}>
    {items.map((item,i)=>{
      const pct=Math.round((item.v/max)*100*item.pct/100)||Math.round((item.v/max)*100)
      const color=colorFn?colorFn(i):['#5B9BD5','#3d657b','#27AE60'][i%3]
      return<div key={item.l}>
        <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
          <span style={{fontSize:12,fontWeight:600,color:'var(--nd-ink-2)'}}>{item.l}</span>
          <div style={{display:'flex',gap:10}}>
            <span style={{fontSize:12,fontWeight:700,color}}>{item.v}h</span>
            <span style={{fontSize:11,color:'var(--nd-ink-3)',minWidth:28,textAlign:'right'}}>{item.pct}%</span>
          </div>
        </div>
        <div style={{height:7,background:'#f3f4f6',borderRadius:3,overflow:'hidden'}}>
          <div style={{width:`${item.pct}%`,height:7,background:color,borderRadius:3}}/>
        </div>
      </div>
    })}
  </div>
}

function ContenidoFases({regs}){
  const FASES=[{n:'Diseño',c:'#5B9BD5'},{n:'Proyecto',c:'#3d657b'},{n:'Construcción',c:'#27AE60'}]
  const total=regs.reduce((a,r)=>a+r.horas,0)
  if(!total)return<Empty/>
  const items=FASES.map(({n,c})=>{
    const v=+regs.filter(r=>r.fase===n).reduce((a,r)=>a+r.horas,0).toFixed(1)
    return{l:n,v,pct:total>0?Math.round((v/total)*100):0,c}
  })
  return<BarrasH items={items} colorFn={i=>FASES[i].c}/>
}

function ContenidoAreas({regs,areas}){
  const lista=areas||['Modelado','Documentación','Cómputos']
  const cols=['#5B9BD5','#8E44AD','#F39C12','#27AE60']
  const total=regs.reduce((a,r)=>a+r.horas,0)
  if(!total)return<Empty/>
  const items=lista.map((area,i)=>{
    const v=+regs.filter(r=>r.area===area).reduce((a,r)=>a+r.horas,0).toFixed(1)
    return{l:area,v,pct:total>0?Math.round((v/total)*100):0,c:cols[i%cols.length]}
  })
  return<BarrasH items={items} colorFn={i=>cols[i%cols.length]}/>
}

function ContenidoPersonas({regs,usuarios}){
  const total=regs.reduce((a,r)=>a+r.horas,0)
  if(!total)return<Empty/>
  const items=usuarios
    .map(u=>({l:u.nombre,v:+regs.filter(r=>r.usuarioId===u.id).reduce((a,r)=>a+r.horas,0).toFixed(1),pct:0,c:u.color||'var(--nd-mid)',u}))
    .filter(x=>x.v>0).sort((a,b)=>b.v-a.v)
    .map(x=>({...x,pct:total>0?Math.round((x.v/total)*100):0}))
  return<div style={{display:'flex',flexDirection:'column',gap:10}}>
    {items.map(item=>(
      <div key={item.l}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:4}}>
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <div style={{width:24,height:24,borderRadius:'50%',background:item.c,display:'flex',alignItems:'center',justifyContent:'center',fontSize:9,fontWeight:700,color:'#fff',fontFamily:'var(--font-title)',flexShrink:0}}>{item.u.iniciales}</div>
            <span style={{fontSize:12,fontWeight:600,color:'var(--nd-ink-2)'}}>{item.l}</span>
          </div>
          <div style={{display:'flex',gap:10}}>
            <span style={{fontSize:12,fontWeight:700,color:item.c}}>{item.v}h</span>
            <span style={{fontSize:11,color:'var(--nd-ink-3)',minWidth:28,textAlign:'right'}}>{item.pct}%</span>
          </div>
        </div>
        <div style={{height:5,background:'#f3f4f6',borderRadius:3,overflow:'hidden'}}>
          <div style={{width:`${item.pct}%`,height:5,background:item.c,borderRadius:3}}/>
        </div>
      </div>
    ))}
  </div>
}

function ContenidoOcupacion({registros,usuarios,tiempoLibre}){
  const h=hoy(),mesI=h.slice(0,7)+'-01'
  return<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
    {usuarios.map(u=>{
      const oc=calcularOcupacion(registros,u,tiempoLibre,mesI,h)
      return<div key={u.id} style={{padding:'12px',background:'var(--nd-bg)',borderRadius:4,borderLeft:`3px solid ${u.color||'var(--nd-mid)'}`}}>
        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:7}}>
          <div style={{width:26,height:26,borderRadius:'50%',background:u.color,display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,fontWeight:700,color:'#fff',fontFamily:'var(--font-title)',flexShrink:0}}>{u.iniciales}</div>
          <div style={{flex:1}}>
            <p style={{fontSize:12,fontWeight:600}}>{u.nombre}</p>
            <p style={{fontSize:10,color:'var(--nd-ink-3)'}}>{oc.hhReales}h / {oc.hhDisp}h</p>
          </div>
          <span style={{fontSize:16,fontWeight:700,color:u.color,fontFamily:'var(--font-title)'}}>{oc.pct}%</span>
        </div>
        <div style={{height:5,background:'#e5e7eb',borderRadius:3,overflow:'hidden'}}>
          <div style={{width:`${Math.min(oc.pct,100)}%`,height:5,background:u.color,borderRadius:3}}/>
        </div>
      </div>
    })}
  </div>
}

function ContenidoHhm2({regs,proyectos,disciplinas,f}){
  const m=calcularHHm2(regs,proyectos,disciplinas)
  const datos=f.proyectoId==='todos'
    ?{porDisc:Object.fromEntries(disciplinas.map(d=>[d.id,{hh:+regs.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0).toFixed(1),hhm2:null}]))}
    :m[f.proyectoId]||{}
  const activas=disciplinas.filter(d=>(datos.porDisc?.[d.id]?.hh||0)>0)
  const maxHH=Math.max(...activas.map(d=>datos.porDisc?.[d.id]?.hh||0),1)
  const pie=activas.map(d=>({label:d.codigo,valor:datos.porDisc[d.id].hh,color:d.color}))
  if(!activas.length)return<Empty/>
  return<div style={{display:'flex',gap:16,alignItems:'flex-start'}}>
    <DonutChart data={pie} size={120}/>
    <div style={{flex:1}}>
      {disciplinas.map(d=>{
        const hh=datos.porDisc?.[d.id]?.hh||0
        const hhm2=datos.porDisc?.[d.id]?.hhm2||0
        return<div key={d.id} style={{display:'grid',gridTemplateColumns:'8px 1fr 1fr 52px 76px',gap:6,alignItems:'center',marginBottom:7,opacity:hh>0?1:0.2}}>
          <div style={{width:8,height:8,borderRadius:2,background:d.color}}/>
          <span style={{fontSize:10,fontWeight:600,color:'var(--nd-ink-2)',fontFamily:'var(--font-title)'}}>{d.codigo}</span>
          <div style={{height:3,background:'#f3f4f6',borderRadius:2}}>
            <div style={{width:`${(hh/maxHH)*100}%`,height:3,background:d.color,borderRadius:2}}/>
          </div>
          <span style={{textAlign:'right',fontSize:10,color:hh>0?d.color:'var(--nd-ink-4)',fontWeight:700}}>{hh>0?hh+'h':'—'}</span>
          <span style={{textAlign:'right',fontSize:9,color:'var(--nd-ink-3)'}}>{f.proyectoId!=='todos'&&hhm2>0?hhm2+' HH/m²':''}</span>
        </div>
      })}
    </div>
  </div>
}

function ContenidoActividades({regs,proyectos,disciplinas,usuarios}){
  if(!regs.length)return<Empty/>
  return<div style={{overflowX:'auto'}}>
    <table style={{width:'100%',borderCollapse:'collapse'}}>
      <thead><tr style={{borderBottom:'1.5px solid #f3f4f6'}}>
        {['Integrante','Proyecto','Disciplina','Área','Fase','Fecha','Horas','Nota'].map(h=>(
          <th key={h} style={{textAlign:'left',padding:'5px 7px',fontSize:9,fontWeight:700,color:'var(--nd-ink-3)',textTransform:'uppercase',letterSpacing:'0.06em'}}>{h}</th>
        ))}
      </tr></thead>
      <tbody>
        {regs.slice(0,20).map(r=>{
          const disc=disciplinas.find(d=>d.id===r.disciplinaId)
          const user=usuarios.find(u=>u.id===r.usuarioId)
          const proy=proyectos.find(p=>p.id===r.proyectoId)
          return<tr key={r.id} style={{borderBottom:'0.5px solid #f9fafb'}}>
            <td style={{padding:'6px 7px'}}><div style={{display:'flex',alignItems:'center',gap:5}}>
              <div style={{width:18,height:18,borderRadius:'50%',background:user?.color||'#888',display:'flex',alignItems:'center',justifyContent:'center',fontSize:7,fontWeight:700,color:'#fff',fontFamily:'var(--font-title)'}}>{user?.iniciales}</div>
              <span style={{fontSize:11,color:'var(--nd-ink-2)'}}>{user?.nombre?.split(' ')[0]}</span>
            </div></td>
            <td style={{padding:'6px 7px',fontSize:11,color:'var(--nd-ink-3)'}}>{proy?.codigo}</td>
            <td style={{padding:'6px 7px'}}><span style={{fontSize:9,padding:'1px 6px',borderRadius:3,background:(disc?.color||'#888')+'18',color:disc?.color||'#888',fontWeight:700}}>{disc?.codigo}</span></td>
            <td style={{padding:'6px 7px',fontSize:10,color:'var(--nd-ink-3)'}}>{r.area||'—'}</td>
            <td style={{padding:'6px 7px',fontSize:10,color:'var(--nd-ink-3)'}}>{r.fase}</td>
            <td style={{padding:'6px 7px',fontSize:10,color:'var(--nd-ink-3)'}}>{r.fecha}</td>
            <td style={{padding:'6px 7px',fontSize:12,fontWeight:700,color:'var(--nd-mid)'}}>{r.horas}h</td>
            <td style={{padding:'6px 7px',fontSize:10,color:'var(--nd-ink-3)',maxWidth:130,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.nota||'—'}</td>
          </tr>
        })}
      </tbody>
    </table>
  </div>
}

// ── Título editable ───────────────────────────────────────────────────────
function TituloEditable({titulo,onSave}){
  const[edit,setEdit]=useState(false)
  const[val,setVal]=useState(titulo)
  useEffect(()=>setVal(titulo),[titulo])
  if(edit)return<input value={val} onChange={e=>setVal(e.target.value)}
    onBlur={()=>{onSave(val||titulo);setEdit(false)}}
    onKeyDown={e=>{if(e.key==='Enter'){onSave(val||titulo);setEdit(false)}if(e.key==='Escape')setEdit(false)}}
    onClick={e=>e.stopPropagation()}
    style={{width:'100%',fontSize:13,fontWeight:700,fontFamily:'var(--font-title)',color:'var(--nd-black)',border:'none',borderBottom:'2px solid var(--nd-mid)',outline:'none',padding:'0 0 1px',background:'transparent'}}
    autoFocus/>
  return<p onClick={e=>{e.stopPropagation();setVal(titulo);setEdit(true)}}
    style={{fontSize:13,fontWeight:700,fontFamily:'var(--font-title)',color:'var(--nd-black)',margin:0,cursor:'text'}}
    title="Clic para editar">{titulo||'Sin título'}</p>
}

function CtrlBtn({children,onClick,disabled,danger,title}){
  return<button onClick={e=>{e.stopPropagation();onClick&&onClick()}} disabled={disabled} title={title}
    style={{background:'none',border:'none',cursor:disabled?'default':'pointer',padding:'3px',display:'flex',alignItems:'center',
      color:danger?'var(--nd-danger-ink)':disabled?'#e5e7eb':'#9ca3af',borderRadius:4}}>
    {children}
  </button>
}

// ── Pantalla principal ────────────────────────────────────────────────────
export function ReportesEjecutivos(){
  const{registros,proyectos,disciplinas,usuarios,tiempoLibre,areas,confirmar}=useStore()
  const[vistas,setVistas]=useState([])
  const[activa,setActiva]=useState(null)
  const[cargando,setCargando]=useState(true)
  const[editNombre,setEditNombre]=useState(false)
  const[nuevoNombre,setNuevoNombre]=useState('')
  const[modalBloque,setModalBloque]=useState(false)
  const[guardando,setGuardando]=useState(false)
  const[ok,setOk]=useState('')
  const[editando,setEditando]=useState(true)
  const[filtroGlobal,setFiltroGlobal]=useState({...FD})
  const[containerWidth,setContainerWidth]=useState(1100)
  const containerRef=useRef()

  useEffect(()=>{
    const obs=new ResizeObserver(entries=>{if(entries[0])setContainerWidth(entries[0].contentRect.width)})
    if(containerRef.current)obs.observe(containerRef.current)
    return()=>obs.disconnect()
  },[])

  useEffect(()=>{
    getCol('vistas_ejecutivas').then(data=>{
      const vs=data.sort((a,b)=>(a.orden||0)-(b.orden||0))
      setVistas(vs);if(vs.length)setActiva(vs[0]);setCargando(false)
    }).catch(()=>setCargando(false))
  },[])

  const setB=fn=>setActiva(v=>({...v,bloques:fn(v?.bloques||[])}))

  const crearVista=async()=>{
    const v={id:'v'+Date.now(),nombre:`Vista ${vistas.length+1}`,orden:vistas.length,
      bloques:[
        {id:'b1',tipo:'kpis',titulo:'Resumen del período',visible:true,layout:{x:0,y:0,w:24,h:6}},
        {id:'b2',tipo:'distribucion',titulo:'Distribución por disciplina',visible:true,layout:{x:0,y:6,w:8,h:11}},
        {id:'b3',tipo:'evolucion',titulo:'Evolución semanal',visible:true,layout:{x:8,y:6,w:16,h:11}},
      ]}
    await setItem('vistas_ejecutivas',v.id,v)
    setVistas(vs=>[...vs,v]);setActiva(v)
  }

  const guardar=async()=>{
    if(!activa)return;setGuardando(true)
    await setItem('vistas_ejecutivas',activa.id,activa)
    setVistas(vs=>vs.map(v=>v.id===activa.id?activa:v))
    setGuardando(false);setOk('Guardada');setTimeout(()=>setOk(''),2000)
  }

  const eliminar=async()=>{
    if(!activa)return
    const ok=await confirmar({titulo:'Eliminar vista',peligro:true,textoOk:'Eliminar',
      mensaje:`Se va a eliminar la vista "${activa.nombre}". Esta acción no se puede deshacer.`})
    if(!ok)return
    await deleteItem('vistas_ejecutivas',activa.id)
    const nuevas=vistas.filter(v=>v.id!==activa.id)
    setVistas(nuevas);setActiva(nuevas[0]||null)
  }

  const renombrar=async()=>{
    if(!nuevoNombre.trim())return
    const v={...activa,nombre:nuevoNombre.trim()}
    await setItem('vistas_ejecutivas',v.id,v)
    setVistas(vs=>vs.map(x=>x.id===v.id?v:x));setActiva(v);setEditNombre(false)
  }

  const addBloque=tipo=>{
    const def=BLOQUES_DEF.find(b=>b.tipo===tipo)
    const bloques=activa?.bloques||[]
    const maxY=bloques.reduce((m,b)=>Math.max(m,(b.layout?.y||0)+(b.layout?.h||6)),0)
    setB(bs=>[...bs,{id:'b'+Date.now(),tipo,titulo:def?.titulo||tipo,visible:true,
      layout:{x:0,y:maxY,w:def?.w||8,h:def?.h||8}}])
    setModalBloque(false)
  }

  const onLayoutChange=useCallback(layout=>{
    setB(bs=>bs.map(b=>{const l=layout.find(x=>x.i===b.id);return l?{...b,layout:{x:l.x,y:l.y,w:l.w,h:l.h}}:b}))
  },[])

  const remover=id=>setB(bs=>bs.filter(b=>b.id!==id))
  const toggle=id=>setB(bs=>bs.map(b=>b.id===id?{...b,visible:!b.visible}:b))
  const setTitulo=(id,titulo)=>setB(bs=>bs.map(b=>b.id===id?{...b,titulo}:b))

  const renderContenido=b=>{
    const f={...FD,...filtroGlobal}
    const regs=registros.filter(r=>
      (f.proyectoId==='todos'||r.proyectoId===f.proyectoId)&&
      (f.usuarioId===''||r.usuarioId===f.usuarioId)&&
      (!f.desde||r.fecha>=f.desde)&&(!f.hasta||r.fecha<=f.hasta)
    )
    const t=b.tipo
    if(t==='kpis')          return<ContenidoKpis regs={regs} proyectos={proyectos} disciplinas={disciplinas} f={f}/>
    if(t==='distribucion')  return<ContenidoDistribucion regs={regs} disciplinas={disciplinas}/>
    if(t==='evolucion')     return<ContenidoEvolucion regs={regs} disciplinas={disciplinas}/>
    if(t==='evolucion_dia') return<ContenidoEvolucionDia regs={regs}/>
    if(t==='proyecto_card') return<ContenidoProyectoCard regs={regs} proyectos={proyectos} disciplinas={disciplinas} f={f}/>
    if(t==='curvas')        return<ContenidoCurvas regs={regs} proyectos={proyectos} disciplinas={disciplinas} f={f}/>
    if(t==='fases')         return<ContenidoFases regs={regs}/>
    if(t==='areas')         return<ContenidoAreas regs={regs} areas={areas}/>
    if(t==='personas')      return<ContenidoPersonas regs={regs} usuarios={usuarios}/>
    if(t==='ocupacion')     return<ContenidoOcupacion registros={registros} usuarios={usuarios} tiempoLibre={tiempoLibre}/>
    if(t==='hhm2')          return<ContenidoHhm2 regs={regs} proyectos={proyectos} disciplinas={disciplinas} f={f}/>
    if(t==='actividades')   return<ContenidoActividades regs={regs} proyectos={proyectos} disciplinas={disciplinas} usuarios={usuarios}/>
    return null
  }

  if(cargando)return<Layout><PageWrap><p style={{color:'var(--nd-ink-3)',fontSize:13}}>Cargando...</p></PageWrap></Layout>

  const gridLayout=(activa?.bloques||[]).filter(b=>b.visible).map(b=>({
    i:b.id,x:b.layout?.x||0,y:b.layout?.y||0,w:b.layout?.w||8,h:b.layout?.h||8,
    minW:1,minH:1,
  }))

  return(
    <Layout><PageWrap>
      <Topbar title="Reportes Ejecutivos" subtitle="Vistas personalizadas · Guardadas en la nube"/>

      {/* Tabs */}
      <div style={{display:'flex',gap:6,marginBottom:14,flexWrap:'wrap',alignItems:'center',borderBottom:'1px solid #f3f4f6',paddingBottom:10}}>
        {vistas.map(v=>(
          <button key={v.id} onClick={()=>setActiva(vistas.find(x=>x.id===v.id))}
            style={{padding:'6px 16px',borderRadius:3,fontSize:13,fontWeight:600,
              border:`1.5px solid ${activa?.id===v.id?'var(--nd-mid)':'#e5e7eb'}`,
              background:activa?.id===v.id?'var(--nd-mid)':'transparent',
              color:activa?.id===v.id?'#fff':'#6b7280',cursor:'pointer',fontFamily:'var(--font-title)'}}>
            {v.nombre}
          </button>
        ))}
        <button onClick={crearVista} style={{padding:'6px 12px',borderRadius:3,fontSize:12,fontWeight:600,border:'1.5px dashed #e5e7eb',background:'transparent',color:'var(--nd-ink-3)',cursor:'pointer',display:'flex',alignItems:'center',gap:5,fontFamily:'var(--font-title)'}}>
          <Plus size={12}/>Nueva
        </button>
      </div>

      {!activa?(
        <div style={{textAlign:'center',padding:'64px',background:'#fafafa',borderRadius:4,border:'1px dashed #e5e7eb'}}>
          <p style={{color:'var(--nd-ink-3)',fontSize:14,marginBottom:16}}>No tenés vistas creadas todavía</p>
          <Btn onClick={crearVista}><Plus size={13}/>Crear primera vista</Btn>
        </div>
      ):(
        <>
          {/* Filtro global */}
          <div style={{display:'flex',gap:10,marginBottom:12,flexWrap:'wrap',alignItems:'flex-end',padding:'12px 16px',background:'#fff',borderRadius:4,border:'0.5px solid var(--nd-border2)'}}>
            <div>
              <label style={{fontSize:9,color:'var(--nd-ink-3)',display:'block',marginBottom:3,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Proyecto</label>
              <select value={filtroGlobal.proyectoId} onChange={e=>setFiltroGlobal(f=>({...f,proyectoId:e.target.value}))}
                style={{height:30,padding:'0 8px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12,background:'#fff',minWidth:150}}>
                <option value="todos">Todos los proyectos</option>
                {proyectos.map(p=><option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
              </select>
            </div>
            <div>
              <label style={{fontSize:9,color:'var(--nd-ink-3)',display:'block',marginBottom:3,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Integrante</label>
              <select value={filtroGlobal.usuarioId} onChange={e=>setFiltroGlobal(f=>({...f,usuarioId:e.target.value}))}
                style={{height:30,padding:'0 8px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12,background:'#fff',minWidth:130}}>
                <option value="">Todo el equipo</option>
                {usuarios.map(u=><option key={u.id} value={u.id}>{u.nombre}</option>)}
              </select>
            </div>
            <div>
              <label style={{fontSize:9,color:'var(--nd-ink-3)',display:'block',marginBottom:3,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Desde</label>
              <input type="date" value={filtroGlobal.desde} onChange={e=>setFiltroGlobal(f=>({...f,desde:e.target.value}))}
                style={{height:30,padding:'0 8px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12,width:128}}/>
            </div>
            <div>
              <label style={{fontSize:9,color:'var(--nd-ink-3)',display:'block',marginBottom:3,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Hasta</label>
              <input type="date" value={filtroGlobal.hasta} onChange={e=>setFiltroGlobal(f=>({...f,hasta:e.target.value}))}
                style={{height:30,padding:'0 8px',border:'0.5px solid var(--nd-border2)',borderRadius:3,fontSize:12,width:128}}/>
            </div>
            <div style={{display:'flex',gap:4}}>
              {[{l:'Esta semana',fn:()=>{const h=new Date();const lun=new Date(h);lun.setDate(h.getDate()-(h.getDay()||7)+1);return{desde:fechaLocal(lun),hasta:hoy()}}},
                {l:'Este mes',fn:()=>{const h=hoy();return{desde:h.slice(0,7)+'-01',hasta:h}}},
                {l:'Todo',fn:()=>({desde:'',hasta:''})},
              ].map(r=>(
                <button key={r.l} onClick={()=>setFiltroGlobal(f=>({...f,...r.fn()}))}
                  style={{height:30,padding:'0 9px',borderRadius:3,fontSize:11,fontWeight:600,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-3)',cursor:'pointer',fontFamily:'var(--font-title)'}}>
                  {r.l}
                </button>
              ))}
              {(filtroGlobal.desde||filtroGlobal.hasta||filtroGlobal.proyectoId!=='todos'||filtroGlobal.usuarioId)&&(
                <button onClick={()=>setFiltroGlobal({...FD})}
                  style={{height:30,padding:'0 9px',borderRadius:3,fontSize:11,fontWeight:600,border:'0.5px solid rgba(220,38,38,0.2)',background:'transparent',color:'var(--nd-danger-ink)',cursor:'pointer',fontFamily:'var(--font-title)'}}>
                  Limpiar
                </button>
              )}
            </div>
            <div style={{marginLeft:'auto',display:'flex',gap:6,alignItems:'center'}}>
              {ok&&<span style={{fontSize:12,color:'#16a34a',fontWeight:600}}>{ok}</span>}
              <button onClick={()=>setEditando(e=>!e)}
                style={{height:30,padding:'0 10px',borderRadius:3,fontSize:11,fontWeight:600,
                  border:`1.5px solid ${editando?'var(--nd-mid)':'#e5e7eb'}`,
                  background:editando?'rgba(61,101,123,0.08)':'transparent',
                  color:editando?'var(--nd-mid)':'var(--nd-ink-3)',cursor:'pointer',
                  display:'flex',alignItems:'center',gap:5,fontFamily:'var(--font-title)'}}>
                {editando?<><Unlock size={11}/>Editando</>:<><Lock size={11}/>Vista final</>}
              </button>
              {editando&&(
                <button onClick={()=>setModalBloque(true)}
                  style={{height:30,padding:'0 10px',borderRadius:3,fontSize:11,fontWeight:600,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-3)',cursor:'pointer',display:'flex',alignItems:'center',gap:4,fontFamily:'var(--font-title)'}}>
                  <Plus size={11}/>Bloque
                </button>
              )}
              <button onClick={guardar} disabled={guardando}
                style={{height:30,padding:'0 10px',borderRadius:3,fontSize:11,fontWeight:600,border:'0.5px solid var(--nd-border2)',background:'transparent',color:'var(--nd-ink-3)',cursor:'pointer',display:'flex',alignItems:'center',gap:4,fontFamily:'var(--font-title)'}}>
                <Save size={11}/>{guardando?'...':'Guardar'}
              </button>
              <button onClick={()=>exportPDF('vista-contenido','OficinaTecnica_'+activa.nombre.replace(/\s+/g,'_')+'.pdf')}
                style={{height:30,padding:'0 10px',borderRadius:3,fontSize:11,fontWeight:600,border:'none',background:'var(--nd-black)',color:'var(--nd-light)',cursor:'pointer',display:'flex',alignItems:'center',gap:4,fontFamily:'var(--font-title)'}}>
                <FileDown size={11}/>PDF
              </button>
              <button onClick={eliminar}
                style={{height:30,padding:'0 8px',borderRadius:3,background:'rgba(220,38,38,0.06)',color:'var(--nd-danger-ink)',border:'0.5px solid rgba(220,38,38,0.2)',cursor:'pointer',display:'flex',alignItems:'center'}}>
                <Trash2 size={11}/>
              </button>
            </div>
          </div>

          {/* Nombre de vista editable */}
          <div style={{marginBottom:10}}>
            {editNombre?(
              <div style={{display:'flex',gap:6,alignItems:'center'}}>
                <input value={nuevoNombre} onChange={e=>setNuevoNombre(e.target.value)}
                  onKeyDown={e=>{if(e.key==='Enter')renombrar();if(e.key==='Escape')setEditNombre(false)}}
                  autoFocus style={{height:30,padding:'0 10px',border:'1.5px solid var(--nd-mid)',borderRadius:3,fontSize:14,fontFamily:'var(--font-title)',fontWeight:700,minWidth:180}}/>
                <Btn onClick={renombrar}>OK</Btn>
                <Btn variant="secondary" onClick={()=>setEditNombre(false)}>Cancelar</Btn>
              </div>
            ):(
              <button onClick={()=>{setNuevoNombre(activa.nombre);setEditNombre(true)}}
                style={{background:'none',border:'none',cursor:'pointer',display:'flex',alignItems:'center',gap:6,fontSize:15,fontWeight:700,color:'var(--nd-black)',fontFamily:'var(--font-title)'}}>
                {activa.nombre}<Edit2 size={12} color="var(--nd-ink-3)"/>
              </button>
            )}
          </div>

          {/* Bloques ocultos */}
          {editando&&(activa.bloques||[]).some(b=>!b.visible)&&(
            <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:10,padding:'8px 12px',background:'var(--nd-bg)',borderRadius:4,border:'1px dashed #e5e7eb'}}>
              <span style={{fontSize:10,color:'var(--nd-ink-3)',marginRight:2}}>Ocultos:</span>
              {(activa.bloques||[]).filter(b=>!b.visible).map(b=>(
                <button key={b.id} onClick={()=>toggle(b.id)}
                  style={{fontSize:10,padding:'2px 8px',borderRadius:3,border:'0.5px solid var(--nd-border2)',background:'#fff',color:'var(--nd-ink-3)',cursor:'pointer',display:'flex',alignItems:'center',gap:3}}>
                  <Eye size={9}/>{b.titulo}
                </button>
              ))}
            </div>
          )}

          {/* Grid */}
          <div ref={containerRef} id="vista-contenido">
            <GridLayout
              layout={gridLayout}
              cols={COLS}
              rowHeight={ROW_H}
              width={containerWidth}
              isDraggable={editando}
              isResizable={editando}
              onLayoutChange={onLayoutChange}
              margin={[10,10]}
              containerPadding={[0,0]}
              resizeHandles={['s','e','se','sw','w','n','ne','nw']}
              draggableHandle=".drag-handle">
              {(activa.bloques||[]).filter(b=>b.visible).map(b=>(
                <div key={b.id} style={{
                  background:'#fff',
                  border:`1px solid ${editando?'#e5e7eb':'#f3f4f6'}`,
                  borderRadius:4,
                  boxShadow:'0 1px 3px rgba(0,0,0,0.04)',
                  display:'flex',flexDirection:'column',
                  overflow:'hidden',
                }}>
                  {/* Header drag */}
                  <div className="drag-handle" style={{
                    display:'flex',alignItems:'center',justifyContent:'space-between',
                    padding:'10px 14px 6px',
                    cursor:editando?'grab':'default',
                    borderBottom:'0.5px solid #f3f4f6',
                    flexShrink:0,
                  }}>
                    <div style={{flex:1,minWidth:0}}>
                      <TituloEditable titulo={b.titulo} onSave={t=>setTitulo(b.id,t)}/>
                      <Contexto f={filtroGlobal} proyectos={proyectos} usuarios={usuarios}/>
                    </div>
                    {editando&&<div style={{display:'flex',gap:1,flexShrink:0,marginLeft:6}}>
                      <CtrlBtn onClick={()=>toggle(b.id)} title="Ocultar"><EyeOff size={10}/></CtrlBtn>
                      <CtrlBtn onClick={()=>remover(b.id)} danger><Trash2 size={10}/></CtrlBtn>
                    </div>}
                  </div>
                  {/* Contenido centrado verticalmente */}
                  <div style={{flex:1,overflow:'auto',display:'flex',flexDirection:'column',justifyContent:'center',padding:'12px 14px',minHeight:0}}>
                    {renderContenido(b)}
                  </div>
                </div>
              ))}
            </GridLayout>
          </div>

          {(!activa.bloques||!activa.bloques.length)&&(
            <div style={{textAlign:'center',padding:'48px',background:'#fafafa',borderRadius:4,border:'1px dashed #e5e7eb'}}>
              <p style={{color:'var(--nd-ink-3)',fontSize:13,marginBottom:14}}>Vista vacía. Agregá bloques.</p>
              <Btn onClick={()=>setModalBloque(true)}><Plus size={13}/>Agregar bloque</Btn>
            </div>
          )}
        </>
      )}

      {/* Modal agregar bloque */}
      {modalBloque&&(
        <div style={{position:'fixed',inset:0,background:'rgba(28,38,40,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:400}} onClick={()=>setModalBloque(false)}>
          <div style={{background:'#fff',borderRadius:4,padding:'24px',width:420,maxHeight:'85vh',overflowY:'auto',boxShadow:'0 20px 60px rgba(0,0,0,0.15)'}} onClick={e=>e.stopPropagation()}>
            <h3 style={{fontFamily:'var(--font-title)',fontSize:15,fontWeight:700,marginBottom:4}}>Agregar bloque</h3>
            <p style={{fontSize:11,color:'var(--nd-ink-3)',marginBottom:14}}>Se crea en tamaño normal — arrastrá los bordes para ajustarlo</p>
            <div style={{display:'flex',flexDirection:'column',gap:6}}>
              {BLOQUES_DEF.map((b,i)=>(
                <button key={b.tipo} onClick={()=>addBloque(b.tipo)}
                  style={{display:'flex',alignItems:'center',gap:12,padding:'10px 14px',borderRadius:4,border:'1px solid #f3f4f6',background:'transparent',cursor:'pointer',textAlign:'left'}}
                  onMouseEnter={e=>e.currentTarget.style.borderColor='var(--nd-mid)'}
                  onMouseLeave={e=>e.currentTarget.style.borderColor='#f3f4f6'}>
                  <span style={{fontSize:20,lineHeight:1,flexShrink:0}}>{b.icono}</span>
                  <div>
                    <p style={{fontSize:13,fontWeight:600,color:'#111827',marginBottom:1}}>{b.titulo}</p>
                    <p style={{fontSize:11,color:'var(--nd-ink-3)'}}>{b.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

    </PageWrap></Layout>
  )
}
