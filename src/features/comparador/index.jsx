import React, { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { Layout, PageWrap, Topbar, Card, CardTitle, Chip, Btn, Bar, Segmented, EmptyState, Sel, Badge } from '../../components'
import { FiltrosHoras, textoPeriodo } from '../../components/Filtros'
import { GroupedBars, LineChart, StackedBars, Leyenda, SERIE_ND } from '../../components/charts'
import { calcularHHm2, curvaAcumulada, exportPDF, num1 } from '../../utils'
import { FASES } from '../../data/mock'
import { FileDown, GitCompare } from 'lucide-react'

const VACIO = { usuarioId: '', fase: '', desde: '', hasta: '', rango: 'todo' }
const mesCorto = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' }).replace('.', '')

export function Comparador() {
  const { registros, proyectos, disciplinas, usuarios } = useStore()
  const [f, setF] = useState(VACIO)
  const [seleccion, setSeleccion] = useState(null)       // null = todas
  const [medida, setMedida] = useState('hhm2')           // hhm2 | horas
  const [curva, setCurva] = useState('total')            // total | id de disciplina

  // Color fijo por obra (por posición en la lista completa, no cambia al tildar/destildar)
  const colorDe = useMemo(() => Object.fromEntries(proyectos.map((p, i) => [p.id, SERIE_ND[i % SERIE_ND.length]])), [proyectos])
  const elegidos = useMemo(() => proyectos.filter(p => !seleccion || seleccion.includes(p.id)), [proyectos, seleccion])
  const toggle = (id) => setSeleccion(s => {
    const base = s || proyectos.map(p => p.id)
    const next = base.includes(id) ? base.filter(x => x !== id) : [...base, id]
    return next.length === proyectos.length ? null : next
  })

  const d = useMemo(() => {
    const regs = registros.filter(r =>
      (!f.usuarioId || r.usuarioId === f.usuarioId) && (!f.desde || r.fecha >= f.desde) && (!f.hasta || r.fecha <= f.hasta) && (!f.fase || r.fase === f.fase))
    const m = calcularHHm2(regs, proyectos, disciplinas)
    const obras = elegidos.map(p => ({ ...p, color: colorDe[p.id], hh: m[p.id]?.totalHH || 0, hhm2: m[p.id]?.hhm2Bruto || 0, porDisc: m[p.id]?.porDisc || {} }))
    const discs = disciplinas.filter(x => obras.some(o => (o.porDisc[x.id]?.hh || 0) > 0))
    // Barras agrupadas: una categoría por disciplina, una barra por obra
    const barras = discs
      .filter(x => medida === 'horas' || obras.some(o => (o.porDisc[x.id]?.hhm2 || 0) > 0))
      .map(x => { const row = { label: x.codigo.replace(/^\d+-/, '') }; obras.forEach(o => { row[o.id] = medida === 'horas' ? (o.porDisc[x.id]?.hh || 0) : (o.porDisc[x.id]?.hhm2 || 0) }); return row })
    // Curvas acumuladas
    const curvas = obras.map(o => ({ o, data: curvaAcumulada(regs, o.id, disciplinas) }))
    const meses = [...new Set(curvas.flatMap(c => c.data.map(x => x.mes)))].sort()
    const series = curvas.map(c => {
      let ultimo = null
      return { id: c.o.id, label: `${c.o.codigo} · ${c.o.nombre}`, color: c.o.color, data: meses.map(mm => {
        const pt = c.data.find(x => x.mes === mm)
        if (pt) ultimo = curva === 'total' ? pt.total : (pt.disc[curva] || 0)
        return ultimo   // null antes del primer mes con horas; después se mantiene el acumulado
      }) }
    })
    // Horas por mes, apiladas por obra
    const porMes = meses.map(mm => { const row = { label: mesCorto(mm) }; obras.forEach(o => { row[o.id] = +regs.filter(r => r.proyectoId === o.id && r.fecha.startsWith(mm)).reduce((a, r) => a + (+r.horas || 0), 0).toFixed(1) }); return row })
    return { obras, discs, barras, meses, series, porMes, maxHH: Math.max(...obras.map(o => o.hh), 0.0001), maxHHm2: Math.max(...obras.map(o => o.hhm2), 0.0001), total: obras.reduce((a, o) => a + o.hh, 0) }
  }, [registros, proyectos, disciplinas, elegidos, colorDe, f, medida, curva])

  const seriesObras = d.obras.map(o => ({ key: o.id, label: `${o.codigo} · ${o.nombre}`, color: o.color }))
  const leyendaObras = d.obras.map(o => ({ label: `${o.codigo} · ${o.nombre}`, color: o.color }))

  return (
    <Layout><PageWrap>
      <Topbar title="Comparar obras" subtitle={`Horas y HH/m² entre proyectos · ${textoPeriodo(f)}`}>
        <Btn onClick={() => exportPDF('comparador-contenido', 'OficinaTecnica_Comparar_obras.pdf')} variant="secondary"><FileDown size={14}/>PDF</Btn>
      </Topbar>

      <FiltrosHoras f={f} setF={setF} onLimpiar={() => setF(VACIO)} rangos={['mes', 'mesPasado', 'anio', 'todo']} campos={[
        { key: 'usuarioId', label: 'Persona', todos: 'Todas', opciones: usuarios.filter(u => u.rol !== 'visor').map(u => [u.id, u.nombre]) },
        { key: 'fase', label: 'Fase', todos: 'Todas', width: 130, opciones: FASES.map(x => [x, x]) },
      ]}/>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="nd-card-title" style={{ marginBottom: 0, marginRight: 4 }}>Obras a comparar</span>
        {proyectos.map(p => <Chip key={p.id} active={!seleccion || seleccion.includes(p.id)} color={colorDe[p.id]} onClick={() => toggle(p.id)}>{p.codigo} · {p.nombre}</Chip>)}
        {seleccion && <Btn variant="ghost" size="sm" onClick={() => setSeleccion(null)}>Marcar todas</Btn>}
      </div>

      {d.obras.length === 0 ? <Card><EmptyState icon={GitCompare} hint="Tildá una o más obras arriba.">No hay obras elegidas.</EmptyState></Card> : (
      <div id="comparador-contenido">
        <Card style={{ padding: 0, marginBottom: 12 }}>
          <div style={{ padding: '14px 20px 0' }}><CardTitle>Resumen por obra</CardTitle></div>
          <table className="nd-table">
            <thead><tr>
              <th style={{ paddingLeft: 20 }}>Obra</th><th>Estado</th><th className="num">m² brutos</th><th className="num">Horas</th><th style={{ width: '22%' }}>Reparto de horas</th>
              <th className="num">HH/m² bruto</th><th style={{ width: '22%', paddingRight: 20 }}>Comparación HH/m²</th>
            </tr></thead>
            <tbody>
              {d.obras.map(o => (
                <tr key={o.id}>
                  <td style={{ paddingLeft: 20, fontWeight: 600, whiteSpace: 'nowrap' }}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 1, background: o.color, marginRight: 8 }}/>{o.codigo} · {o.nombre}</td>
                  <td><Badge color={o.estado === 'activo' ? 'info' : 'neutral'}>{o.estado || '—'}</Badge></td>
                  <td className="num dim">{(o.m2Bruto || 0).toLocaleString('es-AR')}</td>
                  <td className="num" style={{ fontWeight: 600 }}>{num1(o.hh)}</td>
                  <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Bar value={o.hh} max={d.maxHH} color={o.color} style={{ flex: 1 }}/><span className="dim" style={{ width: 34, textAlign: 'right', fontSize: 11.5 }}>{d.total > 0 ? `${Math.round(o.hh / d.total * 100)}%` : ''}</span></div></td>
                  <td className="num" style={{ fontWeight: 700, fontFamily: 'var(--font-title)', fontSize: 14 }}>{o.hhm2 ? o.hhm2.toFixed(3) : '—'}</td>
                  <td style={{ paddingRight: 20 }}><Bar value={o.hhm2} max={d.maxHHm2} color={o.color}/></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="nd-hint" style={{ padding: '10px 20px 14px' }}>HH/m² bruto = horas del filtro sobre los m² brutos de la obra. Sirve para comparar obras terminadas; una obra en curso va a seguir subiendo.</p>
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12, marginBottom: 12 }}>
          <Card>
            <CardTitle right={<Segmented label="Medida" value={medida} onChange={setMedida} options={[['hhm2', 'HH/m² neto'], ['horas', 'Horas']]}/>}>Por disciplina</CardTitle>
            {d.barras.length === 0
              ? <EmptyState>{medida === 'hhm2' ? 'Ninguna de estas obras tiene m² netos cargados por disciplina.' : 'Sin horas con este filtro.'}</EmptyState>
              : <GroupedBars data={d.barras} series={seriesObras} height={250} unit={medida === 'horas' ? 'h' : 'HH/m²'} decimales={medida === 'horas' ? 1 : 3}/>}
            <Leyenda items={leyendaObras}/>
          </Card>
          <Card>
            <CardTitle right={
              <Sel label="Curva de" value={curva} onChange={e => setCurva(e.target.value)}>
                <option value="total">Todas las disciplinas</option>
                {d.discs.map(x => <option key={x.id} value={x.id}>{x.codigo}</option>)}
              </Sel>}>Horas acumuladas</CardTitle>
            <LineChart series={d.series} labels={d.meses.map(mesCorto)} height={250} vacio="Hacen falta horas en al menos 2 meses para ver la evolución."/>
            <Leyenda items={leyendaObras.map(l => ({ ...l, linea: true }))}/>
          </Card>
        </div>

        <Card style={{ marginBottom: 12 }}>
          <CardTitle>Horas por mes</CardTitle>
          <StackedBars data={d.porMes} series={seriesObras} height={210}/>
          <Leyenda items={leyendaObras}/>
        </Card>

        <Card style={{ padding: 0 }}>
          <div style={{ padding: '14px 20px 0' }}><CardTitle>Detalle por disciplina</CardTitle></div>
          {d.discs.length === 0 ? <EmptyState>Sin horas con este filtro.</EmptyState> : (
            <div style={{ overflowX: 'auto' }}>
              <table className="nd-table">
                <thead>
                  <tr>
                    <th rowSpan={2} style={{ paddingLeft: 20, verticalAlign: 'bottom' }}>Disciplina</th>
                    {d.obras.map(o => <th key={o.id} colSpan={2} className="ctr" style={{ borderLeft: '0.5px solid var(--nd-border)', color: 'var(--nd-ink)' }}>{o.codigo} · {o.nombre}</th>)}
                  </tr>
                  <tr>{d.obras.map(o => <React.Fragment key={o.id}><th className="num" style={{ borderLeft: '0.5px solid var(--nd-border)' }}>Horas</th><th className="num">HH/m²</th></React.Fragment>)}</tr>
                </thead>
                <tbody>
                  {d.discs.map(x => (
                    <tr key={x.id}>
                      <td style={{ paddingLeft: 20, whiteSpace: 'nowrap' }} title={x.nombre}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 1, background: x.color || '#7F8C8D', marginRight: 8 }}/><b style={{ fontWeight: 600 }}>{x.codigo}</b></td>
                      {d.obras.map(o => { const dat = o.porDisc[x.id]; return (
                        <React.Fragment key={o.id}>
                          <td className="num" style={{ borderLeft: '0.5px solid var(--nd-border)' }}>{dat?.hh > 0 ? num1(dat.hh) : <span className="dim">—</span>}</td>
                          <td className="num" style={{ fontWeight: 600 }}>{dat?.hhm2 > 0 ? dat.hhm2.toFixed(3) : <span className="dim">—</span>}</td>
                        </React.Fragment>) })}
                    </tr>
                  ))}
                  <tr style={{ background: 'var(--nd-bg)' }}>
                    <td style={{ paddingLeft: 20, fontWeight: 700 }}>Total</td>
                    {d.obras.map(o => <React.Fragment key={o.id}><td className="num" style={{ fontWeight: 700, borderLeft: '0.5px solid var(--nd-border)' }}>{num1(o.hh)}</td><td className="num" style={{ fontWeight: 700 }}>{o.hhm2 ? o.hhm2.toFixed(3) : '—'}</td></React.Fragment>)}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>)}
    </PageWrap></Layout>
  )
}
