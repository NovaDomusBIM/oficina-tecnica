// Prueba de la lectura de 03-PUBLICADOS (funciones puras). Uso: npm run test:publicados
import { build } from 'esbuild'
import assert from 'node:assert/strict'
const out = '/tmp/nd-publicados.mjs'
await build({ entryPoints: ['src/utils/publicados.js'], bundle: true, format: 'esm', outfile: out, platform: 'node', external: ['xlsx', 'jspdf', 'html2canvas'], logLevel: 'error' })
const { parsearNombre, esSuperado, armarLotePublicados, firmaId } = await import(out + '?' + Date.now())

const t = (d, h = 12) => new Date(2026, 10, d, h).getTime()     // noviembre 2026, hora local
const rubros = [{ id: 'ARQ', cod: '01-ARQ' }, { id: 'ELE', cod: '06-ELE' }, { id: 'DL', cod: '11-DL' }]
const subs = { '01-ARQ': [{ cod: 'PA', desc: 'PLANTAS' }, { cod: 'MO', desc: 'MOCHETAS' }, { cod: 'CC', desc: 'CORTES' }], '06-ELE': [{ cod: 'IT', desc: 'ILUMINACION Y TOMAS' }], '11-DL': [] }
const subrubrosDe = (r) => subs[r] || []
const planos = [
  { id: '10-ARQ-PA-05', revActual: '00', documentaPor: 'B.D' },
  { id: '10-ELE-07-IT', revActual: '01', documentaPor: 'A.P' },       // id viejo invertido
  { id: '10-ARQ-CC-05', revActual: '02', documentaPor: '' },
  { id: '10-ARQ-MO-01', revActual: '00', documentaPor: 'A.P' },
]
const revisiones = [
  { planoId: '10-ARQ-PA-05', rev: '00', emision: '2026-09-01' },
  { planoId: '10-ELE-07-IT', rev: '00', emision: '2026-08-01' }, { planoId: '10-ELE-07-IT', rev: '01', emision: '2026-11-03' },
  { planoId: '10-ARQ-CC-05', rev: '00', emision: '2026-07-01' }, { planoId: '10-ARQ-CC-05', rev: '01', emision: '2026-08-01' }, { planoId: '10-ARQ-CC-05', rev: '02', emision: '2026-09-01' },
  { planoId: '10-ARQ-MO-01', rev: '00', emision: null },
]
const archivos = [
  ['01-ARQ/PDF/10-ARQ-PA-05-02.pdf', t(10)], ['01-ARQ/PDF/Superados/10-ARQ-PA-05-01.pdf', t(2)], ['01-ARQ/PDF/Superados/10-ARQ-PA-05-00.pdf', t(1)],  // emite 01 y 02
  ['06-ELE/10-ELE-IT-07-01.pdf', t(5)],                                 // misma rev, fecha distinta → aviso, nada más
  ['01-ARQ/PDF/10-ARQ-CC-05-00.pdf', t(4)], ['01-ARQ/PDF/10-ARQ-CC-05-01.pdf', t(6)],   // dos vigentes y carpeta atrás del tracker
  ['01-ARQ/RMO/10-ARQ-RMO-01-00.pdf', t(7, 23)],                         // alias RMO→MO, rev sin fecha → fecha (23 h: no se corre de día)
  ['06-ELE/10-ELE-IT-09-00.PDF', t(8)], ['06-ELE/SUPERADOS/10-ELE-IT-09-00.pdf', t(3)],  // alta (manda la vigente), mayúsculas
  ['11-DL/10-DL-BIS-01-00.pdf', t(9)],                                   // subrubro que no está en el Maestro
  ['01-ARQ/10-ARQ-CE-PP01-01.pdf', t(9)], ['01-ARQ/11-ARQ-PA-01-00.pdf', t(9)], ['01-ARQ/plano.dwf', t(9)], ['x/Superados/cualquiera.pdf', t(9)],
].map(([path, mtime]) => ({ path, nombre: path.split('/').pop(), mtime }))

assert.deepEqual(parsearNombre('10-ARQ-PA-5-01.pdf'), { planoId: '10-ARQ-PA-05', rev: '01', obra: '10', rubroId: 'ARQ', subCod: 'PA', numero: '05' })
assert.equal(parsearNombre('10-ARQ-CE-PP01-01.pdf'), null)
assert.equal(parsearNombre('10-MOB-VA01-00.pdf'), null)
assert.equal(esSuperado('01-ARQ/PDF/Superados/x.pdf'), true); assert.equal(esSuperado('01-ARQ/Superados.pdf'), false)
assert.equal(firmaId('10-ELE-07-IT'), firmaId('10-ELE-IT-7'))

const r = armarLotePublicados({ archivos, planos, revisiones, proyectoId: 'p10', codObra: '10', rubros, subrubrosDe, documentaPor: '' })
const acc = (id) => r.lote.acciones.filter(a => a.planoId === id).map(a => `${a.accion}:${a.rev}:${a.fecha}:${a.documentaPor ?? ''}`)
assert.deepEqual(acc('10-ARQ-PA-05'), ['emitir:01:2026-11-02:B.D', 'emitir:02:2026-11-10:B.D'], 'emite revs intermedias y hereda Documenta del plano')
assert.deepEqual(acc('10-ELE-07-IT'), [], 'misma rev con otra fecha: no toca')
assert.deepEqual(acc('10-ARQ-CC-05'), [], 'nunca agrega revs menores a la del tracker')
assert.deepEqual(acc('10-ARQ-MO-01'), ['fecha:00:2026-11-07:'], 'alias RMO y fecha local (23 h no pasa al día siguiente)')
assert.deepEqual(acc('10-ELE-IT-09'), ['alta:00:2026-11-08:'], 'alta: manda el PDF vigente sobre el superado')
assert.equal(r.lote.acciones.find(a => a.accion === 'alta').subrubro, 'ILUMINACION Y TOMAS')
assert.equal(r.lote.acciones.length, 4)
const titulos = r.avisos.map(a => a.titulo).join(' | ')
assert.match(titulos, /Dos revisiones vigentes/); assert.match(titulos, /atrás del tracker/); assert.match(titulos, /Fecha del archivo distinta/); assert.match(titulos, /no se pueden dar de alta/)
assert.deepEqual(r.noReconocidos.sort(), ['01-ARQ/10-ARQ-CE-PP01-01.pdf', '01-ARQ/11-ARQ-PA-01-00.pdf'], 'no reconocidos: otro esquema y otra obra; los de Superados no se listan')
assert.equal(r.resumen.pdfVigentes, 9); assert.equal(r.resumen.pdfSuperados, 4)
// Con "Documenta" elegido, manda el elegido
const r2 = armarLotePublicados({ archivos, planos, revisiones, proyectoId: 'p10', codObra: '10', rubros, subrubrosDe, documentaPor: 'A.P' })
assert.ok(r2.lote.acciones.filter(a => a.accion !== 'fecha').every(a => a.documentaPor === 'A.P'))
// Carpeta vacía
assert.equal(armarLotePublicados({ archivos: [], planos, revisiones, proyectoId: 'p10', codObra: '10', rubros, subrubrosDe }).lote.acciones.length, 0)
console.log('publicados: OK (' + r.lote.acciones.length + ' acciones, ' + r.avisos.length + ' avisos)')
