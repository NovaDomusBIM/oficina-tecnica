export const DISC_COLORS = {
  '01-ARQ': '#5B9BD5',
  '02-EST': '#7F8C8D',
  '03-SAN': '#C0392B',
  '03-AFC': '#2980B9',
  '04-GAS': '#F4C430',
  '05-INC': '#E74C3C',
  '06-ELE': '#F39C12',
  '07-CMA': '#8E44AD',
  '08-VEN': '#27AE60',
  '09-MOB': '#795548',
  'ADM':    '#90A4AE',
  'COORD':  '#A5B4BC',
  'PRES':   '#B0BEC5',
  'OBRA':   '#9E9E9E',
}

export const FERIADOS_2026 = [
  '2026-01-01','2026-02-16','2026-02-17',
  '2026-03-24','2026-04-02','2026-04-03','2026-04-06',
  '2026-05-01','2026-05-25',
  '2026-06-15','2026-06-20',
  '2026-07-09','2026-08-17',
  '2026-10-12','2026-11-20','2026-11-23',
  '2026-12-08','2026-12-25',
]

export const USUARIOS = [
  { id:'u1', nombre:'Ana Pérez',     iniciales:'AP', rol:'admin',   email:'admin@empresa.com', color:'#5B9BD5', horaEntrada:'09:00', horaSalida:'18:00', almuerzoHoras:1 },
  { id:'u2', nombre:'Bruno Díaz', iniciales:'BD', rol:'usuario', email:'bd@empresa.com',       color:'#27AE60', horaEntrada:'09:00', horaSalida:'18:00', almuerzoHoras:1 },
  { id:'u3', nombre:'Diego Ruiz',        iniciales:'DR', rol:'usuario', email:'dr@empresa.com',       color:'#8E44AD', horaEntrada:'09:00', horaSalida:'18:00', almuerzoHoras:1 },
]

export const PROYECTOS = [
  { id:'p10', codigo:'10', nombre:'Edificio Demo', estado:'finalizado', m2Bruto:3200, m2Neto:{ARQ:2800,EST:3200,SAN:2400,AFC:1800,ELE:2400,CMA:2000} },
  { id:'p11', codigo:'11', nombre:'Torre Norte', estado:'activo',     m2Bruto:4800, m2Neto:{ARQ:4200,EST:4800,SAN:3600,AFC:2400,ELE:3600,CMA:3000} },
]

export const DISCIPLINAS = [
  { id:'d01', codigo:'01-ARQ', nombre:'Arquitectura',                           requiereArea:true,  color:'#5B9BD5' },
  { id:'d02', codigo:'02-EST', nombre:'Estructura',                             requiereArea:true,  color:'#7F8C8D' },
  { id:'d03', codigo:'03-SAN', nombre:'Instalación Sanitaria',                  requiereArea:true,  color:'#C0392B' },
  { id:'d04', codigo:'03-AFC', nombre:'Instalación Agua Fría y Caliente',       requiereArea:true,  color:'#2980B9' },
  { id:'d05', codigo:'04-GAS', nombre:'Instalación de Gas',                     requiereArea:true,  color:'#F4C430' },
  { id:'d06', codigo:'05-INC', nombre:'Incendio',                               requiereArea:true,  color:'#E74C3C' },
  { id:'d07', codigo:'06-ELE', nombre:'Instalación Eléctrica',                  requiereArea:true,  color:'#F39C12' },
  { id:'d08', codigo:'07-CMA', nombre:'Climatización',                          requiereArea:true,  color:'#8E44AD' },
  { id:'d09', codigo:'08-VEN', nombre:'Ventilaciones',                          requiereArea:true,  color:'#27AE60' },
  { id:'d10', codigo:'09-MOB', nombre:'Mobiliario',                             requiereArea:true,  color:'#795548' },
  { id:'d11', codigo:'ADM',    nombre:'Administración OT',                      requiereArea:false, color:'#90A4AE' },
  { id:'d12', codigo:'COORD',  nombre:'Coordinación Proyecto',                  requiereArea:false, color:'#A5B4BC' },
  { id:'d13', codigo:'PRES',   nombre:'Presupuesto',                            requiereArea:false, color:'#B0BEC5' },
  { id:'d14', codigo:'OBRA',   nombre:'Tareas para Obra',                       requiereArea:false, color:'#9E9E9E' },
]

export const AREAS = ['Modelado','Documentación','Cómputos']
export const FASES = ['Diseño','Proyecto','Construcción']

export const TIEMPO_LIBRE = {
  horaEntrada:'09:00', horaSalida:'18:00', almuerzoHoras:1,
  almuerzoInicio:'13:00', almuerzoFin:'14:00',  // franja descontada del timer
  feriados:FERIADOS_2026,
  diasEstudioPorUsuario:{ u1:['2026-06-15'], u2:['2026-06-20'] },
  diasNoLaborables:[],
}

const d=(o)=>{ const x=new Date(); x.setDate(x.getDate()+o); return x.toISOString().slice(0,10) }

export const REGISTROS = [
  {id:'r1', usuarioId:'u1',proyectoId:'p11',disciplinaId:'d01',area:'Modelado',      fase:'Proyecto',     fecha:d(0),   horas:3.5, nota:'Planta tipo piso 3'},
  {id:'r2', usuarioId:'u2',proyectoId:'p11',disciplinaId:'d02',area:'Cómputos',      fase:'Proyecto',     fecha:d(0),   horas:4.0},
  {id:'r3', usuarioId:'u3',proyectoId:'p11',disciplinaId:'d07',area:'Modelado',      fase:'Proyecto',     fecha:d(0),   horas:2.5},
  {id:'r4', usuarioId:'u1',proyectoId:'p11',disciplinaId:'d03',area:'Documentación', fase:'Proyecto',     fecha:d(-1),  horas:2.0},
  {id:'r5', usuarioId:'u2',proyectoId:'p11',disciplinaId:'d04',area:'Modelado',      fase:'Proyecto',     fecha:d(-1),  horas:1.5},
  {id:'r6', usuarioId:'u3',proyectoId:'p11',disciplinaId:'d01',area:'Documentación', fase:'Proyecto',     fecha:d(-1),  horas:3.0},
  {id:'r7', usuarioId:'u1',proyectoId:'p11',disciplinaId:'d01',area:'Modelado',      fase:'Proyecto',     fecha:d(-2),  horas:4.0},
  {id:'r8', usuarioId:'u2',proyectoId:'p11',disciplinaId:'d02',area:'Documentación', fase:'Proyecto',     fecha:d(-2),  horas:3.0},
  {id:'r9', usuarioId:'u3',proyectoId:'p10',disciplinaId:'d03',area:'Cómputos',      fase:'Construcción', fecha:d(-2),  horas:2.0},
  {id:'r10',usuarioId:'u1',proyectoId:'p10',disciplinaId:'d01',area:'Modelado',      fase:'Construcción', fecha:d(-3),  horas:5.0},
  {id:'r11',usuarioId:'u2',proyectoId:'p10',disciplinaId:'d03',area:'Cómputos',      fase:'Construcción', fecha:d(-3),  horas:3.5},
  {id:'r12',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d08',area:'Modelado',      fase:'Proyecto',     fecha:d(-3),  horas:2.5},
  {id:'r13',usuarioId:'u1',proyectoId:'p11',disciplinaId:'d08',area:'Modelado',      fase:'Proyecto',     fecha:d(-4),  horas:2.5},
  {id:'r14',usuarioId:'u2',proyectoId:'p11',disciplinaId:'d01',area:'Documentación', fase:'Proyecto',     fecha:d(-4),  horas:3.0},
  {id:'r15',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d09',area:'Modelado',      fase:'Proyecto',     fecha:d(-4),  horas:1.5},
  {id:'r16',usuarioId:'u1',proyectoId:'p11',disciplinaId:'d11',area:null,            fase:'Proyecto',     fecha:d(-5),  horas:1.5},
  {id:'r17',usuarioId:'u2',proyectoId:'p11',disciplinaId:'d12',area:null,            fase:'Proyecto',     fecha:d(-5),  horas:2.0},
  {id:'r18',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d01',area:'Modelado',      fase:'Proyecto',     fecha:d(-5),  horas:4.0},
  {id:'r19',usuarioId:'u1',proyectoId:'p11',disciplinaId:'d01',area:'Modelado',      fase:'Proyecto',     fecha:d(-6),  horas:3.0},
  {id:'r20',usuarioId:'u2',proyectoId:'p10',disciplinaId:'d02',area:'Cómputos',      fase:'Construcción', fecha:d(-6),  horas:2.5},
  {id:'r21',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d13',area:null,            fase:'Proyecto',     fecha:d(-6),  horas:2.0},
  {id:'r22',usuarioId:'u1',proyectoId:'p11',disciplinaId:'d07',area:'Documentación', fase:'Proyecto',     fecha:d(-7),  horas:3.5},
  {id:'r23',usuarioId:'u2',proyectoId:'p11',disciplinaId:'d03',area:'Modelado',      fase:'Proyecto',     fecha:d(-7),  horas:4.0},
  {id:'r24',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d02',area:'Cómputos',      fase:'Proyecto',     fecha:d(-7),  horas:3.0},
  {id:'r25',usuarioId:'u1',proyectoId:'p11',disciplinaId:'d02',area:'Cómputos',      fase:'Proyecto',     fecha:d(-8),  horas:2.5},
  {id:'r26',usuarioId:'u2',proyectoId:'p11',disciplinaId:'d09',area:'Modelado',      fase:'Proyecto',     fecha:d(-8),  horas:1.5},
  {id:'r27',usuarioId:'u3',proyectoId:'p11',disciplinaId:'d01',area:'Modelado',      fase:'Proyecto',     fecha:d(-8),  horas:3.5},
  {id:'r28',usuarioId:'u1',proyectoId:'p10',disciplinaId:'d01',area:'Modelado',      fase:'Construcción', fecha:d(-14), horas:4.0},
  {id:'r29',usuarioId:'u2',proyectoId:'p10',disciplinaId:'d02',area:'Documentación', fase:'Construcción', fecha:d(-14), horas:3.0},
  {id:'r30',usuarioId:'u1',proyectoId:'p10',disciplinaId:'d04',area:'Modelado',      fase:'Construcción', fecha:d(-21), horas:2.5},
  {id:'r31',usuarioId:'u3',proyectoId:'p10',disciplinaId:'d08',area:'Modelado',      fase:'Construcción', fecha:d(-21), horas:3.0},
  {id:'r32',usuarioId:'u2',proyectoId:'p10',disciplinaId:'d01',area:'Cómputos',      fase:'Construcción', fecha:d(-28), horas:5.0},
  {id:'r33',usuarioId:'u1',proyectoId:'p10',disciplinaId:'d03',area:'Documentación', fase:'Construcción', fecha:d(-28), horas:2.0},
]
