import React, { useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, ProyectoSelect, Card, CardTitle, EmptyState, Loading } from '../../components'
import { Gauge, HBars, COLOR_AREA } from '../../components/charts'
import { useProdStore, calcularDocPorSistema, calcularComputos } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { RUBROS } from '../../data/catalogoProd'
import { BarChart2 } from 'lucide-react'

function BarrasPorSistema({ titulo, data, color, pie }) {
  return (
    <Card>
      <CardTitle>{titulo}</CardTitle>
      {data.length ? <HBars data={data} max={100} unit="%" color={color}/> : <p className="nd-hint">Sin datos.</p>}
      {pie && <p className="nd-hint" style={{ marginTop: 8 }}>{pie}</p>}
    </Card>
  )
}

export function ProdDashboard() {
  const proyectos = useStore(s => s.proyectos)
  const { avance, planos, computosRubro, prodListo, initProd } = useProdStore()
  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)

  useEffect(() => { initProd() }, [])

  const filas = useMemo(() => avance.filter(a => a.proyectoId === proyectoId), [avance, proyectoId])
  const planosP = useMemo(() => planos.filter(p => p.proyectoId === proyectoId), [planos, proyectoId])
  const docPorSistema = useMemo(() => calcularDocPorSistema(planosP), [planosP])
  // Cómputos por rubro del índice CPO (pestaña Cómputos)
  const comp = useMemo(() => calcularComputos(computosRubro.filter(r => r.proyectoId === proyectoId)), [computosRubro, proyectoId])

  const general = useMemo(() => {
    const prom = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0
    return { modelado: prom(filas.map(f => f.modelado || 0)), documentacion: prom(Object.values(docPorSistema)), computos: comp.pct }
  }, [filas, docPorSistema, comp])

  const barrasMod = useMemo(() => [...new Set(filas.map(f => f.sistema))].sort().map(s => {
    const fs = filas.filter(f => f.sistema === s)
    return { label: s, valor: Math.round(fs.reduce((a, f) => a + (f.modelado || 0), 0) / fs.length) }
  }), [filas])
  // Cómputos por especialidad del índice CPO (50 Hormigón, 52 Sanitario…)
  const barrasComp = useMemo(() => comp.porEspecialidad.filter(e => e.pct != null).map(e => ({ label: e.especialidad, valor: e.pct })), [comp])
  const barrasDoc = useMemo(() => RUBROS.filter(r => docPorSistema[r.id] != null).map(r => ({ label: r.id, valor: docPorSistema[r.id] })), [docPorSistema])

  const sinDatos = filas.length === 0 && planosP.length === 0 && comp.total === 0
  const proy = proyectos.find(p => p.id === proyectoId)

  return (
    <Layout><PageWrap>
      <Topbar title="Avance" subtitle={`${proy ? `${proy.codigo} · ${proy.nombre}` : 'Obra'} · modelado, documentación y cómputos`}>
        <ProyectoSelect value={proyectoId} onChange={setProyectoId} proyectos={proyectos}/>
      </Topbar>

      {!prodListo ? <Loading/> : sinDatos ? (
        <Card><EmptyState icon={BarChart2} hint="Cargá planos, el avance general o los rubros de cómputo.">No hay datos de avance todavía para esta obra.</EmptyState></Card>
      ) : (
        <>
          <Card style={{ marginBottom: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 16 }}>
              <Gauge label="Modelado" valor={general.modelado} color={COLOR_AREA.modelado} sub="Promedio de la grilla sistema × nivel"/>
              <Gauge label="Documentación" valor={general.documentacion} color={COLOR_AREA.documentacion} sub={`Promedio por rubro · ${planosP.length} planos`}/>
              <Gauge label="Cómputos" valor={general.computos} color={COLOR_AREA.computos} sub={comp.total ? `${comp.contados} rubros del índice CPO` : 'Sin rubros cargados'}/>
            </div>
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12, alignItems: 'start' }}>
            <BarrasPorSistema titulo="Modelado por sistema" data={barrasMod} color={COLOR_AREA.modelado}/>
            <BarrasPorSistema titulo="Documentación por rubro" data={barrasDoc} color={COLOR_AREA.documentacion}/>
            <BarrasPorSistema titulo="Cómputos por especialidad" data={barrasComp} color={COLOR_AREA.computos} pie="Código de especialidad del índice CPO (50 Hormigón, 52 Sanitario…)."/>
          </div>
        </>
      )}
    </PageWrap></Layout>
  )
}
