import { format, parseISO, isWeekend, eachDayOfInterval, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'

export const fmt = (f) => format(parseISO(f),'dd/MM/yyyy',{locale:es})
// Fecha LOCAL (Argentina) como 'YYYY-MM-DD'. No usar toISOString(): es UTC y
// después de las 21 h devuelve el día siguiente.
export const fechaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
export const hoy = () => fechaLocal()

// ── Fechas guardadas (fuente única; antes estaba repetido en Planos, Impresiones y el store) ──
// Normaliza una fecha guardada (string YYYY-MM-DD, timestamp ms, Date o Timestamp de
// Firestore) a 'YYYY-MM-DD'. Las date-only viejas se guardaron como medianoche UTC:
// se leen con getUTC* para no correrse un día en UTC-3.
export function aFechaISO(v) {
  if (!v) return ''
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
    const n = Number(v)
    if (isNaN(n) || v.length <= 8) return ''
    v = n   // string numérico largo = timestamp
  }
  const ms = typeof v === 'number' ? v : (v?.seconds != null ? v.seconds * 1000 : (v instanceof Date ? v.getTime() : NaN))
  if (isNaN(ms)) return ''
  const d = new Date(ms)
  if (isNaN(d)) return ''
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`
}
// 'DD/MM/AAAA' de una fecha guardada (o '—'). Sin corrimiento de día.
export function fmtFecha(v) {
  const s = aFechaISO(v)
  return s ? `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}` : '—'
}
// Momento exacto (creadoEl, actualizadoEl…): acá sí va la hora local.
export function fmtFechaHora(ts, conHora = true) {
  if (!ts) return ''
  const d = new Date(ts)
  if (isNaN(d)) return ''
  const f = `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getFullYear()).slice(2)}`
  return conHora ? `${f} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}` : f
}
// Rangos rápidos de fechas (los usan Métricas, Comparador y Reportes)
export const RANGOS_FECHA = {
  hoy:       () => { const h = hoy(); return [h, h] },
  semana:    () => { const h = new Date(); const lun = new Date(h); lun.setDate(h.getDate() - (h.getDay() || 7) + 1); return [fechaLocal(lun), hoy()] },
  mes:       () => { const h = hoy(); return [h.slice(0, 7) + '-01', h] },
  mesPasado: () => { const h = new Date(); return [fechaLocal(new Date(h.getFullYear(), h.getMonth() - 1, 1)), fechaLocal(new Date(h.getFullYear(), h.getMonth(), 0))] },
  anio:      () => { const h = hoy(); return [h.slice(0, 4) + '-01-01', h] },
  todo:      () => ['', ''],
}
export const num1 = (n) => (+n || 0).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const num0 = (n) => Math.round(+n || 0).toLocaleString('es-AR')

// ── Planos: "firma" e orden (fuente única; antes repetido en Planos, publicados y el store) ──
// Firma = obra+rubro+subrubro+número sin padding, sin importar el orden de los segmentos.
// Permite detectar 10-ELE-04-IT == 10-ELE-IT-04. IDs con otro formato (copias -C1,
// códigos no estándar) devuelven el id crudo.
export function firmaPlano(id) {
  const p = (id || '').split('-')
  if (p.length !== 4) return id
  const [obra, rubro, a, b] = p
  const aNum = /^\d+$/.test(a), bNum = /^\d+$/.test(b)
  let sub, num
  if (aNum && !bNum) { num = a; sub = b }
  else if (!aNum && bNum) { sub = a; num = b }
  else return id
  return `${obra}-${rubro}-${sub}-${parseInt(num, 10)}`
}
// Número para ordenar: primer segmento numérico desde el índice 2 (saltea obra y rubro).
export function numeroDePlano(p) {
  const parts = (p.id || '').split('-')
  for (let i = 2; i < parts.length; i++) if (/^\d+$/.test(parts[i])) return parseInt(parts[i], 10)
  const n = parseInt(p.numero, 10)
  return isNaN(n) ? Infinity : n
}
export function ordenarPlanos(lista) {
  return [...lista].sort((a, b) => {
    const na = numeroDePlano(a), nb = numeroDePlano(b)
    if (na !== nb) return na - nb
    return (a.id || '').localeCompare(b.id || '')
  })
}

// Horas de solapamiento entre [iniMs, finMs] (timestamps) y la franja de almuerzo
// del mismo día. Devuelve las horas a descontar (0 si la tarea no toca el almuerzo).
export function solapamientoAlmuerzo(iniMs, finMs, tiempoLibre) {
  if (!iniMs || !finMs || finMs <= iniMs) return 0
  const aIni = tiempoLibre?.almuerzoInicio, aFin = tiempoLibre?.almuerzoFin
  if (!aIni || !aFin) return 0
  const base = new Date(iniMs)
  const enMs = (hhmm) => {
    const [h,m] = hhmm.split(':').map(Number)
    return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m, 0).getTime()
  }
  const fIni = enMs(aIni), fFin = enMs(aFin)
  if (fFin <= fIni) return 0
  const solapeMs = Math.max(0, Math.min(finMs, fFin) - Math.max(iniMs, fIni))
  return +(solapeMs / 3600000).toFixed(2)
}

// Siempre usa d.color del objeto disciplina — nunca hardcodea
export function discColor(disc) { return disc?.color || '#7F8C8D' }

export function calcularHHm2(registros, proyectos, disciplinas) {
  const result = {}
  proyectos.forEach(p => {
    const rp = registros.filter(r=>r.proyectoId===p.id)
    const totalHH = rp.reduce((a,r)=>a+r.horas,0)
    const porDisc = {}
    disciplinas.forEach(d => {
      const clave = d.codigo.split('-')[1]||d.codigo
      const hh = rp.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0)
      const m2 = p.m2Neto?.[clave]||0
      porDisc[d.id] = { codigo:d.codigo, color:d.color, hh:+hh.toFixed(1), hhm2:m2>0?+(hh/m2).toFixed(3):0 }
    })
    result[p.id] = { totalHH:+totalHH.toFixed(1), hhm2Bruto:p.m2Bruto>0?+(totalHH/p.m2Bruto).toFixed(3):0, porDisc }
  })
  return result
}

export function calcularOcupacion(registros, usuario, tiempoLibre, desde, hasta) {
  // Horario del usuario tiene prioridad sobre el global
  const usuarioId = typeof usuario === 'string' ? usuario : usuario?.id
  const horaEntrada = usuario?.horaEntrada || tiempoLibre.horaEntrada || '09:00'
  const horaSalida  = usuario?.horaSalida  || tiempoLibre.horaSalida  || '18:00'
  const almuerzo    = usuario?.almuerzoHoras ?? tiempoLibre.almuerzoHoras ?? 1

  const feriados = new Set(tiempoLibre.feriados||[])
  const noLab    = new Set(tiempoLibre.diasNoLaborables||[])
  const estudio  = new Set((tiempoLibre.diasEstudioPorUsuario?.[usuarioId])||[])
  const dias = eachDayOfInterval({start:parseISO(desde),end:parseISO(hasta)})
  const [eh,em] = horaEntrada.split(':').map(Number)
  const [sh,sm] = horaSalida.split(':').map(Number)
  const hhPorDia = (sh+sm/60)-(eh+em/60)-almuerzo
  const diasLab = dias.filter(d=>{ const s=format(d,'yyyy-MM-dd'); return !isWeekend(d)&&!feriados.has(s)&&!noLab.has(s)&&!estudio.has(s) }).length
  const hhDisp  = diasLab*hhPorDia
  const hhReales = registros.filter(r=>r.usuarioId===usuarioId&&r.fecha>=desde&&r.fecha<=hasta).reduce((a,r)=>a+r.horas,0)
  return { hhDisp:+hhDisp.toFixed(1), hhReales:+hhReales.toFixed(1), pct:hhDisp>0?Math.round(hhReales/hhDisp*100):0, diasLab }
}

export function agruparHHporFechaYDisc(registros, disciplinas, modo) {
  const hoyDate = new Date()
  let fechas = []
  if (modo==='dia') {
    fechas = Array.from({length:7},(_,i)=>{ const d=new Date(hoyDate); d.setDate(d.getDate()-6+i); return format(d,'yyyy-MM-dd') })
  } else if (modo==='semana') {
    fechas = Array.from({length:8},(_,i)=>{ const d=new Date(hoyDate); d.setDate(d.getDate()-i*7); return format(startOfWeek(d,{weekStartsOn:1}),'yyyy-MM-dd') }).reverse()
  } else {
    fechas = Array.from({length:6},(_,i)=>{ const d=new Date(hoyDate); d.setMonth(d.getMonth()-i); return format(d,'yyyy-MM') }).reverse()
  }
  return fechas.map(f => {
    const regs = modo==='mes'
      ? registros.filter(r=>r.fecha.startsWith(f))
      : modo==='semana'
        ? registros.filter(r=>{ const sw=format(startOfWeek(parseISO(r.fecha),{weekStartsOn:1}),'yyyy-MM-dd'); return sw===f })
        : registros.filter(r=>r.fecha===f)
    const label = modo==='mes'?format(parseISO(f+'-01'),'MMM yy',{locale:es})
      :modo==='semana'?format(parseISO(f),'dd/MM',{locale:es})
      :format(parseISO(f),'EEE',{locale:es})
    const porDisc = {}
    disciplinas.forEach(d=>{ porDisc[d.codigo]=regs.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0) })
    return { label, total:+regs.reduce((a,r)=>a+r.horas,0).toFixed(1), porDisc }
  })
}

// Curva acumulada de HH por mes para un proyecto
export function curvaAcumulada(registros, proyectoId, disciplinas) {
  const rp = registros.filter(r=>r.proyectoId===proyectoId)
  if (!rp.length) return []
  const fechas = [...new Set(rp.map(r=>r.fecha.slice(0,7)))].sort()
  let acumTotal = 0
  const acumDisc = {}
  disciplinas.forEach(d=>{ acumDisc[d.id]=0 })
  return fechas.map(mes => {
    const regs = rp.filter(r=>r.fecha.startsWith(mes))
    acumTotal += regs.reduce((a,r)=>a+r.horas,0)
    const disc = {}
    disciplinas.forEach(d=>{
      acumDisc[d.id] += regs.filter(r=>r.disciplinaId===d.id).reduce((a,r)=>a+r.horas,0)
      disc[d.id] = +acumDisc[d.id].toFixed(1)
    })
    return { mes, label:format(parseISO(mes+'-01'),'MMM yy',{locale:es}), total:+acumTotal.toFixed(1), disc }
  })
}

export function formatTimer(ms) {
  const s=Math.floor(ms/1000)
  return `${Math.floor(s/3600).toString().padStart(2,'0')}:${Math.floor((s%3600)/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`
}

// xlsx pesa ~400 kB: se descarga recién cuando se exporta.
export async function exportExcel(registros, usuarios, proyectos, disciplinas) {
  const XLSX = await import('xlsx')
  const uMap=Object.fromEntries(usuarios.map(u=>[u.id,u.nombre]))
  const pMap=Object.fromEntries(proyectos.map(p=>[p.id,`${p.codigo} · ${p.nombre}`]))
  const dMap=Object.fromEntries(disciplinas.map(d=>[d.id,d.codigo]))
  const detalle=registros.map(r=>({Persona:uMap[r.usuarioId]||'',Proyecto:pMap[r.proyectoId]||'',Fase:r.fase||'',Disciplina:dMap[r.disciplinaId]||'',Área:r.area||'',Fecha:r.fecha,Horas:r.horas}))
  const resDisc={},resProy={},resUser={}
  registros.forEach(r=>{
    const d=dMap[r.disciplinaId]; resDisc[d]=(resDisc[d]||0)+r.horas
    const p=pMap[r.proyectoId];   resProy[p]=(resProy[p]||0)+r.horas
    const u=uMap[r.usuarioId];    resUser[u]=(resUser[u]||0)+r.horas
  })
  const wb=XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(detalle),'Detalle')
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(Object.entries(resDisc).map(([D,H])=>({Disciplina:D,'HH Total':+H.toFixed(2)}))),'Por Disciplina')
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(Object.entries(resUser).map(([P,H])=>({Persona:P,'HH Total':+H.toFixed(2)}))),'Por Persona')
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(Object.entries(resProy).map(([P,H])=>({Proyecto:P,'HH Total':+H.toFixed(2)}))),'Por Proyecto')
  XLSX.writeFile(wb,'OficinaTecnica_HH.xlsx')
}

// Export PDF — captura el elemento y lo convierte en PDF
export async function exportPDF(elementId, filename='OficinaTecnica_reporte.pdf') {
  const { default: html2canvas } = await import('html2canvas')
  const { default: jsPDF } = await import('jspdf')
  const el = document.getElementById(elementId)
  if (!el) return

  // scale:3 + JPEG 0.95 — alta resolución sin png enorme
  const canvas = await html2canvas(el, {
    scale: 3,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    removeContainer: true,
  })

  const A4_W = 210, A4_H = 297 // mm
  const orientation = canvas.width > canvas.height ? 'landscape' : 'portrait'
  const pageW = orientation === 'landscape' ? A4_H : A4_W
  const pageH = orientation === 'landscape' ? A4_W : A4_H
  const ratio = canvas.width / canvas.height
  const imgW = pageW - 10 // 5mm margen por lado
  const imgH = imgW / ratio

  const pdf = new jsPDF({ orientation, unit:'mm', format:'a4' })
  const imgData = canvas.toDataURL('image/jpeg', 0.95)

  // Si el contenido es más alto que una página, lo distribuye en varias
  if (imgH <= pageH - 10) {
    pdf.addImage(imgData, 'JPEG', 5, 5, imgW, imgH)
  } else {
    // Múltiples páginas
    const pageImgH = (pageH - 10) * (canvas.width / imgW)
    let yOffset = 0
    while (yOffset < canvas.height) {
      const sliceCanvas = document.createElement('canvas')
      sliceCanvas.width = canvas.width
      sliceCanvas.height = Math.min(pageImgH, canvas.height - yOffset)
      const ctx = sliceCanvas.getContext('2d')
      ctx.drawImage(canvas, 0, -yOffset)
      const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.95)
      if (yOffset > 0) pdf.addPage()
      pdf.addImage(sliceData, 'JPEG', 5, 5, imgW, sliceCanvas.height * (imgW / canvas.width))
      yOffset += pageImgH
    }
  }

  pdf.save(filename)
}

// Obra con más horas en los últimos 60 días (para abrir las pantallas de análisis en algo útil)
export function proyectoMasActivo(registros, proyectos) {
  const desde = fechaLocal(new Date(Date.now() - 60 * 86400000))
  const h = {}
  registros.forEach(r => { if (r.fecha >= desde) h[r.proyectoId] = (h[r.proyectoId] || 0) + (+r.horas || 0) })
  const id = Object.entries(h).sort((a, b) => b[1] - a[1])[0]?.[0]
  return proyectos.find(p => p.id === id)?.id || proyectos.find(p => p.estado === 'activo')?.id || proyectos[0]?.id || ''
}
