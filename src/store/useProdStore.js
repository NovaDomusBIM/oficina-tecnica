import { create } from 'zustand'
import {
  getCol, listenCol, addItem, setItem, updateItem, deleteItem
} from '../services/firebase'
import { RUBROS, SUBRUBROS, textoEmision, ESTADOS_COMPUTO, ESTADOS_PRESUPUESTO, ESPECIALIDADES_CPO, SEED_COMPUTOS_EJEMPLO } from '../data/catalogoProd'
import { useStore } from './useStore'
import { fechaLocal, calcularOcupacion, aFechaISO } from '../utils'

// Obra elegida en Producción: se comparte entre pantallas y se recuerda en este navegador.
const PROY_KEY = 'nd_prod_proyecto'
const leerProy = () => { try { return localStorage.getItem(PROY_KEY) || 'p10' } catch (e) { return 'p10' } }

// Colecciones de Producción (prefijo ndprod_ para no pisar las de Horas)
const COL_PLANOS      = 'ndprod_planos'
const COL_REVISIONES  = 'ndprod_revisiones'
const COL_IMPRESIONES = 'ndprod_impresiones'
const COL_AVANCE      = 'ndprod_avance'
const COL_PERSONAS    = 'ndprod_personas'
const COL_CATALOGO    = 'ndprod_catalogo'   // subrubros agregados desde la app
const COL_MAESTRO     = 'ndprod_maestro'    // overrides de rubros y subrubros seed (editar/ocultar)
const COL_PLAN        = 'ndprod_plan'        // horas planificadas por area/disciplina
const COL_ACTIVIDAD   = 'ndprod_actividad'   // audit trail: quién cambió qué y cuándo
const COL_TAREAS      = 'ndprod_tareas'      // planificador look-ahead / to-do
const COL_RESTRICCIONES = 'ndprod_restricciones' // restricciones que frenan documentación (informe mensual)
const COL_SNAPSHOTS   = 'ndprod_snapshots'   // foto del avance por obra al exportar el informe

// ── Helpers de cálculo (fuente única para Avance, Avance BIM y el informe) ──
// Documentación por sistema = promedio del avance de los planos de cada rubro.
export function calcularDocPorSistema(planosP) {
  const out = {}
  RUBROS.forEach(r => {
    const del = planosP.filter(p => p.rubro === r.cod)
    if (del.length) out[r.id] = Math.round(del.reduce((a, p) => a + (p.avance || 0), 0) / del.length)
  })
  return out
}
// Firma "laxa" (la que usaba Alta en rango): toma los 4 primeros segmentos aunque el ID tenga más,
// y si los dos últimos son del mismo tipo los deja como vienen. Se mantiene tal cual para no
// cambiar qué IDs se saltean.
function firmaLaxa(parts) {
  const [o, r, a, b] = parts
  const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
  const sub = aNum && !bNum ? b : a
  const num = aNum && !bNum ? a : b
  return `${o}-${r}-${sub}-${parseInt(num, 10)}`
}
const promedio = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0

// Cómputos por rubro del índice CPO (desde V6.53). Los rubros viven en ndprod_avance
// con tipo:'computo' (misma colección que la grilla, sin regla nueva en Firestore).
// % = promedio simple de los rubros según la escalera; 'na' no cuenta. Sin rubros → null.
// Presupuesto (desde V6.54): mismo rubro, segundo estado `estadoPres` = status de la hoja PO.
export const pctEstadoComputo = (estado) => ESTADOS_COMPUTO.find(e => e.id === estado)?.pct ?? 0
export const pctEstadoPresupuesto = (estado) => ESTADOS_PRESUPUESTO.find(e => e.id === estado)?.pct ?? 0
export function calcularComputos(rubrosP) {
  const esp = (r) => String(r.rubro || '').slice(0, 2)
  const contados = rubrosP.filter(r => r.estado !== 'na')
  const contadosP = rubrosP.filter(r => r.estadoPres !== 'na')
  const porEsp = {}, porEspP = {}
  contados.forEach(r => { (porEsp[esp(r)] = porEsp[esp(r)] || []).push(pctEstadoComputo(r.estado)) })
  contadosP.forEach(r => { (porEspP[esp(r)] = porEspP[esp(r)] || []).push(pctEstadoPresupuesto(r.estadoPres || 'pend')) })
  const porEstado = {}, porEstadoPres = {}
  rubrosP.forEach(r => {
    const k = r.estado || 'sin'; porEstado[k] = (porEstado[k] || 0) + 1
    const kp = r.estadoPres || 'pend'; porEstadoPres[kp] = (porEstadoPres[kp] || 0) + 1
  })
  const esps = [...new Set([...Object.keys(porEsp), ...Object.keys(porEspP)])].sort()
  return {
    pct: contados.length ? promedio(contados.map(r => pctEstadoComputo(r.estado))) : null,
    total: rubrosP.length, contados: contados.length, porEstado,
    presPct: contadosP.length ? promedio(contadosP.map(r => pctEstadoPresupuesto(r.estadoPres || 'pend'))) : null,
    presContados: contadosP.length, porEstadoPres,
    porEspecialidad: esps.map(e => ({
      especialidad: e, nombre: ESPECIALIDADES_CPO[e] || e,
      pct: porEsp[e] ? promedio(porEsp[e]) : null, rubros: (porEsp[e] || []).length,
      presupuesto: porEspP[e] ? promedio(porEspP[e]) : null,
    })),
  }
}

// Normaliza una fecha guardada (string YYYY-MM-DD, timestamp ms, Date o Timestamp de
// Firestore) a 'YYYY-MM-DD'. Las date-only viejas se leen en UTC para no correrse un día.
export function fechaISO(v) {
  if (!v) return ''
  if (typeof v === 'string') return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ''
  const ms = typeof v === 'number' ? v : (v?.seconds != null ? v.seconds * 1000 : (v instanceof Date ? v.getTime() : NaN))
  if (isNaN(ms)) return ''
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`
}

export const useProdStore = create((set, get) => ({
  // ── Estado ───────────────────────────────────────────────────────────────
  planos:      [],
  revisiones:  [],
  impresiones: [],
  avance:      [],   // grilla sistema × nivel (solo modelado desde V6.53)
  computosRubro: [], // rubros del índice CPO con su estado (tipo:'computo' en ndprod_avance)
  personas:    [],
  catalogo:    [],   // subrubros extra agregados desde la app
  maestro:     [],   // overrides de rubros y subrubros seed (editar/ocultar)
  plan:        [],   // horas planificadas por area/disciplina
  actividad:   [],   // audit trail de cambios en Producción
  tareas:      [],   // planificador look-ahead / to-do
  restricciones: [], // restricciones que frenan documentación
  snapshots:   [],   // fotos de avance por obra (informe mensual)
  cargandoProd: false,
  prodListo: false,       // true cuando llegó el primer snapshot de planos, revisiones e impresiones
  _cargadas: {},          // colección → true al recibir su primer snapshot
  _prodIniciado: false,
  _unsubsProd: [],
  proyectoId: leerProy(),
  setProyectoId: (id) => { try { localStorage.setItem(PROY_KEY, id) } catch (e) { /* sin localStorage */ } set({ proyectoId: id }) },

  // ── Carga bajo demanda — se llama al entrar al módulo Producción ──────────
  initProd: () => {
    if (get()._prodIniciado) return  // ya está escuchando, no duplicar
    set({ cargandoProd: true, _prodIniciado: true })
    // Cada listener marca su colección como cargada (para no mostrar "sin datos" antes de
    // tiempo ni sembrar nada sobre una lista que todavía no llegó) y avisa si Firestore la rechaza.
    const oir = (col, aEstado) => listenCol(col, docs => {
      const c = { ...get()._cargadas, [col]: true }
      set({ ...aEstado(docs), _cargadas: c, cargandoProd: false, prodListo: !!(c[COL_PLANOS] && c[COL_REVISIONES] && c[COL_IMPRESIONES]) })
    }, e => { set({ cargandoProd: false }); useStore.getState().avisar(`No se pudo leer «${col}»: ${e?.message || e}`, 'error') })
    const unsubs = [
      oir(COL_PLANOS,      planos      => ({ planos })),
      oir(COL_REVISIONES,  revisiones  => ({ revisiones })),
      oir(COL_IMPRESIONES, impresiones => ({ impresiones })),
      oir(COL_AVANCE,      docs        => ({ avance: docs.filter(d => d.tipo !== 'computo'), computosRubro: docs.filter(d => d.tipo === 'computo') })),
      oir(COL_PERSONAS,    personas    => ({ personas })),
      oir(COL_CATALOGO,    catalogo    => ({ catalogo })),
      oir(COL_MAESTRO,     maestro     => ({ maestro })),
      oir(COL_PLAN,        plan        => ({ plan })),
      oir(COL_ACTIVIDAD,   actividad   => ({ actividad })),
      oir(COL_TAREAS,      tareas      => ({ tareas })),
      oir(COL_RESTRICCIONES, restricciones => ({ restricciones })),
      oir(COL_SNAPSHOTS,   snapshots   => ({ snapshots })),
    ]
    set({ _unsubsProd: unsubs })
  },

  stopProd: () => {
    get()._unsubsProd.forEach(u => u && u())
    set({ _unsubsProd: [], _prodIniciado: false, prodListo: false, _cargadas: {} })
  },

  // ── AUDIT TRAIL ──────────────────────────────────────────────────────────
  // Registra un evento de cambio. accion: 'crear'|'editar'|'borrar'|'avance'|'emitir'
  // entidad: 'plano'|'revision'|'impresion'|'avance'
  logActividad: (entidad, accion, { proyectoId, refId, texto } = {}) => {
    const u = useStore.getState().usuarioActual
    return addItem(COL_ACTIVIDAD, {
      entidad,
      accion,
      proyectoId: proyectoId || '',
      refId: refId || '',
      texto: texto || '',
      usuario: u?.nombre || u?.email || 'desconocido',
      usuarioId: u?.id || '',
      creadoEl: Date.now(),
    }).catch(e => { console.error('logActividad', e); return null })   // el registro de actividad nunca frena la acción
  },

  // Seed de personas de "Documenta": solo si la colección YA llegó y está vacía.
  // (Antes se decidía con un setTimeout de 1,5 s: con conexión lenta duplicaba la lista.)
  sembrarPersonasSiVacio: async (seed) => {
    if (!get()._cargadas[COL_PERSONAS] || get().personas.length > 0 || get()._personasSembradas) return 0
    set({ _personasSembradas: true })
    for (const p of seed) await addItem(COL_PERSONAS, p)
    return seed.length
  },

  // ── PLANOS ───────────────────────────────────────────────────────────────
  // Crea un plano nuevo + su primera revisión (rev "00")
  crearPlano: async (plano) => {
    const id = plano.id  // ej: "10-ARQ-PA-05" (sin rev)
    const docPlano = {
      ...plano,
      revActual: plano.revActual || '00',
      estado: 'VIGENTE',
      creadoEl: Date.now(),
    }
    await setItem(COL_PLANOS, id, docPlano)
    // Primera revisión
    await addItem(COL_REVISIONES, {
      planoId: id,
      rev: docPlano.revActual,
      observaciones: plano.observaciones || textoEmision(docPlano.revActual),
      notas: '',
      emision: plano.emision || null,
      documentaPor: plano.documentaPor || '',
      estado: 'VIGENTE',
      creadoEl: Date.now(),
    })
    get().logActividad('plano', 'crear', { proyectoId: docPlano.proyectoId, refId: id, texto: `Plano ${id} · ${docPlano.titulo || ''}`.trim() })
  },

  // Renombra un plano (cambia su ID) moviendo TODO su historial: el doc del plano,
  // sus revisiones y sus impresiones. Crea el doc nuevo y borra el viejo.
  // Devuelve { ok, error }. NO permite pisar un ID existente.
  renombrarPlano: async (idViejo, idNuevo, cambiosExtra = {}) => {
    if (idViejo === idNuevo) {
      // Sin cambio de ID: update normal
      if (Object.keys(cambiosExtra).length) await updateItem(COL_PLANOS, idViejo, cambiosExtra)
      return { ok: true }
    }
    // Releer el estado más fresco posible en el momento de ejecutar (no un snapshot viejo)
    const p = get().planos.find(x => x.id === idViejo)
    if (!p) return { ok: false, error: `No se encontró el plano ${idViejo} (puede haber sido movido o borrado por otra persona)` }
    if (get().planos.some(x => x.id === idNuevo)) return { ok: false, error: `Ya existe un plano con el ID ${idNuevo}` }

    // 1) Crear el doc nuevo con el estado actual del viejo + los cambios
    const { id: _omit, ...resto } = p
    await setItem(COL_PLANOS, idNuevo, { ...resto, ...cambiosExtra, id: idNuevo })
    // 2) Repuntar revisiones
    const revs = get().revisiones.filter(r => r.planoId === idViejo)
    for (const r of revs) await updateItem(COL_REVISIONES, r.id, { planoId: idNuevo })
    // 3) Repuntar impresiones
    const imps = get().impresiones.filter(i => i.planoId === idViejo)
    for (const i of imps) await updateItem(COL_IMPRESIONES, i.id, { planoId: idNuevo })
    // 4) Borrar el doc viejo (las refs ya apuntan al nuevo)
    await deleteItem(COL_PLANOS, idViejo)

    get().logActividad('plano', 'editar', { proyectoId: p.proyectoId, refId: idNuevo, texto: `Renombró ${idViejo} → ${idNuevo}` })
    return { ok: true }
  },

  // Inserta un plano en una posición ocupada, corriendo +1 todos los del mismo
  // subrubro desde esa posición en adelante. Trabaja de atrás para adelante.
  // numFmt: cómo se formatea el número (mantiene 2 dígitos: "06").
  correrYInsertar: async (planoNuevo) => {
    const { codObra, rubro, subrubroCod, numero } = planoNuevo
    const rubroCorto = rubro.replace(/^\d+-/, '')
    const prefijo = `${codObra}-${rubroCorto}-${subrubroCod}-`
    const n0 = parseInt(numero, 10)
    if (isNaN(n0)) return { ok: false, error: 'El número no es válido' }

    // Planos del mismo subrubro con número >= n0, ordenados DESC (último primero)
    const afectados = get().planos
      .filter(p => p.id.startsWith(prefijo))
      .map(p => ({ ...p, n: parseInt(p.numero, 10) }))
      .filter(p => !isNaN(p.n) && p.n >= n0)
      .sort((a, b) => b.n - a.n)

    const fmt = (n) => String(n).padStart(2, '0')
    // Correr de atrás para adelante: 08→09, 07→08, 06→07...
    for (const p of afectados) {
      const nuevoNum = fmt(p.n + 1)
      const idNuevo = `${prefijo}${nuevoNum}`
      const res = await get().renombrarPlano(p.id, idNuevo, { numero: nuevoNum })
      if (!res.ok) return res
    }
    // Crear el nuevo en la posición liberada
    await get().crearPlano(planoNuevo)
    return { ok: true, corridos: afectados.length }
  },

  // Alta LIMPIA en rango: genera planos obra-RUBRO-SUB-NN desde `desde` hasta `hasta`.
  // NO corre ni pisa nada: los IDs que ya existen (por firma) se saltean.
  // `base` es un objeto con los campos comunes (rubro, subrubroCod, subrubro,
  // codObra, escala, formato, status, documentaPor, proyectoId, tituloBase, numerarTitulo).
  // Devuelve { ok, creados:[ids], omitidos:[ids] }.
  crearPlanosEnRango: async (base) => {
    const { codObra, rubro, subrubroCod } = base
    if (!rubro || !subrubroCod) return { ok: false, error: 'Falta rubro o subrubro' }
    const d = parseInt(base.desde, 10), h = parseInt(base.hasta, 10)
    if (isNaN(d) || isNaN(h)) return { ok: false, error: 'Rango numérico inválido' }
    if (h < d) return { ok: false, error: 'El "hasta" no puede ser menor que el "desde"' }
    if (h - d > 199) return { ok: false, error: 'El rango es demasiado grande (máx. 200 planos)' }

    const rubroCorto = rubro.replace(/^\d+-/, '')
    const fmt = (n) => String(n).padStart(2, '0')
    // Firmas de lo ya existente para saltear duplicados sin importar formato viejo
    // IDs de 5 segmentos (copias -C1) usan los 4 primeros, como antes.
    const firma = (id) => { const parts = (id || '').split('-'); return parts.length < 4 ? id : firmaLaxa(parts) }
    const existentes = new Set(get().planos.map(p => firma(p.id)))

    const creados = [], omitidos = []
    for (let n = d; n <= h; n++) {
      const num = fmt(n)
      const id = `${codObra}-${rubroCorto}-${subrubroCod}-${num}`
      if (existentes.has(firma(id))) { omitidos.push(id); continue }
      let titulo = (base.tituloBase || '').trim()
      if (titulo && base.numerarTitulo) titulo = `${titulo} ${num}`
      await get().crearPlano({
        id,
        codObra,
        rubro,
        subrubro: base.subrubro || '',
        subrubroCod,
        numero: num,
        titulo,
        escala: base.escala || '1:50',
        archivoMadre: base.archivoMadre || '',
        status: base.status || 'En Elaboracion',
        avance: parseInt(base.avance) || 0,
        formato: base.formato || 'A2',
        digital: base.digital || 'ONEDRIVE',
        documentaPor: base.documentaPor || '',
        observaciones: 'EMISION INICIAL',
        proyectoId: base.proyectoId,
      })
      existentes.add(firma(id))
      creados.push(id)
    }
    return { ok: true, creados, omitidos }
  },

  // Duplica un plano existente EXACTAMENTE como está (mismo status, avance, rev
  // vigente, documenta, etc.), clonando su historial de revisiones e impresiones.
  // El ID de la copia agrega sufijo -C1, -C2… al final. Devuelve { ok, id, error }.
  duplicarPlano: async (idOriginal) => {
    const p = get().planos.find(x => x.id === idOriginal)
    if (!p) return { ok: false, error: `No se encontró el plano ${idOriginal}` }

    // Buscar el próximo sufijo -Cn libre
    let n = 1, idNuevo = `${idOriginal}-C${n}`
    const existe = (id) => get().planos.some(x => x.id === id)
    while (existe(idNuevo)) { n++; idNuevo = `${idOriginal}-C${n}` }

    // 1) Clonar el doc del plano tal cual, solo cambia el id
    const { id: _omit, creadoEl: _c, ...resto } = p
    await setItem(COL_PLANOS, idNuevo, {
      ...resto,
      id: idNuevo,
      numero: `${p.numero || ''}-C${n}`,   // refleja el sufijo en el campo suelto
      creadoEl: Date.now(),
    })
    // 2) Clonar TODAS las revisiones del original (nuevas, apuntando a la copia)
    const revs = get().revisiones.filter(r => r.planoId === idOriginal)
    for (const r of revs) {
      const { id: _r, ...restoRev } = r
      await addItem(COL_REVISIONES, { ...restoRev, planoId: idNuevo, creadoEl: Date.now() })
    }
    // 3) Clonar impresiones del original
    const imps = get().impresiones.filter(i => i.planoId === idOriginal)
    for (const i of imps) {
      const { id: _i, ...restoImp } = i
      await addItem(COL_IMPRESIONES, { ...restoImp, planoId: idNuevo, creadoEl: Date.now() })
    }
    get().logActividad('plano', 'crear', { proyectoId: p.proyectoId, refId: idNuevo, texto: `Duplicó ${idOriginal} → ${idNuevo}` })
    return { ok: true, id: idNuevo }
  },

  // ── NORMALIZACIÓN DE IDs MAL FORMADOS ───────────────────────────────────
  // Formato correcto: obra-rubro-SUBRUBRO-NUMERO  (10-ELE-IT-05)
  // Formato viejo:    obra-rubro-NUMERO-SUBRUBRO  (10-ELE-01-IT)
  // Detecta los invertidos y devuelve el plan de cambios SIN ejecutar nada.
  planNormalizarIds: (proyectoId) => {
    const cambios = [], colisiones = []
    const idsExistentes = new Set(get().planos.map(p => p.id))
    const pad = (n) => String(parseInt(n, 10)).padStart(2, '0')  // "3" -> "03"
    get().planos.filter(p => p.proyectoId === proyectoId).forEach(p => {
      const parts = (p.id||'').split('-')
      if (parts.length !== 4) return
      const [obra, rubro, a, b] = parts
      const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
      let subrubroCod, numero
      if (aNum && !bNum) {          // formato viejo: obra-rubro-NUMERO-SUBRUBRO
        subrubroCod = b; numero = pad(a)
      } else if (!aNum && bNum) {   // formato correcto: obra-rubro-SUBRUBRO-NUMERO
        subrubroCod = a; numero = pad(b)
      } else {
        return                       // caso raro (dos numéricos o dos alfabéticos): no tocar
      }
      const idNuevo = `${obra}-${rubro}-${subrubroCod}-${numero}`
      if (idNuevo === p.id) return   // ya está perfecto (bien formado y con padding)
      if (idsExistentes.has(idNuevo)) colisiones.push({ viejo: p.id, nuevo: idNuevo })
      else cambios.push({ viejo: p.id, nuevo: idNuevo, subrubroCod, numero, titulo: p.titulo })
    })
    return { cambios, colisiones }
  },

  // Ejecuta el plan: renombra cada plano mal formado arrastrando su historial.
  normalizarIdsPlanos: async (proyectoId) => {
    const { cambios } = get().planNormalizarIds(proyectoId)
    let ok = 0
    const errores = []
    for (const c of cambios) {
      const res = await get().renombrarPlano(c.viejo, c.nuevo, {
        subrubroCod: c.subrubroCod,
        numero: c.numero,
      })
      if (res.ok) ok++
      else errores.push(`${c.viejo}: ${res.error}`)
    }
    return { ok, errores }
  },

  // ── CAMPOS subrubroCod / numero desde el ID ─────────────────────────────
  // Arreglar IDs corrige el código, pero los planos importados viejos quedaron
  // con subrubroCod y numero cruzados ("05" / "CC"). Acá se sacan del ID.
  planCorregirCampos: (proyectoId) => {
    const out = []
    get().planos.filter(p => p.proyectoId === proyectoId).forEach(p => {
      const parts = (p.id || '').split('-')
      if (parts.length !== 4) return
      const [, , sub, num] = parts
      if (/^\d+$/.test(sub) || !/^\d+$/.test(num)) return   // ID mal formado: lo resuelve Arreglar IDs
      if ((p.subrubroCod || '') !== sub || (p.numero || '') !== num) out.push({ id: p.id, subrubroCod: sub, numero: num, antes: `${p.subrubroCod || '—'} / ${p.numero || '—'}` })
    })
    return out
  },
  corregirCamposPlanos: async (proyectoId) => {
    const lista = get().planCorregirCampos(proyectoId)
    for (const c of lista) await updateItem(COL_PLANOS, c.id, { subrubroCod: c.subrubroCod, numero: c.numero })
    if (lista.length) get().logActividad('plano', 'editar', { proyectoId, refId: '', texto: `Corrigió subrubro/número de ${lista.length} plano(s) desde el ID` })
    return lista.length
  },

  // ── LOTE DE CARGA (emisiones desde la carpeta de presentación) ──────────
  // lote = { tipo:'ND-LoteCarga', version:1, proyectoId, acciones:[
  //   { accion:'alta',   planoId, titulo, rubro, subrubroCod, numero, rev, fecha, documentaPor }
  //   { accion:'emitir', planoId, rev, fecha, documentaPor }
  //   { accion:'fecha',  planoId, rev, fecha } ] }
  // validarLote no escribe nada: devuelve cada acción con ok/error para el preview.
  validarLote: (lote) => {
    if (!lote || lote.tipo !== 'ND-LoteCarga' || !Array.isArray(lote.acciones)) return { ok: false, error: 'El archivo no es un lote de carga de Oficina Técnica.' }
    const planos = get().planos, revs = get().revisiones
    const altasLote = new Set(lote.acciones.filter(a => a.accion === 'alta').map(a => a.planoId))
    const emitidasLote = new Set()
    const res = lote.acciones.map(a => {
      const fechaOk = /^\d{4}-\d{2}-\d{2}$/.test(a.fecha || '')
      if (!fechaOk) return { ...a, ok: false, error: 'Fecha inválida' }
      const existe = planos.some(p => p.id === a.planoId)
      const revsPlano = revs.filter(r => r.planoId === a.planoId)
      if (a.accion === 'alta') {
        if (existe) return { ...a, ok: false, error: 'El plano ya existe' }
        emitidasLote.add(`${a.planoId}|${a.rev}`)
        return { ...a, ok: true }
      }
      if (!existe && !altasLote.has(a.planoId)) return { ...a, ok: false, error: 'El plano no existe en el tracker' }
      if (a.accion === 'emitir') {
        if (revsPlano.some(r => (r.rev || '00') === a.rev) || emitidasLote.has(`${a.planoId}|${a.rev}`)) return { ...a, ok: false, error: `La Rev ${a.rev} ya existe` }
        emitidasLote.add(`${a.planoId}|${a.rev}`)
        return { ...a, ok: true }
      }
      if (a.accion === 'fecha') {
        const r = revsPlano.find(x => (x.rev || '00') === a.rev)
        if (!r) return { ...a, ok: false, error: `No existe la Rev ${a.rev}` }
        return { ...a, ok: true, revId: r.id }
      }
      return { ...a, ok: false, error: 'Acción desconocida' }
    })
    return { ok: true, acciones: res }
  },
  // Aplica las acciones válidas. Por plano, en orden de revisión: la última queda
  // VIGENTE y las anteriores SUPERADA (se escribe directo para no depender del snapshot).
  aplicarLote: async (lote, onProgreso) => {
    const v = get().validarLote(lote)
    if (!v.ok) return { ok: false, error: v.error }
    const validas = v.acciones.filter(a => a.ok)
    const notas = 'Carga masiva desde carpeta de presentación'
    let hechas = 0
    const errores = []
    // 1) Fechas en revisiones existentes
    for (const a of validas.filter(x => x.accion === 'fecha')) {
      try { await updateItem(COL_REVISIONES, a.revId, { emision: a.fecha }); hechas++ } catch (e) { errores.push(`${a.planoId} Rev ${a.rev}: ${e.message}`) }
      onProgreso && onProgreso(hechas)
    }
    // 2) Altas y emisiones, agrupadas por plano
    const porPlano = {}
    const aplicados = {}   // planoId → última rev que quedó escrita (solo los que no fallaron)
    validas.filter(x => x.accion !== 'fecha').forEach(a => { (porPlano[a.planoId] = porPlano[a.planoId] || []).push(a) })
    for (const [planoId, acc] of Object.entries(porPlano)) {
      try {
        acc.sort((a, b) => (a.accion === 'alta' ? -1 : 0) - (b.accion === 'alta' ? -1 : 0) || a.rev.localeCompare(b.rev))
        const alta = acc.find(a => a.accion === 'alta')
        if (alta) {
          await setItem(COL_PLANOS, planoId, {
            id: planoId, codObra: planoId.split('-')[0], rubro: alta.rubro || '', subrubro: alta.subrubro || '',
            subrubroCod: alta.subrubroCod || '', numero: alta.numero || '', titulo: alta.titulo || '',
            escala: '', archivoMadre: '', status: 'Terminado a Revisar', avance: 100, formato: '', digital: 'ONEDRIVE',
            documentaPor: alta.documentaPor || '', proyectoId: lote.proyectoId, revActual: alta.rev, estado: 'VIGENTE', creadoEl: Date.now(),
          })
        }
        const nuevas = acc  // alta + emitir, ya ordenadas por rev
        if (!alta) {
          // las vigentes previas pasan a SUPERADA
          for (const r of get().revisiones.filter(r => r.planoId === planoId && r.estado === 'VIGENTE')) await updateItem(COL_REVISIONES, r.id, { estado: 'SUPERADA' })
        }
        const overrides = {}
        for (let i = 0; i < nuevas.length; i++) {
          const a = nuevas[i]
          const ultima = i === nuevas.length - 1
          const ref = await addItem(COL_REVISIONES, {
            planoId, rev: a.rev, observaciones: textoEmision(a.rev), notas, emision: a.fecha,
            documentaPor: a.documentaPor || '', estado: ultima ? 'VIGENTE' : 'SUPERADA', creadoEl: Date.now() + i,
          })
          if (ref?.id) overrides[ref.id] = { planoId, rev: a.rev, estado: ultima ? 'VIGENTE' : 'SUPERADA', documentaPor: a.documentaPor || '', creadoEl: Date.now() + i }
          hechas++
          onProgreso && onProgreso(hechas)
        }
        // recalcular rev/documenta del plano (las nuevas quizá no llegaron al snapshot)
        const ult = nuevas[nuevas.length - 1]
        await updateItem(COL_PLANOS, planoId, { revActual: ult.rev, documentaPor: ult.documentaPor || '' })
        aplicados[planoId] = ult.rev
      } catch (e) {
        errores.push(`${planoId}: ${e.message}`)
      }
    }
    // 3) Impresiones: al salir una rev nueva, las copias VIGENTES de revs anteriores
    //    pasan a SUPERADO A RETIRAR (hay que sacarlas de obra).
    let impSuperadas = 0
    // Solo planos cuya emisión se escribió: si la carga de un plano falló, sus copias no se tocan.
    for (const [planoId, rev] of Object.entries(aplicados)) {
      for (const imp of get().impresiones.filter(i => i.planoId === planoId && i.estado === 'IMPRESO VIGENTE' && (i.rev || '00') < rev)) {
        try { await updateItem(COL_IMPRESIONES, imp.id, { estado: 'SUPERADO A RETIRAR' }); impSuperadas++ } catch (e) { errores.push(`Impresión ${imp.registro || imp.id}: ${e.message}`) }
      }
    }
    get().logActividad('plano', 'emitir', { proyectoId: lote.proyectoId, refId: 'lote', texto: `Cargó lote: ${hechas} acción(es) (altas, revisiones y fechas)${impSuperadas ? ` · ${impSuperadas} impresión(es) pasaron a SUPERADO A RETIRAR` : ''}` })
    return { ok: errores.length === 0, hechas, errores, impSuperadas, omitidas: v.acciones.filter(a => !a.ok) }
  },

  // ── REVISIÓN COMPLETA DEL REGISTRO DE PLANOS (exportar → revisar afuera → cargar) ──
  // Archivo ND-Planos v1 = { tipo:'ND-Planos', version:1, proyectoId, codObra, exportado,
  //   planos:[{ id, idAnterior?, titulo, rubro, subrubroCod, numero, status, avance, fechaFin,
  //             documentaPor, revActual, impresiones, revisiones:[{ rev, emision, documentaPor, observaciones, notas, estado }] }],
  //   bajas?:[ids] }
  // Al cargar: cada plano del archivo es la verdad de ese plano (sus revisiones son la lista completa).
  // Un campo que no viene no se toca; un plano que no viene no se toca (salvo que esté en "bajas").
  exportarPlanos: (proyectoId) => {
    const st = get()
    const proyecto = useStore.getState().proyectos.find(p => p.id === proyectoId)
    const codObra = String(proyecto?.codigo || proyectoId.replace(/^p/, '')).padStart(2, '0')
    const revNum = r => parseInt(r.rev, 10) || 0
    const planos = st.planos
      .filter(p => p.proyectoId === proyectoId)
      .sort((a, b) => (a.id || '').localeCompare(b.id || '', 'es', { numeric: true }))
      .map(p => ({
        id: p.id, titulo: p.titulo || '', rubro: p.rubro || '', subrubroCod: p.subrubroCod || '', numero: p.numero || '',
        status: p.status || '', avance: p.avance ?? 0, fechaFin: aFechaISO(p.fechaFin), documentaPor: p.documentaPor || '',
        revActual: p.revActual || '00',
        impresiones: st.impresiones.filter(i => i.planoId === p.id).length,
        revisiones: st.revisiones.filter(r => r.planoId === p.id)
          .sort((a, b) => revNum(a) - revNum(b) || (a.creadoEl || 0) - (b.creadoEl || 0))
          .map(r => ({ rev: r.rev || '00', emision: aFechaISO(r.emision), documentaPor: r.documentaPor || '',
                       observaciones: r.observaciones || '', notas: r.notas || '', estado: r.estado || '' })),
      }))
    return {
      tipo: 'ND-Planos', version: 1, proyectoId, codObra, obra: proyecto?.nombre || '',
      exportado: new Date().toISOString(), planos, bajas: [],
    }
  },

  // No escribe nada: arma el plan de cambios para el preview.
  planSincronizarPlanos: (data) => {
    if (!data || data.tipo !== 'ND-Planos' || !Array.isArray(data.planos)) return { ok: false, error: 'El archivo no es una lista de planos de Oficina Técnica (ND-Planos).' }
    const st = get()
    const proyectoId = data.proyectoId
    const planosP = st.planos.filter(p => p.proyectoId === proyectoId)
    const porId = new Map(planosP.map(p => [p.id, p]))
    const CAMPOS = ['titulo', 'rubro', 'subrubroCod', 'numero', 'status', 'avance', 'fechaFin']
    const CAMPOS_REV = ['emision', 'documentaPor', 'observaciones', 'notas']
    const fechaOk = f => !f || /^\d{4}-\d{2}-\d{2}$/.test(f)
    const errores = [], planes = []
    const vistos = new Set()
    // Subrubros que usan los planos del archivo y no están en el Maestro: se dan de alta al aplicar.
    // La descripción sale de `data.subrubros` ([{ rubro, cod, desc }]) si viene; si no, el código.
    const descArchivo = {}
    ;(Array.isArray(data.subrubros) ? data.subrubros : []).forEach(s => {
      if (s?.rubro && s?.cod) descArchivo[`${s.rubro}|${String(s.cod).toUpperCase()}`] = String(s.desc || '').trim()
    })
    const subsFaltan = new Map()
    const rubrosOk = new Set(st.rubrosCompletos().map(r => r.cod))
    const revisarSub = (id, rubro, cod) => {
      if (!rubro || !cod) return true
      if (!rubrosOk.has(rubro)) return true   // rubro oculto o fuera del Maestro: no se dan de alta subrubros ahí
      const k = `${rubro}|${cod}`
      if (!subsFaltan.has(k) && !st.subrubrosDe(rubro).some(s => s.cod === cod))
        subsFaltan.set(k, { rubro, cod, desc: descArchivo[k] || cod })
      return true
    }
    for (const x of data.planos) {
      const id = String(x?.id || '').trim()
      if (!id) { errores.push('Un plano sin "id"'); continue }
      if (vistos.has(id)) { errores.push(`${id}: está dos veces en el archivo`); continue }
      vistos.add(id)
      if (x.fechaFin && !fechaOk(x.fechaFin)) { errores.push(`${id}: fechaFin inválida (${x.fechaFin})`); continue }
      // Renombre: idAnterior existe y el id nuevo todavía no
      let renombre = null
      let actual = porId.get(id)
      if (!actual && x.idAnterior && x.idAnterior !== id) {
        const viejo = porId.get(x.idAnterior)
        if (!viejo) { errores.push(`${id}: idAnterior ${x.idAnterior} no existe`); continue }
        renombre = { de: x.idAnterior, a: id }
        actual = viejo
      } else if (actual && x.idAnterior && x.idAnterior !== id && porId.has(x.idAnterior)) {
        errores.push(`${id}: ya existe, no se puede renombrar ${x.idAnterior} a ese código`); continue
      }
      // Revisiones del archivo
      let revsArchivo = null, errRev = ''
      if (Array.isArray(x.revisiones)) {
        const set = new Set()
        revsArchivo = []
        for (const r of x.revisiones) {
          const rev = String(r?.rev ?? '').padStart(2, '0')
          if (!/^\d{2}$/.test(rev)) { errRev = `rev inválida (${r?.rev})`; break }
          if (set.has(rev)) { errRev = `la Rev ${rev} está dos veces`; break }
          if (!fechaOk(r.emision)) { errRev = `fecha inválida en Rev ${rev} (${r.emision})`; break }
          set.add(rev); revsArchivo.push({ ...r, rev })
        }
        if (errRev) { errores.push(`${id}: ${errRev}`); continue }
        if (!revsArchivo.length) { errores.push(`${id}: sin revisiones (para sacar el plano ponelo en "bajas")`); continue }
        revsArchivo.sort((a, b) => a.rev.localeCompare(b.rev))
      }
      if (!revisarSub(id, x.rubro ?? actual?.rubro, String(x.subrubroCod ?? actual?.subrubroCod ?? '').toUpperCase())) continue
      if (!actual) {
        if (!revsArchivo) { errores.push(`${id}: plano nuevo sin revisiones`); continue }
        planes.push({ planoId: id, alta: true, datos: x, revsNuevas: revsArchivo, revsCambio: [], revsBorrar: [], campos: {}, renombre: null })
        continue
      }
      // Campos del plano que cambian (solo los que vienen en el archivo)
      const campos = {}
      CAMPOS.forEach(k => {
        if (!(k in x)) return
        const nuevo = k === 'avance' ? Number(x[k]) || 0 : (x[k] ?? '')
        const viejo = k === 'avance' ? Number(actual[k]) || 0 : k === 'fechaFin' ? aFechaISO(actual[k]) : (actual[k] ?? '')
        if (String(nuevo) !== String(viejo)) campos[k] = { antes: viejo, despues: nuevo }
      })
      // Revisiones: comparar por número de rev
      const revsTracker = st.revisiones.filter(r => r.planoId === actual.id)
        .sort((a, b) => (a.creadoEl || 0) - (b.creadoEl || 0))
      const revsNuevas = [], revsCambio = [], revsBorrar = []
      if (revsArchivo) {
        const usadas = new Set()
        for (const ra of revsArchivo) {
          const rt = revsTracker.find(r => (r.rev || '00') === ra.rev && !usadas.has(r.id))
          if (!rt) { revsNuevas.push(ra); continue }
          usadas.add(rt.id)
          const cambios = {}
          CAMPOS_REV.forEach(k => {
            if (!(k in ra)) return
            const viejo = k === 'emision' ? aFechaISO(rt[k]) : (rt[k] ?? '')
            const nuevo = k === 'emision' ? (ra[k] || '') : (ra[k] ?? '')
            if (String(nuevo) !== String(viejo)) cambios[k] = { antes: viejo, despues: nuevo }
          })
          if (Object.keys(cambios).length) revsCambio.push({ revId: rt.id, rev: ra.rev, cambios })
        }
        revsTracker.filter(r => !usadas.has(r.id)).forEach(r => revsBorrar.push({ revId: r.id, rev: r.rev || '00', emision: r.emision || '' }))
      }
      if (renombre || Object.keys(campos).length || revsNuevas.length || revsCambio.length || revsBorrar.length) {
        planes.push({ planoId: id, idActual: actual.id, alta: false, datos: x, campos, revsNuevas, revsCambio, revsBorrar, renombre, revsArchivo })
      }
    }
    const bajas = (Array.isArray(data.bajas) ? data.bajas : []).map(String).filter(b => {
      if (!porId.has(b)) { errores.push(`Baja ${b}: no existe en esta obra`); return false }
      if (vistos.has(b)) { errores.push(`Baja ${b}: también está en la lista de planos`); return false }
      return true
    })
    const resumen = {
      altas: planes.filter(p => p.alta).length,
      renombres: planes.filter(p => p.renombre).length,
      datos: planes.filter(p => Object.keys(p.campos).length).length,
      revNuevas: planes.reduce((a, p) => a + (p.alta ? 0 : p.revsNuevas.length), 0),
      revCambios: planes.reduce((a, p) => a + p.revsCambio.length, 0),
      revBorrar: planes.reduce((a, p) => a + p.revsBorrar.length, 0),
      bajas: bajas.length,
      subrubros: subsFaltan.size,
      sinCambio: data.planos.length - planes.length - errores.filter(e => !e.startsWith('Baja')).length,
    }
    return { ok: true, proyectoId, planes, bajas, errores, resumen, subrubrosNuevos: [...subsFaltan.values()] }
  },

  // Aplica un plan de planSincronizarPlanos. opts.borrar: también borra revisiones y planos de baja.
  aplicarSincronizarPlanos: async (plan, opts = {}, onProgreso) => {
    const borrar = !!opts.borrar
    const notas = 'Revisión completa del registro'
    let hechas = 0
    const paso = () => { hechas++; onProgreso && onProgreso(hechas) }
    const errores = []
    const vigentesNuevas = {}   // planoId → rev vigente final (para las impresiones)
    // 0) Subrubros que faltan en el Maestro (antes que los planos, así quedan agrupados bien)
    const descSub = {}
    for (const s of plan.subrubrosNuevos || []) {
      try {
        if (!get().subrubrosDe(s.rubro).some(x => x.cod === s.cod)) await get().agregarSubrubro(s.rubro, s.desc || s.cod, s.cod)
        descSub[`${s.rubro}|${s.cod}`] = s.desc || s.cod
        paso()
      } catch (e) { errores.push(`Subrubro ${s.rubro} ${s.cod}: ${e?.message || e}`) }
    }
    // La pantalla Planos agrupa por la descripción del subrubro guardada en el plano (`subrubro`)
    const descDe = (rubro, cod) => descSub[`${rubro}|${cod}`] || get().subrubrosDe(rubro).find(s => s.cod === cod)?.desc || ''
    for (const pl of plan.planes) {
      const planoId = pl.planoId
      try {
        if (pl.alta) {
          const x = pl.datos
          const parts = planoId.split('-')
          const ult = pl.revsNuevas[pl.revsNuevas.length - 1]
          const subCod = x.subrubroCod || parts[2] || ''
          await setItem(COL_PLANOS, planoId, {
            id: planoId, codObra: parts[0], rubro: x.rubro || '', subrubro: descDe(x.rubro || '', subCod), subrubroCod: subCod,
            numero: x.numero || parts[3] || '', titulo: x.titulo || '', escala: '', archivoMadre: '',
            status: x.status || 'Terminado a Revisar', avance: x.avance ?? 100, fechaFin: x.fechaFin || '', formato: '', digital: 'ONEDRIVE',
            documentaPor: ult.documentaPor || x.documentaPor || '', proyectoId: plan.proyectoId, revActual: ult.rev, estado: 'VIGENTE', creadoEl: Date.now(),
          })
          paso()
          for (let i = 0; i < pl.revsNuevas.length; i++) {
            const r = pl.revsNuevas[i], esUlt = i === pl.revsNuevas.length - 1
            await addItem(COL_REVISIONES, {
              planoId, rev: r.rev, observaciones: r.observaciones || textoEmision(r.rev), notas: r.notas || notas,
              emision: r.emision || null, documentaPor: r.documentaPor || x.documentaPor || '', estado: esUlt ? 'VIGENTE' : 'SUPERADA', creadoEl: Date.now() + i,
            })
            paso()
          }
          vigentesNuevas[planoId] = ult.rev
          continue
        }
        // 1) Renombre (arrastra revisiones e impresiones)
        if (pl.renombre) {
          const r = await get().renombrarPlano(pl.renombre.de, pl.renombre.a)
          if (!r.ok) { errores.push(`${pl.renombre.de} → ${pl.renombre.a}: ${r.error}`); continue }
          paso()
        }
        // 2) Campos del plano
        const cambios = {}
        Object.entries(pl.campos).forEach(([k, v]) => { cambios[k] = v.despues })
        // Si cambió de rubro/subrubro (o no tenía descripción), la descripción pasa a la del Maestro
        const actualP = get().planos.find(p => p.id === planoId)
        if (pl.campos.rubro || pl.campos.subrubroCod || !actualP?.subrubro) {
          const d = descDe(cambios.rubro ?? actualP?.rubro ?? '', cambios.subrubroCod ?? actualP?.subrubroCod ?? '')
          if (d && d !== actualP?.subrubro) cambios.subrubro = d
        }
        if (Object.keys(cambios).length) { await updateItem(COL_PLANOS, planoId, cambios); paso() }
        // 3) Revisiones que cambian
        for (const rc of pl.revsCambio) {
          const c = {}
          Object.entries(rc.cambios).forEach(([k, v]) => { c[k] = k === 'emision' ? (v.despues || null) : v.despues })
          await updateItem(COL_REVISIONES, rc.revId, c); paso()
        }
        // 4) Revisiones que faltan
        const revDocs = {}   // rev → id (existentes que quedan + nuevas)
        get().revisiones.filter(r => r.planoId === (pl.renombre ? pl.renombre.de : planoId) || r.planoId === planoId)
          .forEach(r => { if (!pl.revsBorrar.some(b => b.revId === r.id)) revDocs[r.rev || '00'] = r.id })
        for (let i = 0; i < pl.revsNuevas.length; i++) {
          const r = pl.revsNuevas[i]
          const ref = await addItem(COL_REVISIONES, {
            planoId, rev: r.rev, observaciones: r.observaciones || textoEmision(r.rev), notas: r.notas || notas,
            emision: r.emision || null, documentaPor: r.documentaPor || pl.datos.documentaPor || '', estado: 'SUPERADA', creadoEl: Date.now() + i,
          })
          if (ref?.id) revDocs[r.rev] = ref.id
          paso()
        }
        // 5) Revisiones que sobran (solo si se pidió borrar)
        if (borrar) for (const b of pl.revsBorrar) { await deleteItem(COL_REVISIONES, b.revId); paso() }
        // 6) Estados: la rev más alta del archivo queda VIGENTE y el resto SUPERADA
        if (pl.revsArchivo) {
          const max = pl.revsArchivo[pl.revsArchivo.length - 1]
          for (const [rev, revId] of Object.entries(revDocs)) {
            const debe = rev === max.rev ? 'VIGENTE' : 'SUPERADA'
            const r = get().revisiones.find(x => x.id === revId)
            if (!r || r.estado !== debe) await updateItem(COL_REVISIONES, revId, { estado: debe })
          }
          // revisiones sobrantes que no se borraron: nunca quedan vigentes
          if (!borrar) for (const b of pl.revsBorrar) {
            const r = get().revisiones.find(x => x.id === b.revId)
            if (r?.estado === 'VIGENTE') await updateItem(COL_REVISIONES, b.revId, { estado: 'SUPERADA' })
          }
          const doc = max.documentaPor ?? get().revisiones.find(x => x.id === revDocs[max.rev])?.documentaPor ?? ''
          await updateItem(COL_PLANOS, planoId, { revActual: max.rev, documentaPor: doc || '' })
          vigentesNuevas[planoId] = max.rev
        }
      } catch (e) {
        errores.push(`${planoId}: ${e?.message || e}`)
      }
    }
    // 7) Bajas
    if (borrar) for (const id of plan.bajas) {
      try { await get().borrarPlano(id); paso() } catch (e) { errores.push(`Baja ${id}: ${e?.message || e}`) }
    }
    // 8) Copias impresas vigentes de revs anteriores a la nueva vigente → SUPERADO A RETIRAR
    let impSuperadas = 0
    for (const [planoId, rev] of Object.entries(vigentesNuevas)) {
      for (const imp of get().impresiones.filter(i => i.planoId === planoId && i.estado === 'IMPRESO VIGENTE' && (i.rev || '00') < rev)) {
        try { await updateItem(COL_IMPRESIONES, imp.id, { estado: 'SUPERADO A RETIRAR' }); impSuperadas++ } catch (e) { errores.push(`Impresión ${imp.registro || imp.id}: ${e.message}`) }
      }
    }
    const r = plan.resumen
    get().logActividad('plano', 'editar', { proyectoId: plan.proyectoId, refId: 'revision-completa',
      texto: `Revisión completa de planos: ${r.altas} altas, ${r.renombres} renombres, ${r.datos} con datos corregidos, ${r.revNuevas} revisiones nuevas, ${r.revCambios} corregidas${borrar ? `, ${r.revBorrar} revisiones y ${r.bajas} planos borrados` : ''}${impSuperadas ? ` · ${impSuperadas} impresión(es) a retirar` : ''}` })
    return { ok: errores.length === 0, hechas, errores, impSuperadas }
  },

  actualizarPlano: (id, cambios) => {
    const p = get().planos.find(x => x.id === id)
    // Detectar si es un cambio de avance para etiquetarlo distinto
    const esAvance = Object.keys(cambios).length === 1 && 'avance' in cambios
    if (esAvance) {
      get().logActividad('plano', 'avance', { proyectoId: p?.proyectoId, refId: id, texto: `Avance ${id} → ${cambios.avance}%` })
    } else {
      get().logActividad('plano', 'editar', { proyectoId: p?.proyectoId, refId: id, texto: `Editó plano ${id}` })
    }
    // "Documenta" es un dato derivado de la revisión vigente. Si se cambia desde el plano
    // (Editar o Editar en masa) hay que escribirlo también en esa revisión; si no, la próxima
    // sincronización (emitir, editar una rev, Mantenimiento › Sincronizar) lo pisaba con el viejo.
    if ('documentaPor' in cambios && (cambios.documentaPor || '') !== (p?.documentaPor || '')) {
      const vig = get().revisiones
        .filter(r => r.planoId === id)
        .sort((a, b) => (b.creadoEl || 0) - (a.creadoEl || 0))
      const rv = vig.find(r => r.estado === 'VIGENTE') || vig[0]
      if (rv && (rv.documentaPor || '') !== (cambios.documentaPor || '')) {
        updateItem(COL_REVISIONES, rv.id, { documentaPor: cambios.documentaPor || '' })
          .catch(e => useStore.getState().avisar(`No se pudo actualizar "Documenta" en la revisión vigente de ${id}: ${e?.message || e}`, 'error'))
      }
    }
    return updateItem(COL_PLANOS, id, cambios)
  },

  borrarPlano: async (id) => {
    const p = get().planos.find(x => x.id === id)
    // Borra el plano y todas sus revisiones e impresiones asociadas
    await deleteItem(COL_PLANOS, id)
    const revs = get().revisiones.filter(r => r.planoId === id)
    for (const r of revs) await deleteItem(COL_REVISIONES, r.id)
    const imps = get().impresiones.filter(i => i.planoId === id)
    for (const i of imps) await deleteItem(COL_IMPRESIONES, i.id)
    get().logActividad('plano', 'borrar', { proyectoId: p?.proyectoId, refId: id, texto: `Borró plano ${id} · ${p?.titulo || ''}`.trim() })
  },

  // Cambiar el % de avance de un plano. Al llegar a 100 setea fechaFin (hoy) si no tenía;
  // si baja de 100, la limpia.
  setAvancePlano: (id, avance) => {
    const p = get().planos.find(x => x.id === id)
    const cambios = { avance }
    if (avance >= 100 && !p?.fechaFin) {
      cambios.fechaFin = fechaLocal()
    } else if (avance < 100 && p?.fechaFin) {
      cambios.fechaFin = ''
    }
    get().logActividad('plano', 'avance', { proyectoId: p?.proyectoId, refId: id, texto: `Avance ${id} → ${avance}%` })
    return updateItem(COL_PLANOS, id, cambios)
  },

  // Editar manualmente la fecha de terminación (cuando se carga días después)
  setFechaFinPlano: (id, fechaFin) => {
    const p = get().planos.find(x => x.id === id)
    get().logActividad('plano', 'editar', { proyectoId: p?.proyectoId, refId: id, texto: `Fecha de terminación de ${id} → ${fechaFin || '—'}` })
    return updateItem(COL_PLANOS, id, { fechaFin })
  },

  // ── REVISIONES ───────────────────────────────────────────────────────────
  // Emite una nueva revisión: marca la anterior como SUPERADA y crea la nueva VIGENTE
  emitirRevision: async (planoId, nuevaRev, observaciones, emision, documentaPor, notas) => {
    try {
      // Marcar revisiones vigentes anteriores como superadas
      const revsVigentes = get().revisiones.filter(r => r.planoId === planoId && r.estado === 'VIGENTE')
      for (const r of revsVigentes) {
        await updateItem(COL_REVISIONES, r.id, { estado: 'SUPERADA' })
      }
      // Crear nueva revisión vigente
      const nuevaRevDoc = await addItem(COL_REVISIONES, {
        planoId,
        rev: nuevaRev,
        observaciones: observaciones || '',
        notas: notas || '',
        emision: emision || null,
        documentaPor: documentaPor || '',
        estado: 'VIGENTE',
        creadoEl: Date.now(),
      })
      // Sincronizar el plano desde sus revisiones. Como la nueva quizá no llegó
      // al snapshot aún, la incluimos como override para el cálculo inmediato.
      const overrides = {}
      if (nuevaRevDoc?.id) overrides[nuevaRevDoc.id] = { estado: 'VIGENTE', rev: nuevaRev, documentaPor: documentaPor || '', creadoEl: Date.now() }
      await get().sincronizarPlanoDesdeRevisiones(planoId, { overrides })
      const p = get().planos.find(x => x.id === planoId)
      get().logActividad('revision', 'emitir', { proyectoId: p?.proyectoId, refId: planoId, texto: `Emitió Rev ${nuevaRev} · ${p?.titulo || planoId}` })
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e?.message || 'No se pudo guardar la revisión' }
    }
  },

  // Emite revisión a varios planos a la vez. Cada uno sube a SU propia próxima
  // rev (revActual+1). `comun` lleva los campos compartidos (emision, doc, notas).
  // Devuelve { ok, hechos:[{id,de,a}], errores:[{id,error}] }.
  emitirRevisionMultiple: async (planosIds, comun = {}) => {
    const hechos = [], errores = []
    for (const id of planosIds) {
      const p = get().planos.find(x => x.id === id)
      if (!p) { errores.push({ id, error: 'no encontrado' }); continue }
      const de = p.revActual || '00'
      const prox = String((parseInt(de, 10) || 0) + 1).padStart(2, '0')
      const res = await get().emitirRevision(
        id, prox, textoEmision(prox),
        comun.emision || null, comun.documentaPor || '', comun.notas || ''
      )
      if (res && !res.ok) errores.push({ id, error: res.error })
      else hechos.push({ id, de, a: prox })
    }
    return { ok: errores.length === 0, hechos, errores }
  },

  editarRevision: async (revId, cambios) => {
    const r = get().revisiones.find(x => x.id === revId)
    const p = r && get().planos.find(x => x.id === r.planoId)
    get().logActividad('revision', 'editar', { proyectoId: p?.proyectoId, refId: r?.planoId, texto: `Editó Rev ${r?.rev ?? ''} · ${p?.titulo || r?.planoId || ''}`.trim() })
    await updateItem(COL_REVISIONES, revId, cambios)
    // Recalcular los campos derivados del plano desde la revisión vigente
    if (r) await get().sincronizarPlanoDesdeRevisiones(r.planoId)
  },

  // Recalcula los campos "derivados" del plano (rev vigente, quién documenta)
  // desde su revisión VIGENTE actual. Es la única fuente de verdad: se llama
  // después de emitir, editar o borrar revisiones, así el plano nunca queda con
  // datos fantasma de una revisión que ya no existe.
  //   opts.excluir: id de revisión a ignorar (recién borrada, aún en estado local)
  //   opts.overrides: { [revId]: {campos} } para revisiones recién modificadas
  //                   cuyo cambio quizá no llegó al snapshot todavía
  sincronizarPlanoDesdeRevisiones: async (planoId, opts = {}) => {
    const { excluir = null, overrides = {} } = opts
    let revs = get().revisiones
      .filter(r => r.planoId === planoId && r.id !== excluir)
      .map(r => overrides[r.id] ? { ...r, ...overrides[r.id] } : r)
      .sort((a, b) => (b.creadoEl || 0) - (a.creadoEl || 0))
    const vigente = revs.find(r => r.estado === 'VIGENTE') || revs[0] || null
    const cambios = vigente
      ? { revActual: vigente.rev || '00', documentaPor: vigente.documentaPor || '' }
      : { revActual: '00', documentaPor: '' }  // sin revisiones: valores iniciales
    await updateItem(COL_PLANOS, planoId, cambios)
  },

  // Recorre TODOS los planos de un proyecto y los resincroniza con su revisión
  // vigente. Solo toca los que están desincronizados (rev o documenta distinto),
  // y devuelve el detalle de lo corregido para mostrárselo al usuario.
  resincronizarTodos: async (proyectoId) => {
    const planosP = get().planos.filter(p => p.proyectoId === proyectoId)
    const corregidos = []
    for (const p of planosP) {
      const revs = get().revisiones
        .filter(r => r.planoId === p.id)
        .sort((a, b) => (b.creadoEl || 0) - (a.creadoEl || 0))
      const vigente = revs.find(r => r.estado === 'VIGENTE') || revs[0] || null
      const nuevoRev = vigente ? (vigente.rev || '00') : '00'
      const nuevoDoc = vigente ? (vigente.documentaPor || '') : (p.documentaPor || '')
      // Solo corregir si hay diferencia real. El documenta solo se pisa si el
      // plano TIENE revisiones (si no hay ninguna, se respeta el del plano).
      const cambios = {}
      if ((p.revActual || '00') !== nuevoRev) cambios.revActual = nuevoRev
      if (vigente && (p.documentaPor || '') !== nuevoDoc) cambios.documentaPor = nuevoDoc
      if (Object.keys(cambios).length) {
        await updateItem(COL_PLANOS, p.id, cambios)
        corregidos.push({ id: p.id, ...cambios, antesRev: p.revActual, antesDoc: p.documentaPor })
      }
    }
    if (corregidos.length) {
      get().logActividad('plano', 'editar', { proyectoId, refId: '', texto: `Resincronizó ${corregidos.length} plano(s) con su revisión vigente` })
    }
    return corregidos
  },

  borrarRevision: async (revId) => {
    const rev = get().revisiones.find(r => r.id === revId)
    await deleteItem(COL_REVISIONES, revId)
    const p = rev && get().planos.find(x => x.id === rev.planoId)
    get().logActividad('revision', 'borrar', { proyectoId: p?.proyectoId, refId: rev?.planoId, texto: `Borró Rev ${rev?.rev ?? ''} · ${p?.titulo || rev?.planoId || ''}`.trim() })
    if (!rev) return
    const overrides = {}
    // Si borré la revisión vigente, ascender la más nueva restante a vigente
    if (rev.estado === 'VIGENTE') {
      const restantes = get().revisiones
        .filter(r => r.planoId === rev.planoId && r.id !== revId)
        .sort((a, b) => (b.creadoEl || 0) - (a.creadoEl || 0))
      if (restantes.length) {
        await updateItem(COL_REVISIONES, restantes[0].id, { estado: 'VIGENTE' })
        overrides[restantes[0].id] = { estado: 'VIGENTE' }  // reflejarlo ya, sin esperar el snapshot
      }
    }
    // Recalcular SIEMPRE los campos derivados del plano, excluyendo la recién
    // borrada (todavía presente en el estado local) → evita el "fantasma"
    await get().sincronizarPlanoDesdeRevisiones(rev.planoId, { excluir: revId, overrides })
  },

  // Reconstruye revisiones anteriores faltantes: para cada plano cuya rev vigente
  // sea > 00 pero que solo tenga una revisión registrada, genera las anteriores
  // (00 hasta n-1) y las marca como SUPERADA A RETIRAR (vienen de cuando se
  // pisaban en el Excel y no quedaba registro).
  reconstruirRevisiones: async (proyectoId) => {
    const planosP = get().planos.filter(p => p.proyectoId === proyectoId)
    let creadas = 0
    for (const p of planosP) {
      const revsPlano = get().revisiones.filter(r => r.planoId === p.id)
      const revActualNum = parseInt(p.revActual) || 0
      if (revActualNum === 0) continue          // está en 00, no falta nada
      if (revsPlano.length > 1) continue         // ya tiene historial, no tocar
      // Generar las revisiones 00 .. (revActual-1) como superadas a retirar
      for (let n = 0; n < revActualNum; n++) {
        const revStr = String(n).padStart(2, '0')
        // Evitar duplicar si por algún motivo ya existe esa rev
        if (revsPlano.some(r => r.rev === revStr)) continue
        await addItem(COL_REVISIONES, {
          planoId: p.id,
          rev: revStr,
          observaciones: textoEmision(revStr),
          notas: 'Reconstruida automáticamente (versión anterior del Excel)',
          emision: null,
          documentaPor: p.documentaPor || '',
          estado: 'SUPERADA A RETIRAR',
          creadoEl: (p.creadoEl || Date.now()) - (revActualNum - n) * 1000, // anteriores en el tiempo
        })
        creadas++
      }
    }
    return creadas
  },

  // Devuelve las revisiones de un plano ordenadas (más nueva primero)
  revisionesDePlano: (planoId) =>
    get().revisiones
      .filter(r => r.planoId === planoId)
      .sort((a, b) => (b.creadoEl || 0) - (a.creadoEl || 0)),

  // ── IMPRESIONES ──────────────────────────────────────────────────────────
  crearImpresion: async (imp) => {
    const r = await addItem(COL_IMPRESIONES, { ...imp, creadoEl: Date.now() })
    get().logActividad('impresion', 'crear', { proyectoId: imp.proyectoId, refId: imp.planoId || '', texto: `Impresión ${imp.registro || ''} · ${imp.titulo || imp.planoId || ''}`.trim() })
    return r
  },

  // Crea varias impresiones a la vez (mismos datos comunes, un registro por plano)
  crearImpresionesMultiples: async (planosIds, comun, registroInicial) => {
    // registroInicial: número entero del que arranca la numeración correlativa
    let n = registroInicial
    let creadas = 0
    // Prefijo del registro = código de la obra (antes fijo en "10-": en otra obra numeraba mal)
    const cod = useStore.getState().proyectos.find(p => p.id === comun.proyectoId)?.codigo || '10'
    for (const pid of planosIds) {
      const plano = get().planos.find(p => p.id === pid)
      if (!plano) continue
      await addItem(COL_IMPRESIONES, {
        proyectoId: comun.proyectoId,
        planoId: pid,
        titulo: plano.titulo || '',
        rubro: plano.rubro || '',
        subrubro: plano.subrubro || '',
        escala: plano.escala || '',
        rev: plano.revActual || '00',
        formato: plano.formato || '',
        imprime: comun.imprime || '',
        recibio: comun.recibio || '',
        fecha: comun.fecha || null,
        estado: comun.estado,
        registro: `${cod}-${String(n).padStart(4,'0')}`,
        observaciones: comun.observaciones || '',
        creadoEl: Date.now() + creadas,
      })
      n++; creadas++
    }
    get().logActividad('impresion', 'crear', { proyectoId: comun.proyectoId, refId: '', texto: `Registró ${creadas} impresiones en lote` })
    return creadas
  },
  actualizarImpresion: (id, cambios) => {
    const i = get().impresiones.find(x => x.id === id)
    get().logActividad('impresion', 'editar', { proyectoId: i?.proyectoId, refId: i?.planoId || id, texto: `Editó impresión ${i?.registro || id}` })
    return updateItem(COL_IMPRESIONES, id, cambios)
  },
  borrarImpresion: (id) => {
    const i = get().impresiones.find(x => x.id === id)
    get().logActividad('impresion', 'borrar', { proyectoId: i?.proyectoId, refId: i?.planoId || id, texto: `Borró impresión ${i?.registro || id}` })
    return deleteItem(COL_IMPRESIONES, id)
  },

  // Import masivo de impresiones
  importarImpresiones: async (lista, proyectoId) => {
    let n = 0
    for (let i = 0; i < lista.length; i++) {
      const imp = lista[i]
      const id = `${proyectoId}_imp_${imp.registro || i}`
      await setItem(COL_IMPRESIONES, id, { ...imp, id, proyectoId, creadoEl: Date.now() + i })
      n++
    }
    if (n) get().logActividad('impresion', 'crear', { proyectoId, refId: 'import', texto: `Importó ${n} impresiones` })
    return n
  },

  // ── AVANCE BIM (grilla sistema x nivel) ──────────────────────────────────
  setAvanceFila: (id, data, silent = false) => {
    if (silent) return setItem(COL_AVANCE, id, data)
    const prev = get().avance.find(a => a.id === id)
    const sist = data.sistema || prev?.sistema || ''
    const niv = data.nivel || prev?.nivel || ''
    if (!prev) {
      get().logActividad('avance', 'crear', { proyectoId: data.proyectoId, refId: id, texto: `Nueva fila ${sist} · ${niv}` })
    } else {
      const difs = []
      if (data.modelado !== prev.modelado) difs.push(`Mod ${prev.modelado ?? 0}→${data.modelado ?? 0}%`)
      if (data.computos !== prev.computos) difs.push(`Cóm ${prev.computos ?? 0}→${data.computos ?? 0}%`)
      get().logActividad('avance', 'editar', { proyectoId: data.proyectoId, refId: id, texto: `${sist} · ${niv}${difs.length ? ' · ' + difs.join(', ') : ''}` })
    }
    return setItem(COL_AVANCE, id, data)
  },
  borrarAvanceFila: (id) => {
    const a = get().avance.find(x => x.id === id)
    get().logActividad('avance', 'borrar', { proyectoId: a?.proyectoId, refId: id, texto: `Borró fila ${a?.sistema || ''} · ${a?.nivel || ''}`.trim() })
    return deleteItem(COL_AVANCE, id)
  },

  // ── CÓMPUTOS POR RUBRO (índice CPO) ──────────────────────────────────────
  // id = `${proyectoId}_CPO_${rubro}`. { tipo:'computo', proyectoId, rubro, descripcion, origen,
  //   estado, nota, actualizadoPor, actualizadoEl }
  crearComputoRubro: async ({ proyectoId, rubro, descripcion = '', origen = '', estado = 'sin' }, silent = false) => {
    const cod = String(rubro || '').trim()
    if (!/^\d{4}$/.test(cod)) throw new Error('El rubro tiene que ser un código de 4 dígitos (ej. 5001).')
    const id = `${proyectoId}_CPO_${cod}`
    if (get().computosRubro.some(r => r.id === id)) return null
    const u = useStore.getState().usuarioActual
    await setItem(COL_AVANCE, id, {
      id, tipo: 'computo', proyectoId, rubro: cod, descripcion: descripcion.trim(), origen: origen.trim(),
      estado, estadoPres: 'pend', nota: '', actualizadoPor: u?.iniciales || u?.nombre || '', actualizadoEl: Date.now(),
    })
    if (!silent) get().logActividad('avance', 'crear', { proyectoId, refId: id, texto: `Cómputos: nuevo rubro ${cod} ${descripcion}`.trim() })
    return id
  },
  actualizarComputoRubro: (id, cambios) => {
    const r = get().computosRubro.find(x => x.id === id)
    if (!r) return null
    const u = useStore.getState().usuarioActual
    if (cambios.estado && cambios.estado !== r.estado) {
      const lab = (e) => ESTADOS_COMPUTO.find(x => x.id === e)?.label || e
      get().logActividad('avance', 'editar', { proyectoId: r.proyectoId, refId: id, texto: `Cómputos ${r.rubro}: ${lab(r.estado)} → ${lab(cambios.estado)}` })
    }
    if (cambios.estadoPres && cambios.estadoPres !== (r.estadoPres || 'pend')) {
      const labP = (e) => ESTADOS_PRESUPUESTO.find(x => x.id === e)?.label || e
      get().logActividad('avance', 'editar', { proyectoId: r.proyectoId, refId: id, texto: `Presupuesto ${r.rubro}: ${labP(r.estadoPres || 'pend')} → ${labP(cambios.estadoPres)}` })
    }
    return updateItem(COL_AVANCE, id, { ...cambios, actualizadoPor: u?.iniciales || u?.nombre || '', actualizadoEl: Date.now() })
  },
  // Cambio en masa (barra flotante): cambios = { estado?, estadoPres? }. Un solo registro en Actividad.
  actualizarComputosMasivo: async (ids, cambios) => {
    const u = useStore.getState().usuarioActual
    const lista = get().computosRubro.filter(r => ids.includes(r.id))
    const c = {}
    if (cambios.estado) c.estado = cambios.estado
    if (cambios.estadoPres) c.estadoPres = cambios.estadoPres
    if (!lista.length || !Object.keys(c).length) return 0
    for (const r of lista) await updateItem(COL_AVANCE, r.id, { ...c, actualizadoPor: u?.iniciales || u?.nombre || '', actualizadoEl: Date.now() })
    const partes = []
    if (c.estado) partes.push(`cómputo → ${ESTADOS_COMPUTO.find(x => x.id === c.estado)?.label}`)
    if (c.estadoPres) partes.push(`presupuesto → ${ESTADOS_PRESUPUESTO.find(x => x.id === c.estadoPres)?.label}`)
    get().logActividad('avance', 'editar', { proyectoId: lista[0].proyectoId, refId: 'masivo-cpo', texto: `${lista.length} rubros: ${partes.join(', ')} (${lista.map(r => r.rubro).join(', ')})`.slice(0, 480) })
    return lista.length
  },
  borrarComputoRubro: (id) => {
    const r = get().computosRubro.find(x => x.id === id)
    get().logActividad('avance', 'borrar', { proyectoId: r?.proyectoId, refId: id, texto: `Cómputos: quitó rubro ${r?.rubro || id}` })
    return deleteItem(COL_AVANCE, id)
  },
  // Carga los rubros de cómputo de ejemplo en una obra; saltea los que ya están. Devuelve cuántos creó.
  sembrarComputosEjemplo: async (proyectoId) => {
    let n = 0
    for (const r of SEED_COMPUTOS_EJEMPLO) {
      const id = await get().crearComputoRubro({ proyectoId, ...r }, true)
      if (id) n++
    }
    if (n) get().logActividad('avance', 'crear', { proyectoId, refId: 'seed-cpo', texto: `Cargó ${n} rubros de cómputo de ejemplo` })
    return n
  },
  computosProyecto: (proyectoId) => calcularComputos(get().computosRubro.filter(r => r.proyectoId === proyectoId)),

  // ── PERSONAS (iniciales para documenta/imprime) ──────────────────────────
  crearPersona: (p) => addItem(COL_PERSONAS, p),
  borrarPersona: (id) => deleteItem(COL_PERSONAS, id),

  // Reasigna las siglas "sueltas" de documentaPor (ej. 'AP') a la persona actual
  // que coincida ignorando puntos/espacios/mayúsculas (ej. 'A.P'). Toca planos y revisiones.
  normalizarSiglas: async () => {
    const norm = (s) => (s || '').replace(/[.\s]/g, '').toUpperCase()
    const personas = get().personas
    const mapa = {}  // sigla normalizada -> iniciales canónicas
    personas.forEach(p => { mapa[norm(p.iniciales)] = p.iniciales })
    const valida = new Set(personas.map(p => p.iniciales))

    let n = 0
    // Planos
    for (const p of get().planos) {
      const dp = p.documentaPor
      if (dp && !valida.has(dp) && mapa[norm(dp)]) {
        await updateItem(COL_PLANOS, p.id, { documentaPor: mapa[norm(dp)] })
        n++
      }
    }
    // Revisiones
    for (const r of get().revisiones) {
      const dp = r.documentaPor
      if (dp && !valida.has(dp) && mapa[norm(dp)]) {
        await updateItem(COL_REVISIONES, r.id, { documentaPor: mapa[norm(dp)] })
        n++
      }
    }
    return n
  },

  // ── CATÁLOGO / MAESTRO de rubros y subrubros ─────────────────────────────
  // Filosofía: los seed hardcodeados (catalogoProd.js) NO se tocan nunca. En
  // Firestore guardamos solo cambios: altas (ndprod_catalogo para subrubros
  // nuevos, ndprod_maestro tipo 'rubro' para rubros nuevos) y overrides/ocultos
  // (ndprod_maestro). Todo es reversible y el seed queda como respaldo.

  // Lista completa de rubros: seed + altas, con overrides aplicados y ocultos fuera.
  rubrosCompletos: () => {
    const overrides = get().maestro.filter(m => m.tipo === 'rubro')
    const ovByCod = {}
    overrides.forEach(o => { ovByCod[o.cod] = o })
    // Seed con override aplicado
    const base = RUBROS.map(r => {
      const ov = ovByCod[r.cod]
      return { cod: r.cod, nombre: ov?.nombre ?? r.nombre, id: r.id, seed: true, oculto: !!ov?.oculto, docId: ov?.id }
    })
    // Rubros nuevos (override sin correspondiente seed)
    const codsSeed = new Set(RUBROS.map(r => r.cod))
    const nuevos = overrides
      .filter(o => !codsSeed.has(o.cod))
      .map(o => ({ cod: o.cod, nombre: o.nombre, id: (o.cod.split('-')[1] || o.cod), seed: false, oculto: !!o.oculto, docId: o.id }))
    return [...base, ...nuevos].filter(r => !r.oculto).sort((a,b) => a.cod.localeCompare(b.cod))
  },

  // Subrubros de un rubro: seed (con override aplicado) + agregados por app, sin ocultos.
  subrubrosDe: (rubroCod) => {
    const seed = SUBRUBROS[rubroCod] || []
    const ovs = get().maestro.filter(m => m.tipo === 'sub_override' && m.rubro === rubroCod)
    const ovByOrig = {}
    ovs.forEach(o => { ovByOrig[o.codOriginal] = o })
    // Seed con override
    const desdeSeed = seed.map(s => {
      const ov = ovByOrig[s.cod]
      return {
        desc: ov?.desc ?? s.desc,
        cod:  ov?.cod  ?? s.cod,
        seed: true, oculto: !!ov?.oculto, codOriginal: s.cod, docId: ov?.id,
      }
    })
    // Agregados por app (ndprod_catalogo)
    const extra = get().catalogo
      .filter(c => c.rubro === rubroCod)
      .map(c => ({ desc: c.desc, cod: c.cod, seed: false, oculto: false, docId: c.id, esExtra: true }))
    const todos = [...desdeSeed, ...extra].filter(s => !s.oculto)
    // Evitar duplicados por código (el último gana)
    const map = {}
    todos.forEach(s => { map[s.cod] = s })
    return Object.values(map)
  },

  // ── Rubros ────────────────────────────────────────────────────────────────
  crearRubro: async (cod, nombre) => {
    const c = cod.toUpperCase().trim()
    if (!c || !nombre.trim()) return { ok: false, error: 'Completá código y nombre' }
    if (get().rubrosCompletos().some(r => r.cod === c)) return { ok: false, error: `Ya existe el rubro ${c}` }
    await addItem(COL_MAESTRO, { tipo: 'rubro', cod: c, nombre: nombre.trim(), oculto: false })
    return { ok: true }
  },
  // Editar nombre de un rubro (seed o nuevo). Guarda/actualiza override.
  editarRubro: async (rubroCod, nombre) => {
    const existente = get().maestro.find(m => m.tipo === 'rubro' && m.cod === rubroCod)
    if (existente) await updateItem(COL_MAESTRO, existente.id, { nombre: nombre.trim() })
    else await addItem(COL_MAESTRO, { tipo: 'rubro', cod: rubroCod, nombre: nombre.trim(), oculto: false })
    return { ok: true }
  },
  // Ocultar rubro (seed → marca oculto; nuevo → borra el doc directamente)
  ocultarRubro: async (rubroCod) => {
    const esSeed = RUBROS.some(r => r.cod === rubroCod)
    const existente = get().maestro.find(m => m.tipo === 'rubro' && m.cod === rubroCod)
    if (esSeed) {
      if (existente) await updateItem(COL_MAESTRO, existente.id, { oculto: true })
      else await addItem(COL_MAESTRO, { tipo: 'rubro', cod: rubroCod, nombre: '', oculto: true })
    } else if (existente) {
      await deleteItem(COL_MAESTRO, existente.id)
    }
    return { ok: true }
  },

  // Rubros y subrubros base que están ocultos (para poder recuperarlos desde el Maestro).
  ocultosMaestro: () => {
    const m = get().maestro
    const rubros = m.filter(x => x.tipo === 'rubro' && x.oculto).map(x => {
      const seed = RUBROS.find(r => r.cod === x.cod)
      return { docId: x.id, cod: x.cod, nombre: x.nombre || seed?.nombre || x.cod }
    })
    const subs = m.filter(x => x.tipo === 'sub_override' && x.oculto).map(x => {
      const seed = (SUBRUBROS[x.rubro] || []).find(s => s.cod === x.codOriginal)
      return { docId: x.id, rubro: x.rubro, cod: x.cod || x.codOriginal, desc: x.desc || seed?.desc || '' }
    })
    return { rubros, subs }
  },
  // Vuelve a mostrar un rubro o subrubro oculto: solo cambia `oculto` en su override (no toca planos).
  restaurarOculto: async (docId) => {
    const d = get().maestro.find(x => x.id === docId)
    const cambios = { oculto: false }
    // Un rubro base oculto se guardó con nombre vacío: al restaurarlo vuelve el nombre original
    if (d?.tipo === 'rubro' && !d.nombre) cambios.nombre = RUBROS.find(r => r.cod === d.cod)?.nombre || d.cod
    await updateItem(COL_MAESTRO, docId, cambios)
    return { ok: true }
  },

  // ── Subrubros ───────────────────────────────────────────────────────────────
  agregarSubrubro: (rubroCod, desc, cod) =>
    addItem(COL_CATALOGO, { rubro: rubroCod, desc, cod: cod.toUpperCase() }),

  // Editar descripción y/o código de un subrubro (seed o extra).
  // Si cambia el código Y hay planos usándolo, los renombra en cascada.
  // `sub` es el objeto que devuelve subrubrosDe (trae seed/docId/codOriginal/esExtra).
  // Devuelve { ok, renombrados, error }.
  editarSubrubro: async (rubroCod, sub, nuevoDesc, nuevoCod) => {
    const codNuevo = (nuevoCod || '').toUpperCase().trim()
    const desc = (nuevoDesc || '').trim()
    if (!codNuevo || !desc) return { ok: false, error: 'Completá descripción y código' }
    const cambiaCod = codNuevo !== sub.cod

    // Choque contra otro subrubro del mismo rubro
    if (cambiaCod && get().subrubrosDe(rubroCod).some(s => s.cod === codNuevo && s.cod !== sub.cod))
      return { ok: false, error: `Ya existe el código ${codNuevo} en este rubro` }

    // 1) Renombrar planos en cascada si cambia el código y hay planos usándolo
    let renombrados = 0
    if (cambiaCod) {
      const rubroCorto = rubroCod.replace(/^\d+-/, '')
      // Planos cuyo subrubro (según su ID) coincide con el código viejo
      const afectados = get().planos.filter(p => {
        const parts = (p.id||'').split('-')
        if (parts.length < 4) return false
        const [o, r, a, b] = parts
        if (r !== rubroCorto) return false
        const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
        const subCod = aNum && !bNum ? b : a
        return subCod === sub.cod
      })
      for (const p of afectados) {
        const idNuevo = p.id.split('-').map((seg, i) => (i >= 2 && seg === sub.cod ? codNuevo : seg)).join('-')
        if (idNuevo !== p.id) {
          const res = await get().renombrarPlano(p.id, idNuevo, {})
          if (res.ok) renombrados++
        }
      }
    }

    // 2) Guardar el cambio del subrubro
    if (sub.esExtra) {
      // Subrubro agregado por app: update directo en ndprod_catalogo
      await updateItem(COL_CATALOGO, sub.docId, { desc, cod: codNuevo })
    } else {
      // Subrubro seed: guardar/actualizar override en ndprod_maestro
      const ov = get().maestro.find(m => m.tipo === 'sub_override' && m.rubro === rubroCod && m.codOriginal === sub.codOriginal)
      if (ov) await updateItem(COL_MAESTRO, ov.id, { desc, cod: codNuevo })
      else await addItem(COL_MAESTRO, { tipo: 'sub_override', rubro: rubroCod, codOriginal: sub.codOriginal, desc, cod: codNuevo, oculto: false })
    }
    return { ok: true, renombrados }
  },

  // Ocultar/borrar un subrubro. Extra → borra doc; seed → marca oculto.
  ocultarSubrubro: async (rubroCod, sub) => {
    if (sub.esExtra) {
      await deleteItem(COL_CATALOGO, sub.docId)
    } else {
      const ov = get().maestro.find(m => m.tipo === 'sub_override' && m.rubro === rubroCod && m.codOriginal === sub.codOriginal)
      if (ov) await updateItem(COL_MAESTRO, ov.id, { oculto: true })
      else await addItem(COL_MAESTRO, { tipo: 'sub_override', rubro: rubroCod, codOriginal: sub.codOriginal, desc: sub.desc, cod: sub.cod, oculto: true })
    }
    return { ok: true }
  },

  // Cuántos planos usan un código de subrubro dentro de un rubro (para el aviso).
  planosConSubrubro: (rubroCod, subCod) => {
    const rubroCorto = rubroCod.replace(/^\d+-/, '')
    return get().planos.filter(p => {
      const parts = (p.id||'').split('-')
      if (parts.length < 4) return false
      const [o, r, a, b] = parts
      if (r !== rubroCorto) return false
      const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
      const subC = aNum && !bNum ? b : a
      return subC === subCod
    }).length
  },
  borrarSubrubro: (id) => deleteItem(COL_CATALOGO, id),

  // ── IMPORT MASIVO de planos (desde Excel) ────────────────────────────────
  // Recibe un array de planos ya parseados y los crea en lote
  importarPlanos: async (lista) => {
    let creados = 0, errores = 0
    for (const p of lista) {
      try {
        await setItem(COL_PLANOS, p.id, {
          ...p,
          revActual: p.revActual || '00',
          estado: p.estado || 'VIGENTE',
          creadoEl: Date.now(),
        })
        await addItem(COL_REVISIONES, {
          planoId: p.id,
          rev: p.revActual || '00',
          observaciones: p.observaciones || 'EMISION INICIAL',
          emision: p.emision || null,
          documentaPor: p.documentaPor || '',
          estado: 'VIGENTE',
          creadoEl: Date.now(),
        })
        creados++
      } catch (e) {
        console.error('Error importando', p.id, e)
        errores++
      }
    }
    if (creados) get().logActividad('plano', 'crear', { proyectoId: lista[0]?.proyectoId, refId: 'import', texto: `Importó ${creados} planos desde Excel` })
    return { creados, errores }
  },

  // ── PLAN DE HORAS (planificadas por area/disciplina) ─────────────────────
  setPlanFila: (id, data) => setItem(COL_PLAN, id, data),
  borrarPlanFila: (id) => deleteItem(COL_PLAN, id),
  importarPlan: async (seed, proyectoId) => {
    let n = 0
    for (const [area, discs] of Object.entries(seed)) {
      for (const [disc, horas] of Object.entries(discs)) {
        const id = `${proyectoId}_${area}_${disc}`
        await setItem(COL_PLAN, id, { id, proyectoId, area, disciplina: disc, horas })
        n++
      }
    }
    return n
  },

  // ── TAREAS / PLANIFICADOR LOOK-AHEAD ─────────────────────────────────────
  // Una tarea: { id, proyectoId, titulo, categoria, fecha (YYYY-MM-DD), estado,
  //   responsable, notas, vinculoTipo (''|'plano'|'avance'), vinculoId, creadoEl }
  crearTarea: async (tarea) => {
    const u = useStore.getState().usuarioActual
    const r = await addItem(COL_TAREAS, {
      ...tarea, estado: tarea.estado || 'pendiente', creadoEl: Date.now(),
      creadoPor: tarea.creadoPor || u?.nombre || u?.email || '',
      creadoPorId: u?.id || '',
    })
    get().logActividad('tarea', 'crear', { proyectoId: tarea.proyectoId, refId: r?.id || '', texto: `Tarea «${tarea.titulo}»${tarea.categoria ? ` · ${tarea.categoria}` : ''}` })
    return r
  },
  actualizarTarea: (id, cambios) => {
    const t = get().tareas.find(x => x.id === id)
    // La fecha de completado se resuelve acá (no en la UI), así queda igual
    // venga del botón rápido o del modal de editar. El informe mensual la usa.
    const pasaAHecha = 'estado' in cambios && cambios.estado === 'hecha' && t?.estado !== 'hecha'
    const saleDeHecha = 'estado' in cambios && cambios.estado !== 'hecha' && t?.estado === 'hecha'
    if (pasaAHecha) cambios = { ...cambios, completadoEl: cambios.completadoEl || Date.now() }
    if (saleDeHecha) cambios = { ...cambios, completadoEl: null }
    if (pasaAHecha) {
      get().logActividad('tarea', 'completar', { proyectoId: t?.proyectoId, refId: id, texto: `Tarea «${t?.titulo || id}» → hecha` })
    } else if ('estado' in cambios && cambios.estado !== t?.estado) {
      get().logActividad('tarea', 'editar', { proyectoId: t?.proyectoId, refId: id, texto: `Tarea «${t?.titulo || id}» → ${cambios.estado}` })
    } else {
      get().logActividad('tarea', 'editar', { proyectoId: t?.proyectoId, refId: id, texto: `Editó tarea «${t?.titulo || id}»` })
    }
    return updateItem(COL_TAREAS, id, cambios)
  },
  borrarTarea: (id) => {
    const t = get().tareas.find(x => x.id === id)
    get().logActividad('tarea', 'borrar', { proyectoId: t?.proyectoId, refId: id, texto: `Borró tarea «${t?.titulo || id}»` })
    return deleteItem(COL_TAREAS, id)
  },
  // ── AVANCE POR OBRA (mismo cálculo que Avance y Avance BIM) ─────────────
  avanceProyecto: (proyectoId) => {
    const filas = get().avance.filter(a => a.proyectoId === proyectoId)
    const planosP = get().planos.filter(p => p.proyectoId === proyectoId)
    const docPorSistema = calcularDocPorSistema(planosP)
    const comp = get().computosProyecto(proyectoId)
    const sistemas = [...new Set([...filas.map(f => f.sistema), ...Object.keys(docPorSistema)])].filter(Boolean).sort()
    const por_sistema = sistemas.map(sis => {
      const fs = filas.filter(f => f.sistema === sis)
      return {
        sistema: sis,
        modelado: fs.length ? promedio(fs.map(f => f.modelado || 0)) : null,
        documentacion: docPorSistema[sis] ?? null,
      }
    })
    return {
      modelado: promedio(filas.map(f => f.modelado || 0)),
      documentacion: promedio(Object.values(docPorSistema)),
      computos: comp.pct,   // null = la obra no tiene rubros de cómputo cargados
      computos_por_especialidad: comp.porEspecialidad,
      computos_rubros: comp.contados,
      presupuesto: comp.presPct,   // null = sin rubros
      por_sistema,
      tieneDatos: filas.length > 0 || planosP.length > 0 || comp.total > 0,
    }
  },

  // ── SNAPSHOTS de avance (uno por obra y fecha; reexportar la misma fecha lo pisa) ──
  guardarSnapshot: async (proyectoId, fecha, origen = 'export') => {
    const a = get().avanceProyecto(proyectoId)
    const id = `${proyectoId}_${fecha}`
    await setItem(COL_SNAPSHOTS, id, {
      id, proyectoId, fecha, origen,
      modelado: a.modelado, documentacion: a.documentacion, computos: a.computos,
      computosMetodo: 'rubros', computos_por_especialidad: a.computos_por_especialidad, presupuesto: a.presupuesto,
      por_sistema: a.por_sistema, tomadoEl: Date.now(),
    })
    return id
  },
  // Última foto de una obra con fecha estrictamente anterior a `antesDe`
  snapshotAnterior: (proyectoId, antesDe) =>
    get().snapshots
      .filter(s => s.proyectoId === proyectoId && s.fecha < antesDe)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0] || null,
  // ── RESTRICCIONES ────────────────────────────────────────────────────────
  // { codigo:'R-01', proyectoId, descripcion, responsable, fechaNecesaria, estado:'abierta'|'cerrada',
  //   fechaCierre, frena:[planoIds], creadoEl }
  crearRestriccion: async (r) => {
    const delProy = get().restricciones.filter(x => x.proyectoId === r.proyectoId)
    const maxN = delProy.reduce((m, x) => Math.max(m, parseInt((x.codigo || '').replace(/\D/g, ''), 10) || 0), 0)
    const codigo = `R-${String(maxN + 1).padStart(2, '0')}`
    const ref = await addItem(COL_RESTRICCIONES, {
      codigo, proyectoId: r.proyectoId, descripcion: (r.descripcion || '').trim(),
      responsable: (r.responsable || '').trim(), fechaNecesaria: r.fechaNecesaria || '',
      estado: 'abierta', fechaCierre: '', frena: r.frena || [], creadoEl: Date.now(),
    })
    get().logActividad('restriccion', 'crear', { proyectoId: r.proyectoId, refId: ref?.id || '', texto: `Restricción ${codigo} · ${r.descripcion || ''}`.trim() })
    return ref
  },
  actualizarRestriccion: (id, cambios) => {
    const r = get().restricciones.find(x => x.id === id)
    let c = { ...cambios }
    if (c.estado === 'cerrada' && r?.estado !== 'cerrada' && !c.fechaCierre) c.fechaCierre = fechaLocal()
    if (c.estado === 'abierta') c.fechaCierre = ''
    const texto = c.estado && c.estado !== r?.estado
      ? `Restricción ${r?.codigo || id} → ${c.estado}`
      : `Editó restricción ${r?.codigo || id}`
    get().logActividad('restriccion', 'editar', { proyectoId: r?.proyectoId, refId: id, texto })
    return updateItem(COL_RESTRICCIONES, id, c)
  },
  borrarRestriccion: (id) => {
    const r = get().restricciones.find(x => x.id === id)
    get().logActividad('restriccion', 'borrar', { proyectoId: r?.proyectoId, refId: id, texto: `Borró restricción ${r?.codigo || id}` })
    return deleteItem(COL_RESTRICCIONES, id)
  },

  // ── INFORME MENSUAL: arma el export (no guarda nada) ─────────────────────
  // desde/hasta: 'YYYY-MM-DD' inclusive. Devuelve el objeto listo para JSON.
  armarExportInforme: ({ desde, hasta }) => {
    const S = useStore.getState()
    const { registros = [], proyectos = [], disciplinas = [], usuarios = [], tiempoLibre, usuarioActual } = S
    const st = get()
    const hoyStr = fechaLocal()
    const enRango = (f) => !!f && f >= desde && f <= hasta
    const r1 = (n) => +(+n || 0).toFixed(1)
    const avisos = []

    const proy = (id) => proyectos.find(p => p.id === id)
    const nombreProy = (id) => { const p = proy(id); return p ? `${p.codigo || ''} ${p.nombre || ''}`.trim() : id }
    const codDisc = (id) => disciplinas.find(d => d.id === id)?.codigo || (id ? id : 'SIN-DISCIPLINA')
    const sumar = (lista, claveFn) => {
      const m = {}
      lista.forEach(r => { const k = claveFn(r); m[k] = (m[k] || 0) + (+r.horas || 0) })
      return m
    }

    // ── Horas
    const regsP = registros.filter(r => enRango(r.fecha))
    const porObra = sumar(regsP, r => r.proyectoId || '')
    const porDisc = sumar(regsP, r => codDisc(r.disciplinaId))
    const porObraDisc = sumar(regsP, r => `${r.proyectoId || ''}|${codDisc(r.disciplinaId)}`)
    const porUsuario = sumar(regsP, r => r.usuarioId || '')
    const regsAcum = registros.filter(r => r.fecha && r.fecha <= hasta)
    const desdeAcum = regsAcum.map(r => r.fecha).sort()[0] || desde
    const acumObra = sumar(regsAcum, r => r.proyectoId || '')
    const acumObraDisc = sumar(regsAcum, r => `${r.proyectoId || ''}|${codDisc(r.disciplinaId)}`)
    const sinDisc = regsP.filter(r => !r.disciplinaId).length
    if (sinDisc) avisos.push(`${sinDisc} registro(s) de horas sin disciplina en el período.`)

    const ordenarH = (arr) => arr.sort((a, b) => b.h - a.h)
    const horas = {
      periodo: {
        total_h: r1(regsP.reduce((a, r) => a + (+r.horas || 0), 0)),
        registros: regsP.length,
        por_obra: ordenarH(Object.entries(porObra).map(([pid, h]) => ({ proyectoId: pid, nombre: nombreProy(pid), h: r1(h) }))),
        por_disciplina: ordenarH(Object.entries(porDisc).map(([codigo, h]) => ({ codigo, h: r1(h) }))),
        por_obra_disciplina: ordenarH(Object.entries(porObraDisc).map(([k, h]) => { const [pid, codigo] = k.split('|'); return { proyectoId: pid, nombre: nombreProy(pid), codigo, h: r1(h) } })),
        por_persona: Object.entries(porUsuario).map(([uid, h]) => {
          const u = usuarios.find(x => x.id === uid)
          let disp = null
          try { if (u && tiempoLibre) disp = calcularOcupacion(registros, u, tiempoLibre, desde, hasta > hoyStr ? hoyStr : hasta)?.hhDisp ?? null } catch (e) { disp = null }
          return { usuarioId: uid, nombre: u?.nombre || uid, iniciales: u?.iniciales || '', h: r1(h), h_disponibles: disp }
        }).sort((a, b) => b.h - a.h),
      },
      acumulado: {
        desde: desdeAcum,
        total_h: r1(regsAcum.reduce((a, r) => a + (+r.horas || 0), 0)),
        por_obra: ordenarH(Object.entries(acumObra).map(([pid, h]) => ({ proyectoId: pid, nombre: nombreProy(pid), h: r1(h) }))),
        por_obra_disciplina: ordenarH(Object.entries(acumObraDisc).map(([k, h]) => { const [pid, codigo] = k.split('|'); return { proyectoId: pid, nombre: nombreProy(pid), codigo, h: r1(h) } })),
      },
    }

    // ── Documentos emitidos: TODA revisión (00, 01, 02…) con fecha de emisión en el período
    const planoDe = (id) => st.planos.find(p => p.id === id)
    const emitidos = [], sinFecha = []
    st.revisiones.forEach(r => {
      const f = fechaISO(r.emision)
      const p = planoDe(r.planoId)
      if (enRango(f)) {
        emitidos.push({
          proyectoId: p?.proyectoId || '', obra: nombreProy(p?.proyectoId),
          rubro: p?.rubro || '', subrubro: p?.subrubroCod || '', planoId: r.planoId,
          codigo: `${r.planoId}-${r.rev || '00'}`, nombre: p?.titulo || '',
          revision: r.rev || '00', tipo: (r.rev || '00') === '00' ? 'emision_inicial' : 'nueva_revision',
          fecha: f, autor: r.documentaPor || '', ...(p ? {} : { plano_borrado: true }),
        })
      } else if (!f && (r.rev || '00') !== '00' && enRango(fechaLocal(new Date(r.creadoEl || 0)))) {
        // Revisión nueva cargada en el período pero sin fecha de emisión: no se puede ubicar
        sinFecha.push({ codigo: `${r.planoId}-${r.rev}`, nombre: p?.titulo || '', cargada: fechaLocal(new Date(r.creadoEl)) })
      }
    })
    emitidos.sort((a, b) => a.codigo.localeCompare(b.codigo))
    if (sinFecha.length) avisos.push(`${sinFecha.length} revisión(es) cargada(s) en el período sin fecha de emisión: no entran en "emitidos". Cargales la fecha en Planos.`)
    const impresiones_periodo = st.impresiones.filter(i => enRango(fechaISO(i.fecha))).length

    // ── Restricciones: abiertas + cerradas en el período
    const restricciones = st.restricciones
      .filter(r => r.estado === 'abierta' || enRango(r.fechaCierre))
      .map(r => ({
        codigo: r.codigo, proyectoId: r.proyectoId, obra: nombreProy(r.proyectoId), descripcion: r.descripcion,
        responsable: r.responsable, fecha_necesaria: r.fechaNecesaria || null, estado: r.estado,
        vencida: r.estado === 'abierta' && !!r.fechaNecesaria && r.fechaNecesaria < hoyStr,
        fecha_cierre: r.fechaCierre || null,
        frena: (r.frena || []).map(id => { const p = planoDe(id); return p ? `${id}-${p.revActual || '00'} · ${p.titulo || ''}`.trim() : id }),
      }))
      .sort((a, b) => (a.obra + a.codigo).localeCompare(b.obra + b.codigo))
    const vencidas = restricciones.filter(r => r.vencida).length
    if (vencidas) avisos.push(`${vencidas} restricción(es) abierta(s) con fecha necesaria vencida.`)

    // ── Planificación: completadas en el período y próximas 30 días
    const completadoPorLog = {}
    st.actividad.filter(a => a.entidad === 'tarea' && a.accion === 'completar').forEach(a => {
      if (!completadoPorLog[a.refId] || a.creadoEl > completadoPorLog[a.refId]) completadoPorLog[a.refId] = a.creadoEl
    })
    let sinFechaCompletado = 0
    const completadas = []
    st.tareas.filter(t => t.estado === 'hecha').forEach(t => {
      const ms = t.completadoEl || completadoPorLog[t.id]
      if (!ms) { sinFechaCompletado++; return }
      const f = fechaLocal(new Date(ms))
      if (enRango(f)) completadas.push({ titulo: t.titulo, categoria: t.categoria || '', responsable: t.responsable || '', proyectoId: t.proyectoId || '', obra: nombreProy(t.proyectoId), fecha: f })
    })
    completadas.sort((a, b) => a.fecha.localeCompare(b.fecha))
    if (sinFechaCompletado) avisos.push(`${sinFechaCompletado} tarea(s) hecha(s) sin fecha de completado (anteriores a V6.50): no entran en ningún período.`)
    const lim = new Date(`${hasta}T12:00:00`); lim.setDate(lim.getDate() + 30)
    const hasta30 = fechaLocal(lim)
    const proximas = st.tareas
      .filter(t => t.estado !== 'hecha' && t.fecha && t.fecha > hasta && t.fecha <= hasta30)
      .map(t => ({ titulo: t.titulo, categoria: t.categoria || '', responsable: t.responsable || '', proyectoId: t.proyectoId || '', obra: nombreProy(t.proyectoId), fecha: t.fecha, estado: t.estado }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha))

    // ── Avance por obra (estado al momento de exportar) + foto anterior
    const idsProd = [...new Set([...st.avance.map(a => a.proyectoId), ...st.computosRubro.map(a => a.proyectoId), ...st.planos.map(p => p.proyectoId)])].filter(Boolean)
    const avance = idsProd.map(pid => {
      const a = st.avanceProyecto(pid)
      const ant = st.snapshotAnterior(pid, desde)
      if (!ant) avisos.push(`${nombreProy(pid)}: no hay foto de avance anterior a ${desde} (no se puede comparar).`)
      if (a.computos == null) avisos.push(`${nombreProy(pid)}: sin rubros de cómputo cargados (pestaña Cómputos): el % de cómputos sale vacío.`)
      const viejo = !!ant && ant.computosMetodo !== 'rubros'
      const rubros = st.computosRubro.filter(r => r.proyectoId === pid)
        .sort((x, y) => x.rubro.localeCompare(y.rubro))
        .map(r => ({ rubro: r.rubro, descripcion: r.descripcion || '', origen: r.origen || '', estado: r.estado, pct: r.estado === 'na' ? null : pctEstadoComputo(r.estado), estado_presupuesto: r.estadoPres || 'pend', pct_presupuesto: r.estadoPres === 'na' ? null : pctEstadoPresupuesto(r.estadoPres || 'pend'), nota: r.nota || '' }))
      return {
        proyectoId: pid, obra: nombreProy(pid),
        actual: { modelado: a.modelado, documentacion: a.documentacion, computos: a.computos, presupuesto: a.presupuesto, computos_por_especialidad: a.computos_por_especialidad, por_sistema: a.por_sistema },
        anterior: ant ? { fecha: ant.fecha, modelado: ant.modelado, documentacion: ant.documentacion, computos: ant.computos, computos_modelo_viejo: viejo, presupuesto: ant.presupuesto ?? null, origen: ant.origen } : null,
        computos_rubros: rubros,
      }
    })

    if (hasta > hoyStr) avisos.push(`El período termina después de hoy (${hoyStr}): los datos del final todavía no existen.`)

    // ── Registro completo de planos (estado actual, no solo el período): para
    // cruzarlo con la carpeta de presentación y ver qué falta cargar o emitir.
    const revsPorPlano = {}
    st.revisiones.forEach(r => { (revsPorPlano[r.planoId] = revsPorPlano[r.planoId] || []).push(r) })
    const planos_registro = st.planos
      .map(p => {
        const revs = (revsPorPlano[p.id] || []).slice().sort((a, b) => (a.creadoEl || 0) - (b.creadoEl || 0))
        const vigente = revs.filter(r => r.estado === 'VIGENTE').pop() || revs[revs.length - 1] || null
        return {
          proyectoId: p.proyectoId || '', obra: nombreProy(p.proyectoId),
          planoId: p.id, codigo: `${p.id}-${p.revActual || '00'}`, nombre: p.titulo || '',
          rubro: p.rubro || '', subrubro: p.subrubroCod || '', numero: p.numero || '',
          rev_vigente: p.revActual || '00', fecha_emision_vigente: vigente ? (fechaISO(vigente.emision) || null) : null,
          status: p.status || '', avance: p.avance ?? null, documenta: p.documentaPor || '',
          revisiones: revs.map(r => ({ rev: r.rev || '00', fecha: fechaISO(r.emision) || null })),
        }
      })
      .sort((a, b) => a.codigo.localeCompare(b.codigo))
    const subMal = planos_registro.filter(p => /^\d+$/.test(p.subrubro)).length
    if (subMal) avisos.push(`${subMal} plano(s) con el subrubro cargado como número (ej. "05" en vez de "CC"): revisar en Planos.`)

    return {
      meta: {
        tipo: 'ND-ExportOT', version_formato: 4, desde, hasta, generado: hoyStr,
        avance_tomado_el: hoyStr, usuario: usuarioActual?.nombre || usuarioActual?.email || '',
        nota: 'Avance = estado al momento de exportar (no a la fecha "hasta"). Emitidos = revisiones con fecha de emisión en el período. Cómputos = rubros del índice CPO por escalera (Sin empezar 0 · Modelado / en carga 40 · Exportado al CPO 70 · Controlado 100; No aplica no cuenta); computos_modelo_viejo = la foto anterior se midió con la grilla vieja y no es comparable. Presupuesto = mismo rubro con el status de la hoja PO (PEND 0 · EST 50 · COMP 75 · OK 100; No aplica no cuenta).',
      },
      horas,
      avance,
      documentos: { emitidos, sin_fecha_emision: sinFecha, impresiones_periodo },
      planos_registro,
      restricciones,
      planificacion: { completadas, proximas },
      avisos,
    }
  },
}))
