// Datos FALSOS para las pruebas de render. Nada de esto sale de producción.
import { DISCIPLINAS } from '../src/data/mock'
import { RUBROS, SUBRUBROS, PERSONAS_SEED, SEED_COMPUTOS_EJEMPLO, SEED_PLAN_EJEMPLO } from '../src/data/catalogoProd'

let s = 42
const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
const pick = (a) => a[Math.floor(rnd() * a.length)]
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const USUARIOS_FAKE = [
  { id: 'uA', nombre: 'Ana Pérez', iniciales: 'AP', rol: 'admin', email: 'admin@prueba.test', color: '#8E44AD', horaEntrada: '09:00', horaSalida: '18:00', almuerzoHoras: 1 },
  { id: 'uB', nombre: 'Carla Gómez', iniciales: 'CG', rol: 'usuario', email: 'usuario@prueba.test', color: '#795548', horaEntrada: '09:00', horaSalida: '18:00', almuerzoHoras: 1 },
  { id: 'uC', nombre: 'Visor Prueba', iniciales: 'VP', rol: 'visor', email: 'visor@prueba.test', color: '#3d657b' },
]
const proyectos = [
  { id: 'p52', codigo: '52', nombre: 'Casa Ejemplo', estado: 'activo', m2Bruto: 519, m2Neto: { ARQ: 480, EST: 519 } },
  { id: 'p9', codigo: '9', nombre: 'Oficinas Centro', estado: 'activo', m2Bruto: 4500, m2Neto: { ARQ: 4000 } },
  { id: 'p10', codigo: '10', nombre: 'Edificio Demo', estado: 'activo', m2Bruto: 3200, m2Neto: { ARQ: 2800, EST: 3200, SAN: 2400, AFC: 1800, ELE: 2400, CMA: 2000 } },
  { id: 'p11', codigo: '11', nombre: 'Torre Norte', estado: 'activo', m2Bruto: 4800, m2Neto: { ARQ: 4200, EST: 4800 } },
]
const registros = []
{
  const hoy = new Date(); let n = 0
  for (let d = new Date(2026, 4, 18); d <= hoy; d.setDate(d.getDate() + 1)) {
    if ([0, 6].includes(d.getDay())) continue
    for (const u of ['uA', 'uB']) {
      const partes = rnd() < 0.35 ? 2 : 1
      for (let k = 0; k < partes; k++) {
        const disc = pick(DISCIPLINAS)
        registros.push({ id: `r${n++}`, usuarioId: u, proyectoId: rnd() < 0.82 ? 'p10' : pick(['p52', 'p9', 'p11']), disciplinaId: disc.id,
          area: disc.requiereArea ? pick(['Modelado', 'Documentación', 'Cómputos']) : null, fase: 'Proyecto', fecha: iso(d),
          horas: +(8 / partes - rnd()).toFixed(2), nota: rnd() < 0.2 ? 'Nota de prueba' : null,
          horaInicio: k === 0 && rnd() < 0.5 ? d.getTime() + 9 * 3600e3 : '09:00', horaFin: '13:00' })
      }
    }
  }
  registros.push({ id: 'rSinDisc', usuarioId: 'uA', proyectoId: 'p10', disciplinaId: '', area: null, fase: 'Proyecto', fecha: iso(hoy), horas: 1 })
}
const planos = [], revisiones = [], impresiones = []
{
  let nr = 0, ni = 0
  const add = (id, rubro, sub, subCod, num, extra = {}) => {
    const rev = extra.revActual || pick(['00', '00', '01', '02'])
    planos.push({ id, proyectoId: 'p10', codObra: '10', rubro, subrubro: sub, subrubroCod: subCod, numero: num, titulo: `PLANTA ${num} ${sub}`.slice(0, 40),
      escala: '1:50', status: pick(['En Elaboracion', 'Terminado y Aprobado', 'Terminado a Revisar']), avance: pick([0, 40, 80, 100, 100, 100]), formato: 'A2',
      digital: 'ONEDRIVE', documentaPor: pick(['A.P', 'B.D', '', 'XX']), revActual: rev, estado: 'VIGENTE', creadoEl: 1780000000000 + nr, fechaFin: '', ...extra })
    for (let r = 0; r <= parseInt(rev, 10); r++) {
      const rr = String(r).padStart(2, '0'), vig = rr === rev
      revisiones.push({ id: `rev${nr++}`, planoId: id, rev: rr, observaciones: 'EMISION', notas: '',
        emision: pick([null, '2026-09-21', '2026-10-06', 1767225600000, '2026-11-03']), documentaPor: pick(['A.P', 'B.D', '']), estado: vig ? 'VIGENTE' : 'SUPERADA', creadoEl: 1780000000000 + nr })
    }
    if (rnd() < 0.4) impresiones.push({ id: `imp${ni}`, proyectoId: 'p10', planoId: id, titulo: `PLANTA ${num}`, rev: pick(['00', rev]), imprime: pick(['A.P', 'B.D']),
      recibio: pick(['D.R.', 'C.G.', '']), fecha: pick(['2026-09-21', null, new Date('2026-06-04').getTime()]), estado: pick(['IMPRESO A ENTREGAR', 'IMPRESO VIGENTE', 'IMPRESO VIGENTE', 'SUPERADO A RETIRAR']),
      registro: `10-${String(++ni).padStart(4, '0')}`, creadoEl: 1780000000000 + ni })
  }
  RUBROS.forEach(r => (SUBRUBROS[r.cod] || []).slice(0, 4).forEach(sr => {
    for (let n = 1; n <= 3; n++) add(`10-${r.id}-${sr.cod}-${String(n).padStart(2, '0')}`, r.cod, sr.desc, sr.cod, String(n).padStart(2, '0'))
  }))
  // Casos borde: ID viejo invertido, copia -C1, código no estándar, sin rubro, revisión sin fecha
  add('10-ELE-07-IT', '06-ELE', 'ILUMINACION Y TOMAS', '07', 'IT')
  add('10-ARQ-PA-01-C1', '01-ARQ', 'PLANTAS ARQUITECTURA', 'PA', '01-C1')
  add('10-ARQ-CE-PP01-Cotizacion', '01-ARQ', 'CERRAMIENTOS', 'CE', 'PP01')
  add('10-XXX-ZZ-01', '', '', '', '', { titulo: '' })
}
const avance = []
;['ARQ', 'EST', 'SAN', 'AFC', 'ELE'].forEach(sis => ['P00', 'P01', 'P02', 'P13'].forEach(niv => avance.push({ id: `p10_${sis}_${niv}`, proyectoId: 'p10', sistema: sis, nivel: niv, modelado: pick([40, 80, 100]), computos: 100 })))
SEED_COMPUTOS_EJEMPLO.slice(0, 40).forEach(r => avance.push({ id: `p10_CPO_${r.rubro}`, tipo: 'computo', proyectoId: 'p10', rubro: r.rubro, descripcion: r.descripcion, origen: r.origen || '',
  estado: pick(['sin', 'modelado', 'exportado', 'controlado', 'controlado', 'na']), estadoPres: pick(['pend', 'est', 'comp', 'ok', undefined]), nota: '', actualizadoPor: 'AP', actualizadoEl: 1790000000000 }))
const plan = []
Object.entries(SEED_PLAN_EJEMPLO).forEach(([area, discs]) => Object.entries(discs).forEach(([d, h]) => {
  plan.push({ id: `p11_${area}_${d}`, proyectoId: 'p11', area, disciplina: d, horas: h })
  plan.push({ id: `p10_${area}_${d}`, proyectoId: 'p10', area, disciplina: d, horas: Math.round(h / 3) })
}))
const hoy = new Date(), mas = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return iso(d) }
const tareas = [
  { id: 't1', proyectoId: 'p10', titulo: 'Cielorrasos P13', categoria: 'ARQUITECTURA', fecha: mas(2), estado: 'pendiente', responsable: 'A.P', notas: '', creadoEl: 1, creadoPor: 'Ana Pérez', prioridad: true },
  { id: 't2', proyectoId: 'p10', titulo: 'Sala de termotanques', categoria: 'INSTALACIONES', fecha: mas(-3), estado: 'en_curso', responsable: 'B.D', notas: 'x', creadoEl: 2, planos: ['10-ARQ-PA-01'] },
  { id: 't3', proyectoId: 'p10', titulo: 'Sin fecha', categoria: 'ADMINISTRACIÓN', fecha: '', estado: 'pendiente', responsable: '', creadoEl: 3 },
  { id: 't4', proyectoId: 'p10', titulo: 'Hecha vieja', categoria: 'CÓMPUTOS', fecha: mas(-20), estado: 'hecha', responsable: 'A.P', creadoEl: 4 },
  { id: 't5', proyectoId: 'p10', titulo: 'Hecha con fecha', categoria: 'CÓMPUTOS', fecha: mas(-10), estado: 'hecha', completadoEl: Date.now() - 9 * 864e5, responsable: 'A.P', creadoEl: 5 },
]
const actividad = Array.from({ length: 30 }, (_, i) => ({ id: `a${i}`, entidad: pick(['plano', 'revision', 'impresion', 'avance', 'tarea', 'restriccion']), accion: pick(['crear', 'editar', 'borrar', 'avance', 'emitir', 'completar']),
  proyectoId: 'p10', refId: 'x', texto: `Cambio de prueba ${i}`, usuario: pick(['Ana Pérez', 'Carla Gómez']), usuarioId: 'uA', creadoEl: Date.now() - i * 36e5 }))
export const FAKE = {
  usuarios: USUARIOS_FAKE, proyectos, disciplinas: DISCIPLINAS, registros,
  ndprod_planos: planos, ndprod_revisiones: revisiones, ndprod_impresiones: impresiones, ndprod_avance: avance,
  ndprod_personas: PERSONAS_SEED.map((p, i) => ({ ...p, id: `per${i}` })), ndprod_catalogo: [{ id: 'c1', rubro: '01-ARQ', desc: 'CONTRAPISOS ESPECIALES', cod: 'CCE' }],
  ndprod_maestro: [{ id: 'm1', tipo: 'rubro', cod: '10-COM', nombre: '', oculto: true }, { id: 'm2', tipo: 'sub_override', rubro: '01-ARQ', codOriginal: 'BQ', desc: 'BANQUINAS', cod: 'BQ', oculto: true }],
  ndprod_plan: plan, ndprod_actividad: actividad, ndprod_tareas: tareas,
  ndprod_restricciones: [
    { id: 'R1', codigo: 'R-01', proyectoId: 'p10', descripcion: 'Alturas y premarcos P13/P14', responsable: 'Dirección', fechaNecesaria: mas(-5), estado: 'abierta', fechaCierre: '', frena: ['10-ARQ-CI-01', 'no-existe'], creadoEl: 1 },
    { id: 'R2', codigo: 'R-02', proyectoId: 'p10', descripcion: 'Terminaciones P00', responsable: '', fechaNecesaria: '', estado: 'cerrada', fechaCierre: mas(-2), frena: [], creadoEl: 2 },
  ],
  ndprod_snapshots: [
    { id: 'p10_2026-07-15', proyectoId: 'p10', fecha: '2026-07-15', modelado: 100, documentacion: 93, computos: 100, origen: 'informe-ppt', por_sistema: [] },
    { id: 'p10_2026-08-31', proyectoId: 'p10', fecha: '2026-08-31', modelado: 100, documentacion: 85, computos: 100, origen: 'informe-ppt', por_sistema: [] },
    { id: 'p10_2026-10-31', proyectoId: 'p10', fecha: '2026-10-31', modelado: 56, documentacion: 93, computos: 81, presupuesto: 77, computosMetodo: 'rubros', computos_por_especialidad: [], por_sistema: [], origen: 'export' },
    { id: 'p10_2026-09-30', proyectoId: 'p10', fecha: '2026-09-30', modelado: 56, documentacion: 90, computos: 70, presupuesto: 60, computosMetodo: 'rubros', computos_por_especialidad: [], por_sistema: [], origen: 'export' },
  ],
  vistas_ejecutivas: [],
  config: [{ id: 'tiempoLibre', horaEntrada: '08:30', horaSalida: '18:00', feriados: ['2026-05-25', '2026-12-24', '2026-12-25'], diasEstudioPorUsuario: { uB: ['2026-11-05'] }, diasNoLaborables: [] },
    { id: 'areas', lista: ['Modelado', 'Documentación', 'Cómputos', 'Coordinación'] }],
}
