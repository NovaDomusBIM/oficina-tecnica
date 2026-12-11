import React, { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { Layout, PageWrap, Topbar, Card, CardTitle, Btn, Kpi, Grid, Ranking, DiscBadge, EmptyState } from '../../components'
import { FiltrosHoras, textoPeriodo } from '../../components/Filtros'
import { exportExcel, fmtFecha, exportPDF, num1 } from '../../utils'
import { Download, FileDown, FileSpreadsheet } from 'lucide-react'

const VACIO = { desde: '', hasta: '', rango: 'todo', proyectoId: '', disciplinaId: '', usuarioId: '', area: '' }

export function Reportes() {
  const { registros, proyectos, disciplinas, usuarios, usuarioActual, areas, avisar } = useStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  const [f, setF] = useState(VACIO)
  const [exportando, setExportando] = useState(false)
  const [limite, setLimite] = useState(200)

  const { filtrados, totalHH, porDisc, dias } = useMemo(() => {
    const base = isAdmin ? registros : registros.filter(r => r.usuarioId === usuarioActual?.id)
    const filtrados = base.filter(r =>
      (!f.desde || r.fecha >= f.desde) && (!f.hasta || r.fecha <= f.hasta) &&
      (!f.proyectoId || r.proyectoId === f.proyectoId) && (!f.disciplinaId || r.disciplinaId === f.disciplinaId) &&
      (!f.usuarioId || r.usuarioId === f.usuarioId) && (!f.area || r.area === f.area)
    ).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    const suma = (l) => l.reduce((a, r) => a + (+r.horas || 0), 0)
    const porDisc = disciplinas.map(d => ({ label: d.codigo, title: d.nombre, color: d.color || '#7F8C8D', valor: suma(filtrados.filter(r => r.disciplinaId === d.id)) }))
      .filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor)
    return { filtrados, totalHH: suma(filtrados), porDisc, dias: new Set(filtrados.map(r => r.fecha)).size }
  }, [registros, disciplinas, isAdmin, usuarioActual, f])

  const discMap = useMemo(() => Object.fromEntries(disciplinas.map(d => [d.id, d])), [disciplinas])
  const proyMap = useMemo(() => Object.fromEntries(proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`])), [proyectos])
  const userMap = useMemo(() => Object.fromEntries(usuarios.map(u => [u.id, u.nombre])), [usuarios])

  const excel = async () => {
    setExportando(true)
    try { await exportExcel(filtrados, usuarios, proyectos, disciplinas) }
    catch (e) { avisar(`No se pudo generar el Excel: ${e?.message || e}`, 'error') }
    finally { setExportando(false) }
  }

  return (
    <Layout><PageWrap>
      <Topbar title="Exportar horas" subtitle={`${filtrados.length} registros · ${textoPeriodo(f)}`}>
        <Btn onClick={() => exportPDF('reportes-contenido', 'OficinaTecnica_Horas.pdf')} variant="secondary"><FileDown size={14}/>PDF</Btn>
        <Btn onClick={excel} disabled={exportando || !filtrados.length}><Download size={14}/>{exportando ? 'Generando…' : 'Exportar Excel'}</Btn>
      </Topbar>

      <FiltrosHoras f={f} setF={setF} onLimpiar={() => setF(VACIO)} rangos={['hoy', 'semana', 'mes', 'mesPasado', 'todo']} campos={[
        { key: 'proyectoId', label: 'Obra', todos: 'Todas', width: 170, opciones: proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`]) },
        { key: 'disciplinaId', label: 'Disciplina', todos: 'Todas', width: 130, opciones: disciplinas.map(d => [d.id, d.codigo]) },
        ...(isAdmin ? [{ key: 'usuarioId', label: 'Persona', todos: 'Todas', opciones: usuarios.filter(u => u.rol !== 'visor').map(u => [u.id, u.nombre]) }] : []),
        { key: 'area', label: 'Área', todos: 'Todas', width: 140, opciones: areas.map(a => [a, a]) },
      ]}/>

      <div id="reportes-contenido">
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,3fr)', gap: 12, marginBottom: 12, alignItems: 'start' }}>
          <Grid cols={2}>
            <Kpi label="Horas" value={num1(totalHH)} unit="h"/>
            <Kpi label="Registros" value={filtrados.length}/>
            <Kpi label="Días con horas" value={dias}/>
            <Kpi label="Promedio por día" value={dias ? num1(totalHH / dias) : '—'} unit={dias ? 'h' : ''}/>
          </Grid>
          <Card>
            <CardTitle>Resumen por disciplina</CardTitle>
            <Ranking filas={porDisc} vacio="Sin horas con este filtro."/>
          </Card>
        </div>

        <Card style={{ padding: 0 }}>
          <div style={{ padding: '14px 20px 0' }}><CardTitle>Detalle de registros</CardTitle></div>
          {filtrados.length === 0 ? <EmptyState icon={FileSpreadsheet} hint="Cambiá el período o limpiá los filtros.">Sin resultados para los filtros aplicados.</EmptyState> : (
            <table className="nd-table">
              <thead><tr>
                {isAdmin && <th style={{ paddingLeft: 20 }}>Persona</th>}
                <th style={isAdmin ? undefined : { paddingLeft: 20 }}>Obra</th><th>Disciplina</th><th>Área</th><th>Fase</th><th>Fecha</th><th className="num" style={{ paddingRight: 20 }}>Horas</th>
              </tr></thead>
              <tbody>
                {filtrados.slice(0, limite).map(r => (
                  <tr key={r.id}>
                    {isAdmin && <td style={{ paddingLeft: 20 }}>{userMap[r.usuarioId] || '—'}</td>}
                    <td style={isAdmin ? undefined : { paddingLeft: 20 }}>{proyMap[r.proyectoId] || '—'}</td>
                    <td><DiscBadge disc={discMap[r.disciplinaId]}/></td>
                    <td className="dim">{r.area || '—'}</td>
                    <td className="dim">{r.fase || '—'}</td>
                    <td className="dim">{fmtFecha(r.fecha)}</td>
                    <td className="num" style={{ fontWeight: 600, paddingRight: 20 }}>{(+r.horas || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {filtrados.length > limite && <div style={{ padding: 12, textAlign: 'center' }}>
            <Btn variant="secondary" onClick={() => setLimite(l => l + 400)}>Ver más ({filtrados.length - limite} restantes)</Btn>
            <p className="nd-hint" style={{ marginTop: 6 }}>El Excel exporta siempre todos los registros del filtro.</p>
          </div>}
        </Card>
      </div>
    </PageWrap></Layout>
  )
}
