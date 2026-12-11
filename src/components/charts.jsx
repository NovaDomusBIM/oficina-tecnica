// Gráficos (Recharts). Archivo aparte de components/index para que Recharts
// solo se descargue en las pantallas que dibujan gráficos.
import React from 'react'
import {
  ResponsiveContainer, BarChart, Bar, LineChart as RLineChart, Line, PieChart as RPieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, LabelList, ReferenceLine,
} from 'recharts'

// Serie de marca para comparar obras / personas (no es DISC_COLORS)
export const SERIE_ND = ['#1c2628', '#3d657b', '#60a2ca', '#a8918a', '#ff6e42', '#66737a']
export const COLOR_AREA = { modelado: '#3d657b', documentacion: '#60a2ca', computos: '#a8918a', presupuesto: '#1c2628' }

const TICK = { fontSize: 10.5, fill: '#66737a', fontFamily: 'var(--font-body)' }
const GRID = { stroke: 'rgba(28,38,40,0.10)', strokeWidth: 0.5 }
const TIP = {
  contentStyle: { fontSize: 12, fontFamily: 'var(--font-body)', borderRadius: 3, border: '0.5px solid rgba(28,38,40,0.3)', boxShadow: '0 6px 18px rgba(28,38,40,0.14)', padding: '8px 10px' },
  labelStyle: { fontFamily: 'var(--font-title)', fontWeight: 700, fontSize: 11, marginBottom: 4, color: '#1c2628' },
  itemStyle: { padding: 0 },
}
const num = (v, d = 1) => (+v || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: d })

export function ChartVacio({ height = 160, children = 'Sin datos para este filtro' }) {
  return <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nd-ink-3)', fontSize: 12.5 }}>{children}</div>
}

// Leyenda compartida: cuadradito + texto
export function Leyenda({ items, style }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: 10, ...style }}>
      {items.map(i => (
        <span key={i.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--nd-ink-2)' }}>
          <i style={{ width: i.linea ? 14 : 9, height: i.linea ? 2 : 9, borderRadius: 1, background: i.color, flexShrink: 0 }}/>{i.label}
        </span>
      ))}
    </div>
  )
}

// Barras apiladas genéricas. data: [{label, [key]: n}], series: [{key,label,color}]
export function StackedBars({ data, series, height = 180, unit = 'h', barSize = 26 }) {
  if (!data?.length || !series?.length || !data.some(d => series.some(s => (d[s.key] || 0) > 0))) return <ChartVacio height={height}/>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -18, bottom: 0 }} barSize={barSize}>
        <CartesianGrid {...GRID} vertical={false}/>
        <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: 'rgba(28,38,40,0.3)', strokeWidth: 0.5 }} tickLine={false}/>
        <YAxis tick={TICK} axisLine={false} tickLine={false}/>
        <Tooltip {...TIP} cursor={{ fill: 'rgba(28,38,40,0.04)' }} formatter={(v, name) => [v > 0 ? `${num(v)} ${unit}` : '—', name]} itemSorter={i => -i.value}/>
        {series.map(s => <Bar key={s.key} dataKey={s.key} name={s.label || s.key} stackId="a" fill={s.color} isAnimationActive={false}/>)}
      </BarChart>
    </ResponsiveContainer>
  )
}

// Compatibilidad: barras apiladas por disciplina (data con porDisc)
export function StackedBarChart({ data, disciplinas, height = 160 }) {
  if (!data?.length) return <ChartVacio height={height}/>
  const rows = data.map(d => { const row = { label: d.label }; disciplinas.forEach(x => { row[x.codigo] = +(d.porDisc[x.codigo] || 0).toFixed(2) }); return row })
  const series = disciplinas.filter(x => data.some(d => (d.porDisc[x.codigo] || 0) > 0)).map(x => ({ key: x.codigo, label: x.codigo, color: x.color || '#7F8C8D' }))
  return <StackedBars data={rows} series={series} height={height}/>
}
export function DiscLegend({ disciplinas, registros, showAll = false }) {
  const activas = showAll ? disciplinas : disciplinas.filter(d => registros.some(r => r.disciplinaId === d.id))
  return <Leyenda items={activas.map(d => ({ label: d.codigo, color: d.color || '#7F8C8D' }))}/>
}

// Barras agrupadas (comparar la misma categoría entre series)
export function GroupedBars({ data, series, height = 220, unit = '', decimales = 3 }) {
  if (!data?.length || !series?.length) return <ChartVacio height={height}/>
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={2} barCategoryGap="22%">
        <CartesianGrid {...GRID} vertical={false}/>
        <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: 'rgba(28,38,40,0.3)', strokeWidth: 0.5 }} tickLine={false} interval={0}/>
        <YAxis tick={TICK} axisLine={false} tickLine={false}/>
        <Tooltip {...TIP} cursor={{ fill: 'rgba(28,38,40,0.04)' }} formatter={(v, name) => [v > 0 ? `${num(v, decimales)} ${unit}`.trim() : '—', name]}/>
        {series.map(s => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} maxBarSize={22} isAnimationActive={false}/>)}
      </BarChart>
    </ResponsiveContainer>
  )
}

// Barras horizontales con el valor al final (rankings, avance por sistema)
export function HBars({ data, height, unit = '', max, color = '#3d657b', labelWidth = 44, decimales = 0 }) {
  if (!data?.length) return <ChartVacio height={height || 120}/>
  const h = height || Math.max(60, data.length * 26 + 8)
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 44, left: 0, bottom: 0 }} barSize={12}>
        <XAxis type="number" hide domain={[0, max || 'dataMax']}/>
        <YAxis type="category" dataKey="label" tick={{ ...TICK, fontSize: 11, fill: '#46535a' }} axisLine={false} tickLine={false} width={labelWidth}/>
        <Bar dataKey="valor" isAnimationActive={false} background={{ fill: 'rgba(28,38,40,0.06)' }}>
          {data.map((d, i) => <Cell key={i} fill={d.color || color}/>)}
          <LabelList dataKey="valor" position="right" formatter={v => `${num(v, decimales)}${unit}`} style={{ fontSize: 11, fontWeight: 600, fill: '#1c2628', fontFamily: 'var(--font-body)' }}/>
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// Líneas. series: [{id,label,color,data:[]}], labels: [] (mismo largo que data)
export function LineChart({ series, height = 200, labels, unit = 'h', vacio = 'Se necesitan registros de al menos 2 meses', referencia }) {
  if (!series?.length || !labels?.length || labels.length < 2) return <ChartVacio height={height}>{vacio}</ChartVacio>
  if (!series.some(s => s.data.some(v => v > 0))) return <ChartVacio height={height}/>
  const data = labels.map((label, i) => { const row = { label }; series.forEach(s => { row[s.id] = s.data[i] ?? null }); return row })
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RLineChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
        <CartesianGrid {...GRID} vertical={false}/>
        <XAxis dataKey="label" tick={TICK} axisLine={{ stroke: 'rgba(28,38,40,0.3)', strokeWidth: 0.5 }} tickLine={false}/>
        <YAxis tick={TICK} axisLine={false} tickLine={false}/>
        <Tooltip {...TIP} formatter={(v, name) => [v == null ? '—' : `${num(v)} ${unit}`, name]}/>
        {referencia != null && <ReferenceLine y={referencia} stroke="#ff6e42" strokeWidth={1} strokeDasharray="4 3"/>}
        {series.map(s => (
          <Line key={s.id} type="linear" dataKey={s.id} name={s.label || s.id} stroke={s.color || '#3d657b'} strokeWidth={1.75} connectNulls
            dot={{ r: 2.5, fill: '#fff', stroke: s.color || '#3d657b', strokeWidth: 1.5 }} activeDot={{ r: 4 }} isAnimationActive={false}/>
        ))}
      </RLineChart>
    </ResponsiveContainer>
  )
}
export const ComparadorLineChart = LineChart

// Anillo (se usa poco: para repartos, preferir HBars o una tabla con barras)
export function DonutChart({ data, size = 180, showAll = false, allDiscs = [], unidad = 'horas' }) {
  const display = showAll && allDiscs.length
    ? allDiscs.map(d => ({ label: d.codigo, valor: data.find(x => x.label === d.codigo)?.valor || 0, color: d.color || '#7F8C8D' }))
    : data
  const filtered = display.filter(d => d.valor > 0)
  if (!filtered.length) return <div style={{ width: size, height: size, flexShrink: 0 }}><ChartVacio height={size}>Sin datos</ChartVacio></div>
  const total = filtered.reduce((a, d) => a + d.valor, 0)
  const outerR = size / 2 - 4, innerR = outerR * 0.68
  return (
    <div style={{ width: size, height: size, position: 'relative', flexShrink: 0 }}>
      <RPieChart width={size} height={size}>
        <Pie data={filtered} dataKey="valor" nameKey="label" cx={size / 2} cy={size / 2} innerRadius={innerR} outerRadius={outerR}
          startAngle={90} endAngle={-270} strokeWidth={1} stroke="#fff" isAnimationActive={false}>
          {filtered.map((d, i) => <Cell key={i} fill={d.color || '#7F8C8D'}/>)}
        </Pie>
        <Tooltip {...TIP} formatter={(v, name) => [`${num(v)} h`, name]}/>
      </RPieChart>
      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', pointerEvents: 'none' }}>
        <div style={{ fontSize: size > 130 ? 15 : 12, fontWeight: 700, color: 'var(--nd-ink)', fontFamily: 'var(--font-title)', lineHeight: 1 }}>{num(total)}</div>
        <div style={{ fontSize: 9.5, color: 'var(--nd-ink-3)', marginTop: 3, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{unidad}</div>
      </div>
    </div>
  )
}
export function PieChart({ data, size = 160 }) { return <DonutChart data={data} size={size}/> }

// Medidor semicircular (SVG directo con strokeDasharray: el PieChart fallaba dentro de contenedores)
export function Gauge({ valor, label, color = '#3d657b', sub }) {
  const sinDato = valor == null
  const v = Math.max(0, Math.min(100, valor || 0))
  const R = 80, cxp = 100, cy = 100, arcLen = Math.PI * R
  const d = `M ${cxp - R} ${cy} A ${R} ${R} 0 0 1 ${cxp + R} ${cy}`
  return (
    <div style={{ textAlign: 'center' }}>
      <svg viewBox="0 0 200 116" style={{ width: '100%', maxWidth: 220, display: 'block', margin: '0 auto' }} role="img" aria-label={`${label}: ${sinDato ? 'sin datos' : v + ' %'}`}>
        <path d={d} fill="none" stroke="rgba(28,38,40,0.09)" strokeWidth="10"/>
        {!sinDato && <path d={d} fill="none" stroke={color} strokeWidth="10" strokeDasharray={`${(v / 100) * arcLen} ${arcLen}`}/>}
        {[0, 25, 50, 75, 100].map(t => { const a = Math.PI * (1 - t / 100); return <line key={t} x1={cxp + (R + 7) * Math.cos(a)} y1={cy - (R + 7) * Math.sin(a)} x2={cxp + (R + 11) * Math.cos(a)} y2={cy - (R + 11) * Math.sin(a)} stroke="rgba(28,38,40,0.35)" strokeWidth="0.75"/> })}
        <text x="100" y="92" textAnchor="middle" style={{ fontFamily: 'var(--font-title)', fontWeight: 700, fontSize: 36, fill: '#1c2628' }}>{sinDato ? '—' : v}</text>
        {!sinDato && <text x="100" y="110" textAnchor="middle" style={{ fontFamily: 'var(--font-body)', fontSize: 11, fill: '#66737a' }}>%</text>}
      </svg>
      <div className="nd-card-title" style={{ marginTop: 6, marginBottom: 0 }}>{label}</div>
      {sub && <div className="nd-hint" style={{ marginTop: 2 }}>{sub}</div>}
    </div>
  )
}
