// Lectura de la carpeta 03-PUBLICADOS → lote ND-LoteCarga.
// Funciones puras (sin React ni Firebase) para poder probarlas con un listado real.
//
// Criterio:
//  - 03-PUBLICADOS tiene la versión vigente de cada plano; las anteriores van a "Superados".
//  - Fecha de emisión = fecha de modificación del PDF.
//  - Solo se leen PDF con nombre estándar  <obra>-<RUBRO>-<SUB>-<NN>-<REV>.pdf
//    (ej. 10-ARQ-PA-05-01.pdf). Lo demás se informa como "no reconocido", nunca se adivina.

import { firmaPlano } from './index'

const RE_NOMBRE = /^(\d{2})-([A-Z]{2,4})-([A-Z]{1,4})-(\d{1,3})-(\d{2})\.pdf$/i

// Códigos de subrubro que en la carpeta se escriben distinto que en el tracker.
// Clave: RUBRO-SUB como viene en el archivo → subrubro del tracker.
const ALIAS_SUB = { 'ARQ-RMO': 'MO' }

const fechaLocalDe = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const firmaId = firmaPlano

// "10-ARQ-PA-05-01.pdf" → { planoId:'10-ARQ-PA-05', rev:'01', obra, rubroId, subCod, numero }
export function parsearNombre(nombre) {
  const m = RE_NOMBRE.exec((nombre || '').trim())
  if (!m) return null
  const [, obra, rubroRaw, subRaw, num, rev] = m
  const rubroId = rubroRaw.toUpperCase()
  const subCod = ALIAS_SUB[`${rubroId}-${subRaw.toUpperCase()}`] || subRaw.toUpperCase()
  const numero = num.padStart(2, '0')
  return { planoId: `${obra}-${rubroId}-${subCod}-${numero}`, rev, obra, rubroId, subCod, numero }
}

// archivos: [{ path:'01-ARQ/PDF/Superados/x.pdf', nombre:'x.pdf', mtime:ms }]
// El estado "superado" sale de que algún segmento de la ruta se llame Superados.
export function esSuperado(path) {
  return (path || '').split(/[\\/]/).slice(0, -1).some(s => s.trim().toLowerCase() === 'superados')
}

export function armarLotePublicados({ archivos, planos, revisiones, proyectoId, codObra, rubros, subrubrosDe, documentaPor = '' }) {
  const noReconocidos = []
  const avisos = []
  const grupos = new Map()   // firma → { planoId, rubroId, subCod, numero, entradas:[{rev,fecha,superado,path}] }
  let pdfVigentes = 0, pdfSuperados = 0

  for (const a of archivos) {
    if (!/\.pdf$/i.test(a.nombre)) continue
    const sup = esSuperado(a.path)
    sup ? pdfSuperados++ : pdfVigentes++
    const p = parsearNombre(a.nombre)
    if (!p || (codObra && p.obra !== String(codObra))) {
      if (!sup) noReconocidos.push(a.path)
      continue
    }
    const f = firmaId(p.planoId)
    if (!grupos.has(f)) grupos.set(f, { ...p, entradas: [] })
    grupos.get(f).entradas.push({ rev: p.rev, fecha: fechaLocalDe(a.mtime), superado: sup, path: a.path })
  }

  const planoPorFirma = new Map(planos.map(p => [firmaId(p.id), p]))
  const acciones = []
  const cont = { altas: 0, emitir: 0, fechas: 0, planos: grupos.size }
  const fechasDistintas = []
  const carpetaAtrasada = []
  const dosRevs = []
  const sinResolver = []

  for (const [f, g] of grupos) {
    // 1) Una entrada por rev. Si una rev está en vigentes y en superados, manda la vigente;
    //    si está repetida, la de fecha más nueva.
    const porRev = new Map()
    for (const e of g.entradas) {
      const k = porRev.get(e.rev)
      if (!k || (k.superado && !e.superado) || (k.superado === e.superado && e.fecha > k.fecha)) porRev.set(e.rev, e)
    }
    const revsOrden = [...porRev.keys()].sort()
    const vigentes = revsOrden.filter(r => !porRev.get(r).superado)
    if (vigentes.length > 1) dosRevs.push(`${g.planoId}: vigentes ${vigentes.join(' y ')} (se toma ${vigentes[vigentes.length - 1]})`)
    const revCarpeta = vigentes.length ? vigentes[vigentes.length - 1] : revsOrden[revsOrden.length - 1]
    // lo que está por encima de la rev vigente de la carpeta no existe; lo de abajo es historial
    const considerar = revsOrden.filter(r => r <= revCarpeta)

    const pl = planoPorFirma.get(f)
    if (!pl) {
      // ── Alta: el plano no está en el tracker. Se arma todo el historial que haya en la carpeta.
      const rub = rubros.find(r => r.id === g.rubroId)
      const sub = rub ? subrubrosDe(rub.cod).find(s => s.cod === g.subCod) : null
      if (!rub || !sub) { sinResolver.push(`${g.planoId} (${!rub ? 'rubro' : 'subrubro'} ${!rub ? g.rubroId : g.subCod} no está en el Maestro)`); continue }
      considerar.forEach((r, i) => {
        const e = porRev.get(r)
        if (i === 0) {
          acciones.push({ accion: 'alta', planoId: g.planoId, titulo: '', rubro: rub.cod, subrubro: sub.desc, subrubroCod: sub.cod, numero: g.numero, rev: r, fecha: e.fecha, documentaPor })
          cont.altas++
        } else {
          acciones.push({ accion: 'emitir', planoId: g.planoId, rev: r, fecha: e.fecha, documentaPor })
          cont.emitir++
        }
      })
      continue
    }

    // ── Plano existente
    const revsTracker = revisiones.filter(r => r.planoId === pl.id)
    const maxTracker = revsTracker.reduce((m, r) => ((r.rev || '00') > m ? (r.rev || '00') : m), pl.revActual || '00')
    if (revCarpeta < maxTracker) carpetaAtrasada.push(`${pl.id}: carpeta Rev ${revCarpeta}, tracker Rev ${maxTracker}`)
    for (const r of considerar) {
      const e = porRev.get(r)
      const existente = revsTracker.find(x => (x.rev || '00') === r)
      if (r > maxTracker) {
        // Sin "Documenta" elegido, la rev nueva hereda el del plano (si no, aplicarLote lo dejaría vacío).
        acciones.push({ accion: 'emitir', planoId: pl.id, rev: r, fecha: e.fecha, documentaPor: documentaPor || pl.documentaPor || '' })
        cont.emitir++
      } else if (existente) {
        if (!existente.emision) {
          acciones.push({ accion: 'fecha', planoId: pl.id, rev: r, fecha: e.fecha })
          cont.fechas++
        } else if (typeof existente.emision === 'string' && existente.emision !== e.fecha) {
          fechasDistintas.push(`${pl.id} Rev ${r}: tracker ${existente.emision}, archivo ${e.fecha}`)
        }
      }
      // rev menor que la del tracker y sin registro: no se agrega (rompería el orden de vigencia)
    }
  }

  if (dosRevs.length) avisos.push({ titulo: 'Dos revisiones vigentes en la carpeta (falta mover la anterior a Superados)', items: dosRevs })
  if (carpetaAtrasada.length) avisos.push({ titulo: 'La carpeta está atrás del tracker', items: carpetaAtrasada })
  if (fechasDistintas.length) avisos.push({ titulo: 'Fecha del archivo distinta a la emisión cargada (no se toca)', items: fechasDistintas })
  if (sinResolver.length) avisos.push({ titulo: 'Planos nuevos que no se pueden dar de alta', items: sinResolver })

  return {
    lote: { tipo: 'ND-LoteCarga', version: 1, origen: 'publicados', proyectoId, acciones },
    noReconocidos,
    avisos,
    resumen: { ...cont, pdfVigentes, pdfSuperados },
  }
}
