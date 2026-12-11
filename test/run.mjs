// Recorre TODAS las pantallas con Chrome real sobre el build de prueba (Firebase simulado).
// Uso: node test/run.mjs [carpeta-capturas]   (antes: npx vite build --config test/vite.stub.config.js)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
let chromium; try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')) }
const DIST = path.resolve('dist-stub'), OUT = process.argv[2] || ''
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.map': 'application/json' }
const srv = http.createServer((q, r) => {
  let f = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
  r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r)
}).listen(0)
const base = `http://127.0.0.1:${srv.address().port}`
const RUTAS = ['/dashboard', '/timer', '/historial', '/calendario', '/metricas', '/comparador', '/reportes', '/reportes-ejecutivos', '/proyectos', '/actividades', '/usuarios', '/tiempo-libre', '/perfil',
  '/prod/comando', '/prod/tareas', '/prod/dashboard', '/prod/avance', '/prod/computos', '/prod/planos', '/prod/impresiones', '/prod/plan-vs-real', '/prod/actividad', '/prod/maestro', '/prod/informe']
const fallas = []; let pasos = 0
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
async function nueva(rol, w = 1440, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const page = await ctx.newPage(); page.rol = rol; page.setDefaultTimeout(4000)
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|favicon|ERR_|Failed to load resource/.test(m.text())) fallas.push(`[${rol}] console: ${m.text().split('\n')[0].slice(0, 200)}`) })
  page.on('dialog', d => { fallas.push(`[${rol}] diálogo NATIVO (${d.type()}): ${d.message().slice(0, 80)}`); d.dismiss() })
  await page.goto(`${base}/login?rol=${rol}`); await page.waitForTimeout(700)
  return page
}
async function revisar(page, donde) {
  pasos++
  await page.waitForTimeout(350)
  const r = await page.evaluate(() => ({ rota: document.getElementById('pantalla-rota')?.innerText?.slice(0, 600) || '', err: window.__errores.splice(0), largo: document.getElementById('root').innerText.length, url: location.pathname }))
  if (r.rota) fallas.push(`[${page.rol}] ${donde}: PANTALLA ROTA → ${r.rota.split('\n')[0]}`)
  r.err.forEach(e => fallas.push(`[${page.rol}] ${donde}: ${e.split('\n')[0].slice(0, 200)}`))
  if (r.largo < 20) fallas.push(`[${page.rol}] ${donde}: pantalla vacía`)
  return r
}
const ir = async (page, ruta) => { await page.evaluate(r => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')) }, ruta); await page.waitForTimeout(500) }
const foto = async (page, nombre) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `${nombre}.png`) }) } }
const clic = async (page, texto, donde) => {
  const b = page.getByRole('button', { name: texto }).first()
  if (!(await b.count())) { fallas.push(`[${page.rol}] ${donde}: no encontré el botón «${texto}»`); return false }
  await b.click(); await revisar(page, `${donde} › ${texto}`); return true
}
const cerrar = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(120); for (let i = 0; i < 2; i++) { await page.mouse.click(4, 4); await page.waitForTimeout(120) } }
const recargarSiRota = async (page) => { if (await page.locator('#pantalla-rota').count()) { await page.goto(`${base}/login?rol=${page.rol}`); await page.waitForTimeout(700) } }

for (const rol of ['admin', 'usuario', 'visor']) {
  const page = await nueva(rol)
  for (const ruta of RUTAS) {
    await ir(page, ruta); const r = await revisar(page, ruta)
    if (rol === 'visor' && r.url !== '/reportes-ejecutivos') fallas.push(`[visor] ${ruta}: el visor quedó en ${r.url}`)
    if (rol === 'admin') await foto(page, ruta.replace(/\//g, '_').slice(1))
    await recargarSiRota(page)
  }
  if (rol === 'visor') { await page.context().close(); continue }
  // ── Interacciones principales
  try {
  await ir(page, '/historial'); await page.locator('input[placeholder^="Buscar"]').first().fill('arq'); await revisar(page, 'Historial › buscar'); await recargarSiRota(page)
  await ir(page, '/timer'); await clic(page, /Carga manual/, 'Timer'); await recargarSiRota(page)
  await ir(page, '/prod/planos'); await page.waitForTimeout(400)
  for (const b of [/Nuevo plano/, /Alta en rango/].concat(rol === 'admin' ? [/Mantenimiento/] : [])) { if (await clic(page, b, 'Planos')) { await foto(page, `modal_planos_${String(b).replace(/\W/g, '')}_${rol}`); await cerrar(page) } await recargarSiRota(page) }
  if (rol === 'usuario' && await page.getByRole('button', { name: /Mantenimiento/ }).count()) fallas.push('[usuario] Planos: ve Mantenimiento (es solo admin)')
  const hist = page.locator('button[title="Historial de revisiones"]').first(); if (await hist.count()) { await hist.click(); await revisar(page, 'Planos › Historial'); await cerrar(page) } else fallas.push(`[${rol}] Planos: sin botón Historial`)
  const emit = page.locator('button[title="Emitir revisión"]').first(); if (await emit.count()) { await emit.click(); await revisar(page, 'Planos › Emitir'); await cerrar(page) }
  const edit = page.locator('button[title="Editar"]').first(); if (await edit.count()) { await edit.click(); await revisar(page, 'Planos › Editar'); await cerrar(page) }
  const cbs = page.locator('tbody input[type=checkbox]'); if (await cbs.count() > 5) {
    await cbs.nth(0).click(); await cbs.nth(4).click({ modifiers: ['Shift'] }); await revisar(page, 'Planos › selección shift')
    const txt = await page.locator('body').innerText(); if (!/5 planos seleccionados/.test(txt)) fallas.push(`[${rol}] Planos: shift+click no seleccionó 5`)
    await foto(page, `planos_barra_${rol}`)
    for (const b of [/Editar en masa/, /^Emitir revisión$/]) { if (await clic(page, b, 'Planos barra')) await cerrar(page); await recargarSiRota(page) }
    const can = page.getByRole('button', { name: /^Cancelar$/ }).first(); if (await can.count()) await can.click()
  }
  await ir(page, '/prod/impresiones'); await page.waitForTimeout(300)
  for (const b of [/Pendientes de imprimir/, /Varios planos/, /Registrar impresión/]) { if (await clic(page, b, 'Impresiones')) { await foto(page, `modal_imp_${String(b).replace(/\W/g, '')}_${rol}`); await cerrar(page) } await recargarSiRota(page) }
  const ci = page.locator('tbody input[type=checkbox]'); if (await ci.count() > 3) { await ci.nth(0).click(); await ci.nth(2).click({ modifiers: ['Shift'] }); await revisar(page, 'Impresiones › selección'); if (await clic(page, /Editar en masa/, 'Impresiones barra')) await cerrar(page) }
  await ir(page, '/prod/computos'); await page.waitForTimeout(300)
  const cc = page.locator('tbody input[type=checkbox]'); if (await cc.count() > 3) { await cc.nth(0).click(); await cc.nth(3).click({ modifiers: ['Shift'] }); await revisar(page, 'Cómputos › selección + barra'); await foto(page, `computos_barra_${rol}`) } else fallas.push(`[${rol}] Cómputos: sin checkboxes`)
  await recargarSiRota(page)
  await ir(page, '/prod/informe'); await page.waitForTimeout(300)
  const dl = page.waitForEvent('download', { timeout: 4000 }).catch(() => null)
  if (rol === 'usuario') { if (await page.getByRole('button', { name: /Exportar JSON/ }).count()) fallas.push('[usuario] Informe: ve Exportar (es solo admin)') }
  else if (await clic(page, /Exportar JSON/, 'Informe')) { const d = await dl; if (!d) fallas.push(`[${rol}] Informe: no bajó el JSON`); else { const p = await d.path(); const j = JSON.parse(fs.readFileSync(p, 'utf8')); fs.writeFileSync(`/tmp/export_${rol}_${process.env.TAG || 'x'}.json`, JSON.stringify(j, null, 1)); if (j.meta?.version_formato !== 4) fallas.push('Informe: version_formato != 4') } }
  await cerrar(page)
  if (await clic(page, /Nueva restricción/, 'Informe')) await cerrar(page)
  for (const [ruta, b] of [['/prod/tareas', /Nueva tarea/], ['/prod/avance', /Agregar fila/], ['/prod/maestro', /Nuevo rubro/], ['/prod/computos', /Agregar rubro/]]) {
    await ir(page, ruta); await page.waitForTimeout(250)
    if (await page.getByRole('button', { name: b }).count()) { await clic(page, b, ruta); await cerrar(page) } else if (!(rol === 'usuario' && ruta === '/prod/avance')) fallas.push(`[${rol}] ${ruta}: falta «${b}»`)
    await recargarSiRota(page)
  }
  } catch (e) { fallas.push(`[${rol}] interacción cortada: ${String(e.message).split('\n')[0]}`) }
  await page.context().close()
}
// ── Lógica del store contra el Firebase simulado (sin UI)
{
  const page = await nueva('admin'); await ir(page, '/prod/planos'); await page.waitForTimeout(500)
  const r = await page.evaluate(async () => {
    const out = [], ok = (c, m) => { if (!c) out.push(m) }
    const P = window.__stores.useProdStore, col = (n) => window.__cols[n]
    const st = () => P.getState()
    // 1) aplicarLote: emite, pasa impresiones VIGENTES viejas a SUPERADO A RETIRAR y no toca lo demás
    const pl = st().planos.find(p => p.id === '10-ARQ-PA-01')
    const revNueva = String(parseInt(pl.revActual, 10) + 1).padStart(2, '0')
    col('ndprod_impresiones').push({ id: 'impT1', proyectoId: 'p10', planoId: pl.id, rev: pl.revActual, estado: 'IMPRESO VIGENTE', registro: '10-9001' },
      { id: 'impT2', proyectoId: 'p10', planoId: pl.id, rev: pl.revActual, estado: 'IMPRESO A ENTREGAR', registro: '10-9002' },
      { id: 'impT3', proyectoId: 'p10', planoId: '10-ARQ-PA-02', rev: '00', estado: 'IMPRESO VIGENTE', registro: '10-9003' })
    await window.__stores.useProdStore.getState().actualizarImpresion('impT3', { obs: 'x' })   // fuerza emitir snapshot
    const nPlanos = st().planos.length
    const lote = { tipo: 'ND-LoteCarga', version: 1, proyectoId: 'p10', acciones: [
      { accion: 'emitir', planoId: pl.id, rev: revNueva, fecha: '2026-11-10', documentaPor: 'B.D' },
      { accion: 'alta', planoId: '10-ARQ-PA-77', titulo: '', rubro: '01-ARQ', subrubro: 'PLANTAS', subrubroCod: 'PA', numero: '77', rev: '00', fecha: '2026-11-09', documentaPor: '' },
      { accion: 'emitir', planoId: 'no-existe', rev: '01', fecha: '2026-11-10' } ] }
    const v = st().validarLote(lote); ok(v.ok, 'validarLote rechazó el lote: ' + v.error)
    ok(v.acciones.filter(a => a.ok).length === 2, 'validarLote: esperaba 2 acciones válidas y 1 salteada')
    const res = await st().aplicarLote(lote, () => {})
    ok(res.hechas === 2, 'aplicarLote.hechas = ' + res.hechas); ok(res.impSuperadas === 1, 'aplicarLote.impSuperadas = ' + res.impSuperadas)
    const imp = (id) => col('ndprod_impresiones').find(i => i.id === id).estado
    ok(imp('impT1') === 'SUPERADO A RETIRAR', 'la copia vigente de la rev anterior no pasó a SUPERADO A RETIRAR')
    ok(imp('impT2') === 'IMPRESO A ENTREGAR', 'tocó una copia A ENTREGAR'); ok(imp('impT3') === 'IMPRESO VIGENTE', 'tocó la copia de otro plano')
    const pl2 = col('ndprod_planos').find(p => p.id === pl.id)
    ok(pl2.revActual === revNueva && pl2.documentaPor === 'B.D', 'el plano no quedó en la rev nueva')
    ok(col('ndprod_revisiones').filter(x => x.planoId === pl.id && x.estado === 'VIGENTE').length === 1, 'quedó más de una revisión VIGENTE')
    ok(col('ndprod_planos').length === nPlanos + 1, 'el alta no creó exactamente 1 plano')
    // 1b) Revisión completa: exportar → corregir → cargar
    {
      await new Promise(r => setTimeout(r, 50))
      const exp = st().exportarPlanos('p10')
      ok(exp.tipo === 'ND-Planos' && exp.planos.length === st().planos.filter(p => p.proyectoId === 'p10').length, 'exportarPlanos: no exportó todos los planos de la obra')
      const sinCambios = st().planSincronizarPlanos(JSON.parse(JSON.stringify(exp)))
      ok(sinCambios.ok && sinCambios.planes.length === 0, 'reimportar el mismo export debería dar 0 cambios, dio ' + sinCambios.planes.length + ' ' + JSON.stringify(sinCambios.planes[0] || sinCambios.errores[0] || ''))
      const data = JSON.parse(JSON.stringify(exp))
      const a = data.planos.find(p => p.id === '10-ARQ-PA-02')
      a.titulo = 'TITULO CORREGIDO'
      const revsA = a.revisiones.length
      a.revisiones.push({ rev: String(revsA + 5).padStart(2, '0'), emision: '2026-11-27', documentaPor: 'A.P' })
      a.revisiones[0].emision = '2026-01-02'
      const b = data.planos.find(p => p.id === '10-ARQ-PA-03')
      const revBorrada = b.revisiones.length > 1 ? b.revisiones.pop().rev : null
      data.planos.push({ id: '10-ARQ-PA-88', titulo: 'NUEVO', rubro: '01-ARQ', subrubroCod: 'PA', numero: '88', revisiones: [{ rev: '00', emision: '2026-11-01' }, { rev: '01', emision: '2026-11-20', documentaPor: 'B.D' }] })
      data.planos.push({ id: '10-ARQ-PA-99', revisiones: [{ rev: 'x' }] })
      const plan = st().planSincronizarPlanos(data)
      ok(plan.ok, 'planSincronizarPlanos rechazó el archivo: ' + plan.error)
      ok(plan.resumen.altas === 1 && plan.errores.length === 1, `plan: esperaba 1 alta y 1 error, dio ${plan.resumen.altas} / ${plan.errores.length}: ${plan.errores.slice(0,4).join(' | ')}`)
      ok(plan.planes.find(p => p.planoId === '10-ARQ-PA-02')?.campos.titulo, 'plan: no detectó el título corregido')
      const res2 = await st().aplicarSincronizarPlanos(plan, { borrar: true }, () => {})
      ok(res2.ok, 'aplicarSincronizarPlanos con errores: ' + (res2.errores || []).join(' | '))
      await new Promise(r => setTimeout(r, 80))
      const pa2 = col('ndprod_planos').find(p => p.id === '10-ARQ-PA-02')
      ok(pa2.titulo === 'TITULO CORREGIDO', 'no se guardó el título')
      const revs2 = col('ndprod_revisiones').filter(x => x.planoId === '10-ARQ-PA-02')
      ok(revs2.filter(x => x.estado === 'VIGENTE').length === 1 && pa2.revActual === String(revsA + 5).padStart(2, '0'), 'PA-02: la rev nueva no quedó como única VIGENTE')
      ok(col('ndprod_impresiones').find(i => i.id === 'impT3').estado === 'SUPERADO A RETIRAR', 'PA-02: la copia vigente vieja no pasó a SUPERADO A RETIRAR')
      if (revBorrada) ok(!col('ndprod_revisiones').some(x => x.planoId === '10-ARQ-PA-03' && x.rev === revBorrada), 'PA-03: no borró la rev sobrante')
      ok(col('ndprod_planos').find(p => p.id === '10-ARQ-PA-88')?.revActual === '01', 'el alta no quedó en Rev 01')
      const otra = st().planSincronizarPlanos(st().exportarPlanos('p10'))
      ok(otra.planes.length === 0, 'después de cargar, reexportar debería dar 0 cambios, dio ' + otra.planes.length + ' ' + JSON.stringify(otra.planes[0] || ''))
      // 1c) Subrubros nuevos: alta en el Maestro + renombre a otro rubro con su descripción
      const exp3 = st().exportarPlanos('p10')
      const src = exp3.planos.find(p => p.id === '10-ARQ-PA-03')
      const d3 = { ...exp3, planos: [
        { ...src, id: '10-SAN-ZZ-03', idAnterior: '10-ARQ-PA-03', rubro: '03-SAN', subrubroCod: 'ZZ', numero: '03' },
        { id: '10-MOB-YY-01', titulo: 'ALTA', rubro: '09-MOB', subrubroCod: 'YY', numero: '01', revisiones: [{ rev: '00', emision: '2026-11-25' }] },
      ], bajas: [], subrubros: [{ rubro: '03-SAN', cod: 'ZZ', desc: 'DETALLE PRUEBA' }] }
      const plan3 = st().planSincronizarPlanos(d3)
      ok(plan3.ok && plan3.resumen.subrubros === 2, 'subrubros nuevos: esperaba 2, dio ' + plan3.resumen.subrubros + ' ' + plan3.errores.join(' | '))
      ok(plan3.subrubrosNuevos.find(s => s.cod === 'ZZ')?.desc === 'DETALLE PRUEBA' && plan3.subrubrosNuevos.find(s => s.cod === 'YY')?.desc === 'YY', 'subrubros nuevos: descripción mal tomada')
      const res3 = await st().aplicarSincronizarPlanos(plan3, { borrar: true }, () => {})
      ok(res3.ok, 'subrubros nuevos: aplicar con errores ' + (res3.errores || []).join(' | '))
      await new Promise(r => setTimeout(r, 80))
      ok(st().subrubrosDe('03-SAN').some(s => s.cod === 'ZZ' && s.desc === 'DETALLE PRUEBA') && st().subrubrosDe('09-MOB').some(s => s.cod === 'YY'), 'los subrubros no quedaron en el Maestro')
      const zz = col('ndprod_planos').find(p => p.id === '10-SAN-ZZ-03')
      ok(zz && zz.rubro === '03-SAN' && zz.subrubro === 'DETALLE PRUEBA' && !col('ndprod_planos').some(p => p.id === '10-ARQ-PA-03'), 'renombre a otro rubro: no quedó con rubro y descripción nuevos ' + JSON.stringify(zz || {}))
      ok(col('ndprod_planos').find(p => p.id === '10-MOB-YY-01')?.subrubro === 'YY', 'el alta no quedó con la descripción del subrubro')
      const otra3 = st().planSincronizarPlanos(st().exportarPlanos('p10'))
      ok(otra3.planes.length === 0 && otra3.resumen.subrubros === 0, 'después de cargar subrubros, reexportar debería dar 0 cambios')
    }
    // 2) actualizarPlano con documentaPor: también va a la revisión vigente (y sobrevive a Sincronizar)
    await st().actualizarPlano(pl.id, { documentaPor: 'A.P' }); await new Promise(r => setTimeout(r, 50))
    ok(col('ndprod_revisiones').find(x => x.planoId === pl.id && x.estado === 'VIGENTE').documentaPor === 'A.P', 'Documenta no se copió a la revisión vigente')
    await st().resincronizarTodos(); await new Promise(r => setTimeout(r, 50))
    ok(col('ndprod_planos').find(p => p.id === pl.id).documentaPor === 'A.P', 'Sincronizar pisó el Documenta editado')
    // 3) Registro de impresiones múltiples: prefijo = código de obra
    await st().crearImpresionesMultiples([pl.id], { proyectoId: 'p11', imprime: 'A.P', recibio: '', fecha: '2026-11-10', estado: 'IMPRESO A ENTREGAR', obs: '' }, 7)
    ok(col('ndprod_impresiones').some(i => i.registro === '11-0007'), 'registro de otra obra no usa su código')
    // 4) Maestro: restaurar oculto
    const oc = st().ocultosMaestro(); ok(oc.rubros.length === 1 && oc.subs.length === 1, 'ocultosMaestro no encontró los 2 ocultos de prueba')
    await st().restaurarOculto('m1'); await new Promise(r => setTimeout(r, 30))
    ok(st().rubrosCompletos().some(x => x.cod === '10-COM' && x.nombre), 'restaurar rubro no lo devolvió con nombre')
    // 6) Timer: una hora de almuerzo por día (franja + completar al detener)
    {
      const S = window.__stores.useStore, yo = S.getState().usuarioActual.id
      const hoyS = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
      const RealNow = Date.now
      const a = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime() }
      const limpiar = () => { window.__cols.registros = window.__cols.registros.filter(r => !(r.usuarioId === yo && r.fecha === hoyS)); S.setState({ registros: S.getState().registros.filter(r => !(r.usuarioId === yo && r.fecha === hoyS)), tiempoLibre: { ...S.getState().tiempoLibre, almuerzoInicio: '13:00', almuerzoFin: '14:00', almuerzoHoras: 1 } }) }
      const tramo = async (ini, fin, modo) => {
        S.setState({ timerActivo: true, timerInicio: ini, timerProyectoId: 'p10', timerDisciplinaId: 'd01', timerArea: 'Modelado', timerFase: 'Proyecto' })
        Date.now = () => fin
        if (modo === 'stop') await S.getState().stopTimer(); else await S.getState().cambiarTarea('p10', 'd02', 'Modelado', 'Proyecto')
        Date.now = RealNow; await new Promise(r => setTimeout(r, 30))
      }
      const delDia = () => window.__cols.registros.filter(r => r.usuarioId === yo && r.fecha === hoyS)
      const tot = () => +delDia().reduce((s, r) => s + r.horas, 0).toFixed(2), desc = () => +delDia().reduce((s, r) => s + (r.descuentoAlmuerzo || 0), 0).toFixed(2)
      limpiar(); await tramo(a(9), a(18), 'stop'); ok(tot() === 8 && desc() === 1, `almuerzo 9–18 corrido: ${tot()} h, desc ${desc()}`)
      limpiar(); await tramo(a(9), a(11), 'cambio'); await tramo(a(11), a(13, 30), 'cambio'); await tramo(a(13, 30), a(18), 'stop'); ok(tot() === 8 && desc() === 1, `almuerzo con cambios de tarea: ${tot()} h, desc ${desc()}`)
      limpiar(); await tramo(a(9), a(13), 'stop'); await tramo(a(14), a(18), 'stop'); ok(tot() === 7 && desc() === 1, `timer parado al mediodía (se resta igual): ${tot()} h, desc ${desc()}`)
      limpiar(); await tramo(a(9), a(12), 'stop'); ok(tot() === 3 && desc() === 0, `día corto antes del almuerzo: ${tot()} h, desc ${desc()}`)
      limpiar(); await tramo(a(9), a(12, 30), 'stop'); await tramo(a(12, 45), a(13, 30), 'stop'); await tramo(a(15), a(18), 'stop'); ok(desc() === 1 && tot() === 6.25, `varios cortes: nunca más de 1 h (${tot()} h, desc ${desc()})`)
      limpiar(); S.setState({ timerActivo: false, timerInicio: null })
      // 7) Tiempo libre: se lee lo guardado en config (no vuelve lo del código al recargar)
      const tl = S.getState().tiempoLibre
      ok(S.getState()._configCargada, 'config no se leyó')
      ok(tl.feriados.includes('2026-12-24') && !tl.feriados.includes('2026-01-01'), 'Tiempo libre: no respeta los feriados guardados')
      ok(tl.feriados.some(f => f.startsWith('2026')) && tl.horaEntrada === '08:30' && tl.almuerzoHoras === 1, 'Tiempo libre: no mezcló lo guardado con los valores por defecto')
      ok(JSON.stringify(S.getState().areas) === JSON.stringify(['Modelado', 'Documentación', 'Cómputos', 'Coordinación']), 'Áreas guardadas no se leyeron')
    }
    // 5) Nada escribió fuera de las colecciones conocidas
    const cols = new Set(window.__escrituras.map(e => e.split(' ')[1].split('/')[0]))
    const permitidas = ['registros', 'proyectos', 'disciplinas', 'usuarios', 'config', 'vistas_ejecutivas', 'ndprod_planos', 'ndprod_revisiones', 'ndprod_impresiones', 'ndprod_avance', 'ndprod_personas', 'ndprod_catalogo', 'ndprod_maestro', 'ndprod_plan', 'ndprod_actividad', 'ndprod_tareas', 'ndprod_restricciones', 'ndprod_snapshots']
    ;[...cols].forEach(c => ok(permitidas.includes(c), 'escritura en colección NO listada en las reglas: ' + c))
    return out
  })
  r.forEach(f => fallas.push('[store] ' + f)); pasos += 14
  await revisar(page, 'store')
  // Maestro: sección Ocultos visible; Impresiones: remito PDF; Historial: editar
  await ir(page, '/prod/maestro'); await page.waitForTimeout(300)
  if (!(await page.getByText(/^Ocultos/).count())) fallas.push('Maestro: no aparece la sección Ocultos')
  await ir(page, '/prod/impresiones'); await page.waitForTimeout(300)
  const ci = page.locator('tbody input[type=checkbox]'); await ci.nth(0).click(); await ci.nth(3).click({ modifiers: ['Shift'] })
  if (await page.getByRole('button', { name: /Remito/ }).count()) fallas.push('Impresiones: sigue el botón de remito')
  await ir(page, '/historial'); await page.waitForTimeout(300)
  const antes = await page.evaluate(() => JSON.stringify(window.__cols.registros.find(r => typeof r.horaInicio === 'number')))
  const idT = JSON.parse(antes).id
  await page.locator('button[title="Editar registro"]').first().click(); await revisar(page, 'Historial › Editar'); await foto(page, 'modal_historial_editar'); await cerrar(page)
  await page.evaluate(async (id) => { const S = window.__stores.useStore.getState(); }, idT)
  await page.context().close()
}
// Notebook chica
{ const page = await nueva('admin', 1366, 700); for (const r of ['/dashboard', '/prod/planos', '/prod/comando', '/metricas']) { await ir(page, r); await revisar(page, `1366 ${r}`); const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 4) fallas.push(`1366px ${r}: desborde horizontal de ${ov}px`); await foto(page, `1366${r.replace(/\//g, '_')}`) } await page.context().close() }
await browser.close(); srv.close()
console.log(`\n${pasos} pasos revisados · ${fallas.length} falla(s)`); fallas.forEach(f => console.log(' ✗ ' + f)); process.exit(fallas.length ? 1 : 0)
