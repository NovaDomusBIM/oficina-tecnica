import React, { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { Layout, PageWrap, Topbar, Card, CardTitle, Kpi, Grid, Btn, Bar, Avatar, Segmented, EmptyState } from '../../components'
import { FiltrosHoras, textoPeriodo } from '../../components/Filtros'
import { LineChart, Leyenda, SERIE_ND } from '../../components/charts'
import { calcularHHm2, calcularOcupacion, hoy, exportPDF, num1, proyectoMasActivo } from '../../utils'
import { FASES } from '../../data/mock'
import { FileDown, BarChart2 } from 'lucide-react'

const VACIO = { proyectoId: '', usuarioId: '', fase: '', desde: '', hasta: '', rango: 'todo' }
const mesCorto = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' }).replace('.', '')

export function Metricas() {
  const { registros, proyectos, disciplinas, usuarios, usuarioActual, tiempoLibre } = useStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  const [f, setF] = useState(() => ({ ...VACIO, proyectoId: proyectoMasActivo(registros, proyectos) }))
  const [serie, setSerie] = useState('total')

  const d = useMemo(() => {
    const regs = registros.filter(r =>
      (!f.proyectoId || r.proyectoId === f.proyectoId) && (!f.usuarioId || r.usuarioId === f.usuarioId) &&
      (!f.desde || r.fecha >= f.desde) && (!f.hasta || r.fecha <= f.hasta) && (!f.fase || r.fase === f.fase))
    const suma = (l) => l.reduce((a, r) => a + (+r.horas || 0), 0)
    const total = suma(regs)
    const proy = f.proyectoId ? proyectos.find(p => p.id === f.proyectoId) : null
    const m = proy ? (calcularHHm2(regs, proyectos, disciplinas)[proy.id] || {}) : {}
    const filas = disciplinas.map(x => {
      const hh = suma(regs.filter(r => r.disciplinaId === x.id))
      const clave = x.codigo.split('-')[1] || x.codigo
      const m2 = proy?.m2Neto?.[clave] || 0
      return { id: x.id, codigo: x.codigo, nombre: x.nombre, color: x.color || '#7F8C8D', hh, m2, hhm2: m2 > 0 && hh > 0 ? hh / m2 : null }
    }).sort((a, b) => b.hh - a.hh)
    const dias = new Set(regs.map(r => r.fecha)).size
    // Ocupación: usa el período filtrado; sin fechas, el mes en curso
    const h = hoy()
    const ocDesde = f.desde || (h.slice(0, 7) + '-01'), ocHasta = (f.hasta && f.hasta < h) ? f.hasta : h
    const personas = (isAdmin ? usuarios.filter(u => u.rol !== 'visor') : usuarios.filter(u => u.id === usuarioActual?.id))
      .map(u => {
        let oc = { hhDisp: 0, hhReales: 0, pct: 0, diasLab: 0 }
        try { if (ocDesde <= ocHasta) oc = calcularOcupacion(registros, u, tiempoLibre, ocDesde, ocHasta) } catch (e) { /* horario incompleto */ }
        return { ...u, ...oc, enFiltro: suma(regs.filter(r => r.usuarioId === u.id)) }
      }).filter(u => u.hhReales > 0 || u.enFiltro > 0 || u.id === usuarioActual?.id)
    // Tendencia mensual (del filtro)
    const meses = [...new Set(regs.map(r => (r.fecha || '').slice(0, 7)).filter(Boolean))].sort()
    const porMes = (lista) => meses.map(mm => +suma(lista.filter(r => r.fecha.startsWith(mm))).toFixed(1))
    const series = serie === 'persona'
      ? personas.filter(u => u.enFiltro > 0).map((u, i) => ({ id: u.id, label: u.nombre, color: u.color || SERIE_ND[i % SERIE_ND.length], data: porMes(regs.filter(r => r.usuarioId === u.id)) }))
      : serie === 'disciplina'
        ? filas.filter(x => x.hh > 0).slice(0, 6).map(x => ({ id: x.id, label: x.codigo, color: x.color, data: porMes(regs.filter(r => r.disciplinaId === x.id)) }))
        : [{ id: 'total', label: 'Total', color: SERIE_ND[1], data: porMes(regs) }]
    return { regs, total, proy, hhm2Bruto: m.hhm2Bruto || null, filas, dias, personas, ocDesde, ocHasta, meses, series, maxHH: Math.max(...filas.map(x => x.hh), 0.0001) }
  }, [registros, proyectos, disciplinas, usuarios, tiempoLibre, usuarioActual, isAdmin, f, serie])

  const activas = d.filas.filter(x => x.hh > 0)
  const ocTexto = f.desde || f.hasta ? textoPeriodo({ desde: d.ocDesde, hasta: d.ocHasta }) : 'mes en curso'

  return (
    <Layout><PageWrap>
      <Topbar title="Productividad HH/m²" subtitle={`${d.proy ? `${d.proy.codigo} · ${d.proy.nombre}` : 'Todas las obras'} · ${textoPeriodo(f)}`}>
        <Btn onClick={() => exportPDF('metricas-contenido', 'OficinaTecnica_Productividad.pdf')} variant="secondary"><FileDown size={14}/>PDF</Btn>
      </Topbar>

      <FiltrosHoras f={f} setF={setF} onLimpiar={() => setF(VACIO)} campos={[
        { key: 'proyectoId', label: 'Obra', todos: 'Todas las obras', width: 180, opciones: proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`]) },
        ...(isAdmin ? [{ key: 'usuarioId', label: 'Persona', todos: 'Todas', opciones: usuarios.filter(u => u.rol !== 'visor').map(u => [u.id, u.nombre]) }] : []),
        { key: 'fase', label: 'Fase', todos: 'Todas', width: 130, opciones: FASES.map(x => [x, x]) },
      ]}/>

      <div id="metricas-contenido">
        <Grid cols={4} style={{ marginBottom: 12 }}>
          <Kpi label="Horas del período" value={num1(d.total)} unit="h" sub={`${d.regs.length} registros en ${d.dias} días`}/>
          <Kpi label="HH/m² bruto" value={d.hhm2Bruto ?? '—'} sub={d.proy ? `${(d.proy.m2Bruto || 0).toLocaleString('es-AR')} m² brutos` : 'Elegí una obra para calcularlo'}
            title="Horas del filtro dividido los m² brutos de la obra"/>
          <Kpi label="Promedio por día" value={d.dias ? num1(d.total / d.dias) : '—'} unit={d.dias ? 'h' : ''} sub="Sobre los días con horas cargadas"/>
          <Kpi label="Disciplinas con horas" value={activas.length} unit={`de ${disciplinas.length}`} sub={activas[0] ? `La mayor: ${activas[0].codigo} (${Math.round(activas[0].hh / (d.total || 1) * 100)}%)` : 'Sin horas'}/>
        </Grid>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,3fr) minmax(0,2fr)', gap: 12, marginBottom: 12, alignItems: 'start' }}>
          <Card style={{ padding: 0 }}>
            <div style={{ padding: '14px 20px 0' }}><CardTitle>Horas y HH/m² neto por disciplina</CardTitle></div>
            {activas.length === 0 ? <EmptyState icon={BarChart2}>No hay horas con este filtro.</EmptyState> : (
              <table className="nd-table">
                <thead><tr>
                  <th style={{ paddingLeft: 20 }}>Disciplina</th><th style={{ width: '34%' }}>Reparto</th><th className="num">Horas</th><th className="num">%</th>
                  <th className="num" title="m² netos de la disciplina cargados en el proyecto">m² neto</th><th className="num" style={{ paddingRight: 20 }}>HH/m²</th>
                </tr></thead>
                <tbody>
                  {d.filas.map(x => (
                    <tr key={x.id} style={{ opacity: x.hh > 0 ? 1 : 0.5 }}>
                      <td style={{ paddingLeft: 20, whiteSpace: 'nowrap' }} title={x.nombre}>
                        <i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 1, background: x.color, marginRight: 8 }}/><b style={{ fontWeight: 600 }}>{x.codigo}</b>
                      </td>
                      <td><Bar value={x.hh} max={d.maxHH} color={x.color}/></td>
                      <td className="num">{x.hh > 0 ? num1(x.hh) : '—'}</td>
                      <td className="num dim">{x.hh > 0 ? `${Math.round(x.hh / d.total * 100)}%` : ''}</td>
                      <td className="num dim">{x.m2 ? x.m2.toLocaleString('es-AR') : '—'}</td>
                      <td className="num" style={{ paddingRight: 20, fontWeight: 600 }}>{x.hhm2 != null ? x.hhm2.toFixed(3) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="nd-hint" style={{ padding: '10px 20px 14px' }}>
              {d.proy ? 'HH/m² neto = horas de la disciplina sobre sus m² netos (se cargan en Administración › Proyectos). Sin m² cargados no se calcula.' : 'Con todas las obras juntas no hay m² de referencia: elegí una obra para ver HH/m².'}
            </p>
          </Card>

          <Card>
            <CardTitle>Ocupación · {ocTexto}</CardTitle>
            {d.personas.length === 0 && <p className="nd-hint">Sin personas con horas.</p>}
            {d.personas.map(u => (
              <div key={u.id} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Avatar iniciales={u.iniciales} color={u.color} size={22}/>
                  <span style={{ fontWeight: 600, fontSize: 13, flex: 1 }}>{u.nombre}</span>
                  <span style={{ fontFamily: 'var(--font-title)', fontWeight: 700, fontSize: 15 }}>{u.hhDisp > 0 ? `${u.pct}%` : '—'}</span>
                </div>
                {/* Barra con marca del 100 %: lo que pasa del 100 se ve como exceso */}
                <div style={{ position: 'relative' }}>
                  <Bar value={Math.min(u.pct, 120)} max={120} color={u.pct > 105 ? 'var(--nd-amber)' : (u.color || 'var(--nd-mid)')} height={8}/>
                  <i title="100 %" style={{ position: 'absolute', left: `${100 / 120 * 100}%`, top: -2, bottom: -2, width: 1, background: 'var(--nd-ink)' }}/>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--nd-ink-3)', marginTop: 4 }}>
                  <span>{num1(u.hhReales)} h cargadas</span><span>{num1(u.hhDisp)} h disponibles · {u.diasLab} días hábiles</span>
                </div>
              </div>
            ))}
            <p className="nd-hint" style={{ borderTop: '0.5px solid var(--nd-border)', paddingTop: 10 }}>
              Disponibles = días hábiles × jornada de cada persona, sin feriados ni ausencias. Cuenta las horas de todas las obras, no solo la filtrada.
            </p>
          </Card>
        </div>

        <Card>
          <CardTitle right={<Segmented label="Ver por" value={serie} onChange={setSerie} options={[['total', 'Total'], ...(isAdmin ? [['persona', 'Por persona']] : []), ['disciplina', 'Por disciplina']]}/>}>Tendencia mensual de horas</CardTitle>
          <LineChart series={d.series} labels={d.meses.map(mesCorto)} height={230} vacio="Hacen falta horas en al menos 2 meses para ver la tendencia."/>
          {d.series.length > 1 && d.meses.length > 1 && <Leyenda items={d.series.map(s => ({ label: s.label, color: s.color, linea: true }))}/>}
        </Card>
      </div>
    </PageWrap></Layout>
  )
}
