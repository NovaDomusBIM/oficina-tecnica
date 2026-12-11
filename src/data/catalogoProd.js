// Catálogo de rubros y subrubros de ejemplo para una oficina técnica de obra.
// Sirve como seed inicial. Se puede ampliar desde la app (colección ndprod_catalogo).

export const RUBROS = [
  { cod: '00-MUN', nombre: 'Municipal',       id: 'MUN' },
  { cod: '01-ARQ', nombre: 'Arquitectura',    id: 'ARQ' },
  { cod: '02-EST', nombre: 'Estructura',      id: 'EST' },
  { cod: '03-SAN', nombre: 'Sanitaria',       id: 'SAN' },
  { cod: '04-GAS', nombre: 'Gas',             id: 'GAS' },
  { cod: '05-INC', nombre: 'Incendio',        id: 'INC' },
  { cod: '06-ELE', nombre: 'Eléctrica',       id: 'ELE' },
  { cod: '07-CMA', nombre: 'Climatización',   id: 'CMA' },
  { cod: '08-VEN', nombre: 'Ventilaciones',   id: 'VEN' },
  { cod: '09-MOB', nombre: 'Mobiliario',      id: 'MOB' },
  { cod: '10-COM', nombre: 'Comercial',       id: 'COM' },
  { cod: '11-DL',  nombre: 'Detalle Locales', id: 'DL'  },
]

// Subrubros por rubro: { descripción, código corto }
export const SUBRUBROS = {
  '00-MUN': [
    { desc: 'PLANO ARQUITECTURA', cod: 'ARQ' },
    { desc: 'PLANO ESTRUCTURA',   cod: 'EST' },
    { desc: 'INCENDIO',           cod: 'INC' },
    { desc: 'ELECTRICIDAD',       cod: 'ELE' },
    { desc: 'SANITARIAS',         cod: 'SAN' },
    { desc: 'ASCENSORES',         cod: 'ASC' },
  ],
  '01-ARQ': [
    { desc: 'PLANTAS ARQUITECTURA', cod: 'PA' },
    { desc: 'PLANTA COMERCIAL',     cod: 'PC' },
    { desc: 'VISTAS',               cod: 'VI' },
    { desc: 'CORTES',               cod: 'CO' },
    { desc: 'REPLANTEO GENERAL',    cod: 'RG' },
    { desc: 'REPLANTEO MAMPOSTERIA',cod: 'RM' },
    { desc: 'REPLANTEO MOCHETAS',   cod: 'MO' },
    { desc: 'CIELORRASOS',          cod: 'CI' },
    { desc: 'CONTRAPISOS Y CARPETAS',cod:'CC' },
    { desc: 'PLANTA DE TERMINACIONES',cod:'PT' },
    { desc: 'PLANILLA DE LOCALES',  cod: 'PL' },
    { desc: 'DETALLES CONSTRUCTIVOS',cod:'DC' },
    { desc: 'DETALLES DE LOCALES',  cod: 'DL' },
    { desc: 'CERRAMIENTOS',         cod: 'CE' },
    { desc: 'HERRERIAS',            cod: 'HE' },
    { desc: 'SOLADOS',              cod: 'SO' },
    { desc: 'BANQUINAS',            cod: 'BQ' },
  ],
  '02-EST': [
    { desc: 'MEMORIA DE CÁLCULO',       cod: 'MC' },
    { desc: 'REPLANTEO',                cod: 'RE' },
    { desc: 'PLANILLA DOBLADO ARMADURAS',cod:'DA' },
    { desc: 'COMPLEMENTARIO ESTRUCTURA',cod:'CE' },
    { desc: 'DETALLES ESTRUCTURA',      cod: 'DE' },
  ],
  '03-SAN': [
    { desc: 'DESAGUES',           cod: 'DE' },
    { desc: 'ALIMENTACION DE AGUA',cod:'AG' },
    { desc: 'DETALLES SANITARIOS',cod: 'DT' },
  ],
  '04-GAS': [
    { desc: 'TENDIDO DE GAS', cod: 'GS' },
  ],
  '05-INC': [
    { desc: 'INSTALACION INCENDIO', cod: 'IN' },
  ],
  '06-ELE': [
    { desc: 'REPLANTEO DE PLANTA',         cod: 'RP' },
    { desc: 'FUERZA MOTRIZ',               cod: 'FM' },
    { desc: 'ILUMINACION Y TOMACORRIENTES',cod:'IT' },
    { desc: 'CORRIENTES DEBILES',          cod: 'CD' },
    { desc: 'TABLERO',                     cod: 'TA' },
    { desc: 'PLANILLA DE CARGAS',          cod: 'PC' },
  ],
  '07-CMA': [
    { desc: 'AIRES ACONDICIONADOS', cod: 'AA' },
  ],
  '08-VEN': [
    { desc: 'VENTILACIONES NATURALES PLANTAS', cod: 'NP' },
    { desc: 'VENTILACIONES MECANICAS PLANTAS', cod: 'MP' },
    { desc: 'VENTILACIONES MECANICAS DETALLES',cod:'MD' },
  ],
  '09-MOB': [
    { desc: 'PLACARD INTERIOR', cod: 'PI' },
    { desc: 'PLACARD FRENTE',   cod: 'PF' },
    { desc: 'MESADA COCINA',    cod: 'MC' },
    { desc: 'MESADA VANITORY',  cod: 'MV' },
    { desc: 'MUEBLE COCINA',    cod: 'MUC' },
    { desc: 'MUEBLE VANITORY',  cod: 'VA' },
  ],
  '10-COM': [
    { desc: 'PLANTAS COMERCIALES', cod: 'PC' },
  ],
  '11-DL': [
    { desc: 'DETALLE LOCAL INSTALACION SANITARIA', cod: 'DLS' },
    { desc: 'DETALLE LOCAL INSTALACION ELECTRICA', cod: 'DLE' },
    { desc: 'DETALLE LOCAL COLOCACION',            cod: 'DLC' },
  ],
}

// Listas auxiliares
export const STATUS_PLANO = [
  'No Realizado', 'En Elaboracion', 'Terminado a Revisar', 'Terminado y Aprobado', 'Superado',
]

// Texto automático de emisión según número de revisión
const ORDINALES = ['INICIAL', 'PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA', 'DÉCIMA']
export function textoEmision(rev) {
  const n = parseInt(rev)
  if (isNaN(n)) return 'EMISION INICIAL'
  if (n === 0) return 'EMISION INICIAL'
  if (n < ORDINALES.length) return `${ORDINALES[n]} EMISION`
  return `EMISION REV. ${rev}`
}

export const ESTADO_IMPRESION = [
  'IMPRESO A ENTREGAR', 'IMPRESO VIGENTE', 'SUPERADO A RETIRAR', 'SUPERADO ARCHIVADO',
]

export const PERSONAS_SEED = [
  { iniciales: 'A.P', nombre: 'Ana Pérez' },
  { iniciales: 'B.D', nombre: 'Bruno Díaz' },
  { iniciales: 'C.G', nombre: 'Carla Gómez' },
]

// Horas planificadas de ejemplo (inventadas), para probar "Planificación vs Avance".
// Estructura: area -> { disciplina(rubroId): horas }
export const SEED_PLAN_EJEMPLO = {
  Modelado: { ARQ: 120, EST: 80, SAN: 160, ELE: 100, CMA: 60, INC: 40 },
  Documentacion: { ARQ: 240, EST: 120, SAN: 100, ELE: 120, CMA: 60, MOB: 80, DL: 120 },
  Computos: { ARQ: 40, EST: 40, SAN: 40, ELE: 40, CMA: 40 },
}

// Nombres completos de los sistemas de Avance BIM (para mostrar junto al código)
export const NOMBRES_SISTEMA = {
  ARQ: 'Arquitectura',
  EST: 'Estructura',
  SAN: 'Sanitaria',
  AFC: 'Alimentacion de Agua',
  GAS: 'Gas',
  INC: 'Incendio',
  ELE: 'Electrica',
  CMA: 'Climatizacion',
  VEN: 'Ventilaciones',
  MOB: 'Mobiliario',
  BTE: 'Bandejas / Tendidos',
  FPT: 'Fuerza / Proteccion Termica',
}

// ── CÓMPUTOS POR RUBRO (desde V6.53) ─────────────────────────────────────
// Escalera de estados de un rubro del índice CPO. 'na' no cuenta en el %.
export const ESTADOS_COMPUTO = [
  { id: 'sin',        label: 'Sin empezar',       pct: 0 },
  { id: 'modelado',   label: 'Modelado / en carga', pct: 40 },
  { id: 'exportado',  label: 'Exportado al CPO',  pct: 70 },
  { id: 'controlado', label: 'Controlado',        pct: 100 },
  { id: 'na',         label: 'No aplica',         pct: null },
]
// Estado de presupuesto de un rubro = status de la hoja PO (OK/EST/COMP/PEND). 'na' no cuenta.
export const ESTADOS_PRESUPUESTO = [
  { id: 'pend', label: 'PEND · sin precio',  pct: 0 },
  { id: 'est',  label: 'EST · estimado',     pct: 50 },
  { id: 'comp', label: 'COMP · por compras', pct: 75 },
  { id: 'ok',   label: 'OK · cotizado',      pct: 100 },
  { id: 'na',   label: 'No aplica',          pct: null },
]
// Especialidades del índice CPO (nombre corto para agrupar)
export const ESPECIALIDADES_CPO = {
  '10': 'Terreno', '11': 'Permisos y estudios', '12': 'Proyecto y dirección', '13': 'Seguridad e higiene',
  '14': 'Servicios, tasas e impuestos', '15': 'Vigilancia y serenería', '16': 'Ayuda de gremio', '20': 'Demolición',
  '48': 'Herrería', '49': 'Picado revoques', '50': 'Hormigón', '51': 'Mampostería', '52': 'Sanitario',
  '53': 'Electricidad, telefonía y TV', '54': 'Climatización', '55': 'Contrapisos y carpetas', '56': 'Revoques',
  '57': 'Yesería', '58': 'Pisos de cemento', '59': 'Pisos y revestimientos cerámicos', '60': 'Pisos de madera',
  '61': 'Amoblamientos', '62': 'Pinturas y revoques plásticos', '63': 'Equipamiento / terminaciones',
  '64': 'Muros exteriores', '65': 'Techados', '66': 'Ascensores', '67': 'Ventilación mecánica y natural',
  '90': 'Paisajismo', '95': 'Limpieza final de obra',
}
// Rubros de cómputo de ejemplo (código del índice, descripción, origen BIM / MANO / STD).
// Cada oficina carga los suyos; esta lista solo sirve para empezar o para probar.
export const SEED_COMPUTOS_EJEMPLO = [
  ['1101','Estudio de suelos',''],
  ['1103','Planos municipales',''],
  ['1301','Seguridad e higiene','MANO'],
  ['2001','Demolición','MANO'],
  ['5001','Hormigón armado','BIM'],
  ['5002','Hierro','BIM'],
  ['5101','Mampostería de ladrillo','BIM'],
  ['5102','Tabiques de placa de yeso','BIM'],
  ['5201','Instalación sanitaria','BIM'],
  ['5202','Artefactos sanitarios','STD'],
  ['5301','Instalación eléctrica','BIM'],
  ['5401','Climatización','MANO'],
  ['5501','Contrapisos y carpetas','BIM'],
  ['5601','Revoques','BIM'],
  ['5701','Yesería','BIM'],
  ['5901','Pisos y revestimientos cerámicos','BIM'],
  ['6201','Pinturas','BIM'],
  ['6301','Carpinterías','STD'],
  ['6501','Techados','BIM'],
  ['6601','Ascensores','MANO'],
  ['9501','Limpieza final de obra','MANO'],
].map(([rubro, descripcion, origen]) => ({ rubro, descripcion, origen }))
