// Barra de filtros de las pantallas de análisis de horas (Productividad, Comparar obras, Exportar).
import React from 'react'
import { Card, Field, Chip, Btn } from './index'
import { RANGOS_FECHA } from '../utils'

const RANGOS = [['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes'], ['mesPasado', 'Mes pasado'], ['anio', 'Este año'], ['todo', 'Todo']]

// f = { desde, hasta, rango, ...otros }. `campos` = selects extra: [{ key, label, opciones:[[valor,texto]], todos, width }]
export function FiltrosHoras({ f, setF, campos = [], rangos = ['semana', 'mes', 'mesPasado', 'anio', 'todo'], onLimpiar, children }) {
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  const aplicar = (k) => { const [desde, hasta] = RANGOS_FECHA[k](); setF(x => ({ ...x, desde, hasta, rango: k })) }
  return (
    <Card style={{ marginBottom: 12, padding: '12px 16px' }}>
      <div className="nd-filters">
        {campos.map(c => (
          <Field key={c.key} label={c.label}>
            <select className="nd-input nd-input-sm" style={{ width: c.width || 150 }} value={f[c.key] || ''} onChange={e => set(c.key, e.target.value)} aria-label={c.label}>
              {c.todos !== false && <option value="">{c.todos || 'Todos'}</option>}
              {c.opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </Field>
        ))}
        <Field label="Desde"><input className="nd-input nd-input-sm" type="date" style={{ width: 138 }} value={f.desde} onChange={e => setF(x => ({ ...x, desde: e.target.value, rango: '' }))} aria-label="Desde"/></Field>
        <Field label="Hasta"><input className="nd-input nd-input-sm" type="date" style={{ width: 138 }} value={f.hasta} onChange={e => setF(x => ({ ...x, hasta: e.target.value, rango: '' }))} aria-label="Hasta"/></Field>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {RANGOS.filter(([k]) => rangos.includes(k)).map(([k, l]) => <Chip key={k} active={f.rango === k} onClick={() => aplicar(k)}>{l}</Chip>)}
        </div>
        {onLimpiar && <Btn variant="ghost" size="sm" onClick={onLimpiar} style={{ marginBottom: 2 }}>Limpiar</Btn>}
        {children}
      </div>
    </Card>
  )
}
// Texto corto del período elegido, para subtítulos y encabezados
export function textoPeriodo(f) {
  const fm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}`
  if (f.desde && f.hasta) return f.desde === f.hasta ? fm(f.desde) : `${fm(f.desde)} al ${fm(f.hasta)}`
  if (f.desde) return `desde ${fm(f.desde)}`
  if (f.hasta) return `hasta ${fm(f.hasta)}`
  return 'todo el historial'
}
