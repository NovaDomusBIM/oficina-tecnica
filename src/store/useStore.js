import { create } from 'zustand'
import { USUARIOS, PROYECTOS, DISCIPLINAS, REGISTROS, TIEMPO_LIBRE } from '../data/mock'
import {
  loginFirebase, logoutFirebase, onAuthChange,
  getCol, listenCol, addItem, setItem, updateItem, deleteItem, seedIfEmpty
} from '../services/firebase'
import { AREAS } from '../data/mock'
import { solapamientoAlmuerzo, fechaLocal } from '../utils'

// ── Persistencia del timer (sobrevive a refresh / deploy / cierre) ──────────
const TIMER_KEY = 'nd_timer_activo'
function guardarTimerLS(s) {
  try {
    if (s.timerActivo && s.timerInicio) {
      localStorage.setItem(TIMER_KEY, JSON.stringify({
        timerActivo: true, timerInicio: s.timerInicio,
        timerProyectoId: s.timerProyectoId, timerDisciplinaId: s.timerDisciplinaId,
        timerArea: s.timerArea, timerFase: s.timerFase, timerNota: s.timerNota,
        usuarioId: s.usuarioActual?.id || null,
      }))
    } else {
      localStorage.removeItem(TIMER_KEY)
    }
  } catch (e) { /* localStorage no disponible: no romper */ }
}
function leerTimerLS() {
  try {
    const raw = localStorage.getItem(TIMER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (e) { return null }
}

export const useStore = create((set, get) => ({
  // ── Estado ───────────────────────────────────────────────────────────────
  usuarios:     USUARIOS,
  proyectos:    PROYECTOS,
  disciplinas:  DISCIPLINAS,
  registros:    [],
  tiempoLibre:  TIEMPO_LIBRE,
  areas:        AREAS,
  usuarioActual: null,
  cargando:     true,
  _unsubs:      [],
  _escuchando:  false,   // evita duplicar los onSnapshot (login + onAuthStateChanged llaman los dos)

  // ── Auth ─────────────────────────────────────────────────────────────────
  initAuth: () => {
    const unsub = onAuthChange(async (firebaseUser) => {
      if (firebaseUser) {
        // Setear usuario básico INMEDIATAMENTE para que la navegación no espere Firestore.
        // rol 'usuario' por defecto (seguro): los admin ya están guardados así en Firestore
        // y su rol real se resuelve al cargar la colección abajo.
        const basicUser = {
          id: firebaseUser.uid,
          nombre: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          iniciales: firebaseUser.email.slice(0,2).toUpperCase(),
          email: firebaseUser.email,
          rol: 'usuario',
          color: '#5B9BD5'
        }
        set({ usuarioActual: basicUser, cargando: false })
        get().initListeners()

        // Cargar datos completos de Firestore en segundo plano
        try {
          let usuarios = await getCol('usuarios')
          if (!usuarios.length) {
            const { USUARIOS, PROYECTOS, DISCIPLINAS, TIEMPO_LIBRE, AREAS } = await import('../data/mock')
            await seedIfEmpty(DISCIPLINAS, PROYECTOS, USUARIOS, TIEMPO_LIBRE, AREAS)
            usuarios = await getCol('usuarios')
          }
          // Si no existe en Firestore, lo crea
          if (!usuarios.find(x => x.email === firebaseUser.email)) {
            await setItem('usuarios', basicUser.id, basicUser)
            usuarios = [...usuarios, basicUser]
          }
          const u = usuarios.find(x => x.email === firebaseUser.email) || basicUser
          set({ usuarioActual: u, usuarios })
          // Rehidratar timer activo si quedó uno corriendo (mismo usuario)
          const t = leerTimerLS()
          if (t && t.timerActivo && t.timerInicio && (!t.usuarioId || t.usuarioId === u.id)) {
            set({
              timerActivo: true, timerInicio: t.timerInicio,
              timerProyectoId: t.timerProyectoId, timerDisciplinaId: t.timerDisciplinaId,
              timerArea: t.timerArea, timerFase: t.timerFase, timerNota: t.timerNota,
            })
          }
        } catch(e) {
          console.error('Error cargando Firestore:', e)
          // Usuario ya logueado con basicUser, no bloqueamos
        }
      } else {
        get()._pararListeners()
        set({ usuarioActual: null, cargando: false, registros: [] })
      }
    })
    set(s => ({ _unsubs: [...s._unsubs, unsub] }))
  },

  login: async (email, pass) => {
    const cred = await loginFirebase(email, pass)
    // Setear usuario básico INMEDIATAMENTE — no esperar onAuthStateChanged
    const basicUser = {
      id: cred.user.uid,
      nombre: cred.user.displayName || email.split('@')[0],
      iniciales: email.slice(0,2).toUpperCase(),
      email: email,
      rol: 'usuario',
      color: '#5B9BD5'
    }
    set({ usuarioActual: basicUser, cargando: false })
    get().initListeners()
    // onAuthStateChanged igualmente va a cargar los datos completos de Firestore en segundo plano
  },

  logout: async () => {
    get()._pararListeners()
    set({ timerActivo: false, timerInicio: null, usuarioActual: null, registros: [] })
    await logoutFirebase()
  },

  // ── Listeners en tiempo real ──────────────────────────────────────────────
  initListeners: () => {
    if (get()._escuchando) return   // ya hay listeners: no duplicar
    const err = (col) => (e) => get().avisar(`No se pudo leer «${col}»: ${e?.message || e}`, 'error')
    const u1 = listenCol('registros',   data => set({ registros:   data.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')) }), err('registros'))
    const u2 = listenCol('proyectos',   data => set({ proyectos:   data }), err('proyectos'))
    const u3 = listenCol('disciplinas', data => set({ disciplinas: data }), err('disciplinas'))
    const u4 = listenCol('usuarios',    data => set({ usuarios:    data }), err('usuarios'))
    // Configuración (Tiempo libre y áreas). Antes se GUARDABA en config/ pero nunca se leía:
    // al recargar volvía lo del código y se perdían feriados, ausencias y la franja de almuerzo.
    const u5 = listenCol('config', docs => {
      const tl = docs.find(d => d.id === 'tiempoLibre'), ar = docs.find(d => d.id === 'areas')
      const cambios = { _configCargada: true }
      if (tl) {
        const { id, ...guardado } = tl
        cambios.tiempoLibre = {
          ...TIEMPO_LIBRE, ...guardado,
          // Feriados: manda lo guardado (lo que se ve en Tiempo libre, con sus altas y bajas). Del código
          // solo se suman los de años que lo guardado todavía no tiene (ej. cuando se cargue 2027).
          feriados: (() => {
            const g = Array.isArray(guardado.feriados) ? guardado.feriados : null
            if (!g) return TIEMPO_LIBRE.feriados || []
            const anios = new Set(g.map(f => String(f).slice(0, 4)))
            return [...new Set([...g, ...(TIEMPO_LIBRE.feriados || []).filter(f => !anios.has(String(f).slice(0, 4)))])].sort()
          })(),
        }
      }
      if (ar && Array.isArray(ar.lista) && ar.lista.length) cambios.areas = ar.lista
      set(cambios)
    }, err('config'))
    set({ _escuchando: true, _unsubsDatos: [u1, u2, u3, u4, u5] })
  },
  _unsubsDatos: [],
  _configCargada: false,
  _pararListeners: () => {
    get()._unsubsDatos.forEach(u => u && u())
    set({ _unsubsDatos: [], _escuchando: false })
  },

  // ── Timer ─────────────────────────────────────────────────────────────────
  timerActivo: false, timerInicio: null,
  timerProyectoId: null, timerDisciplinaId: null, timerArea: null, timerFase: null, timerNota: null,

  // Almuerzo: se descuenta UNA hora por día y por persona, se corte
  // o no el timer. Cómo se reparte:
  //  - cada tramo descuenta lo que pisa de la franja de almuerzo (13 a 14), hasta completar la hora;
  //  - al DETENER el timer después de la franja, si todavía no se descontó la hora entera
  //    (se almorzó a otra hora, o el timer estuvo parado al mediodía), lo que falta sale de ese tramo.
  // Un día corto que termina antes de la franja no descuenta. La carga manual no descuenta nunca.
  _guardarTimer: async ({ cierre = false } = {}) => {
    const { timerInicio, timerProyectoId, timerDisciplinaId, timerArea, timerFase, timerNota, usuarioActual, tiempoLibre, registros } = get()
    if (!timerInicio) return
    const fin = Date.now()
    const brutas = (fin - timerInicio) / 3600000
    const hoyStr = fechaLocal()
    const tope = +(usuarioActual?.almuerzoHoras ?? tiempoLibre?.almuerzoHoras ?? 1) || 0
    const yaDescontado = registros
      .filter(r => r.usuarioId === usuarioActual?.id && r.fecha === hoyStr)
      .reduce((a, r) => a + (+r.descuentoAlmuerzo || 0), 0)
    const falta = Math.max(0, tope - yaDescontado)
    let descuento = Math.min(solapamientoAlmuerzo(timerInicio, fin, tiempoLibre), falta)
    if (cierre && descuento < falta) {
      const [fh, fm] = (tiempoLibre?.almuerzoFin || '14:00').split(':').map(Number)
      const ahora = new Date(fin)
      const pasoElAlmuerzo = ahora.getHours() + ahora.getMinutes() / 60 >= fh + (fm || 0) / 60
      // solo si el tramo alcanza: nunca deja un registro en cero
      if (pasoElAlmuerzo && brutas - falta >= 0.25) descuento = falta
    }
    const horas = parseFloat(Math.max(0, brutas - descuento).toFixed(2))
    if (horas < 0.01) return
    await addItem('registros', {
      usuarioId: usuarioActual?.id, proyectoId: timerProyectoId,
      disciplinaId: timerDisciplinaId, area: timerArea, fase: timerFase,
      nota: timerNota || null, fecha: fechaLocal(), horas,
      horaInicio: timerInicio, horaFin: fin,
      descuentoAlmuerzo: descuento > 0 ? +descuento.toFixed(2) : 0,
    })
  },

  startTimer: (pId, dId, area, fase, nota) => {
    const { timerActivo, _guardarTimer } = get()
    if (timerActivo) get()._conAviso(_guardarTimer(), 'guardar el registro del timer')
    set({ timerActivo: true, timerInicio: Date.now(), timerProyectoId: pId, timerDisciplinaId: dId, timerArea: area, timerFase: fase, timerNota: nota || null })
    guardarTimerLS(get())
  },
  stopTimer: async () => {
    await get()._conAviso(get()._guardarTimer({ cierre: true }), 'guardar el registro del timer')
    set({ timerActivo: false, timerInicio: null, timerProyectoId: null, timerDisciplinaId: null, timerArea: null, timerFase: null, timerNota: null })
    guardarTimerLS(get())
  },
  cambiarTarea: async (pId, dId, area, fase, nota) => {
    await get()._conAviso(get()._guardarTimer(), 'guardar el registro del timer')
    set({ timerInicio: Date.now(), timerProyectoId: pId, timerDisciplinaId: dId, timerArea: area, timerFase: fase, timerNota: nota || null })
    guardarTimerLS(get())
  },
  editarNotaTimer: (nota) => { set({ timerNota: nota }); guardarTimerLS(get()) },

  ajustarInicioTimer: (horaStr) => {
    const [h,m] = horaStr.split(':').map(Number)
    const ahora = new Date()
    const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), h, m, 0)
    set({ timerInicio: inicio.getTime() })
    guardarTimerLS(get())
  },

  // ── CRUD registros ────────────────────────────────────────────────────────
  agregarRegistro:  (r)      => get()._conAviso(addItem('registros', r), 'guardar el registro'),
  editarRegistro:   (id, c)  => get()._conAviso(updateItem('registros', id, c), 'editar el registro'),
  eliminarRegistro: (id)     => get()._conAviso(deleteItem('registros', id), 'borrar el registro'),

  // ── CRUD proyectos ────────────────────────────────────────────────────────
  agregarProyecto: (p)      => get()._conAviso(addItem('proyectos', p), 'crear el proyecto'),
  editarProyecto:  (id, c)  => get()._conAviso(updateItem('proyectos', id, c), 'editar el proyecto'),

  // ── CRUD disciplinas ──────────────────────────────────────────────────────
  agregarDisciplina: (d)     => get()._conAviso(addItem('disciplinas', d), 'crear la disciplina'),
  editarDisciplina:  (id, c) => get()._conAviso(updateItem('disciplinas', id, c), 'editar la disciplina'),

  // ── Areas ─────────────────────────────────────────────────────────────────
  agregarArea:  (a) => set(s => { const areas=[...s.areas,a]; get()._conAviso(setItem('config','areas',{lista:areas}),'guardar las áreas'); return{areas} }),
  eliminarArea: (a) => set(s => { const areas=s.areas.filter(x=>x!==a); get()._conAviso(setItem('config','areas',{lista:areas}),'guardar las áreas'); return{areas} }),

  // ── Tiempo libre ──────────────────────────────────────────────────────────
  editarTiempoLibre:  (c)       => set(s => { const tl={...s.tiempoLibre,...c}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  agregarFeriado:     (f)       => set(s => { const tl={...s.tiempoLibre,feriados:[...s.tiempoLibre.feriados,f].sort()}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  eliminarFeriado:    (f)       => set(s => { const tl={...s.tiempoLibre,feriados:s.tiempoLibre.feriados.filter(x=>x!==f)}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  agregarDiaNoLab:    (f)       => set(s => { const tl={...s.tiempoLibre,diasNoLaborables:[...(s.tiempoLibre.diasNoLaborables||[]),f].sort()}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  eliminarDiaNoLab:   (f)       => set(s => { const tl={...s.tiempoLibre,diasNoLaborables:(s.tiempoLibre.diasNoLaborables||[]).filter(x=>x!==f)}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  agregarDiaEstudio:  (uid, f)  => set(s => { const prev=s.tiempoLibre.diasEstudioPorUsuario||{}; const tl={...s.tiempoLibre,diasEstudioPorUsuario:{...prev,[uid]:[...(prev[uid]||[]),f].sort()}}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),
  eliminarDiaEstudio: (uid, f)  => set(s => { const prev=s.tiempoLibre.diasEstudioPorUsuario||{}; const tl={...s.tiempoLibre,diasEstudioPorUsuario:{...prev,[uid]:(prev[uid]||[]).filter(d=>d!==f)}}; get()._conAviso(setItem('config','tiempoLibre',tl),'guardar tiempo libre'); return{tiempoLibre:tl} }),

  // ── Color usuario ─────────────────────────────────────────────────────────
  editarColorUsuario: (id, color) => {
    get()._conAviso(updateItem('usuarios', id, { color }), 'guardar el usuario')
    set(s => ({
      usuarios: s.usuarios.map(u => u.id===id ? {...u,color} : u),
      usuarioActual: s.usuarioActual?.id===id ? {...s.usuarioActual,color} : s.usuarioActual
    }))
  },

  editarHorarioUsuario: (id, horario) => {
    get()._conAviso(updateItem('usuarios', id, horario), 'guardar el usuario')
    set(s => ({
      usuarios: s.usuarios.map(u => u.id===id ? {...u,...horario} : u),
      usuarioActual: s.usuarioActual?.id===id ? {...s.usuarioActual,...horario} : s.usuarioActual
    }))
  },

  cambiarRolUsuario: (id, rol) => {
    get()._conAviso(updateItem('usuarios', id, { rol }), 'guardar el usuario')
    set(s => ({
      usuarios: s.usuarios.map(u => u.id===id ? {...u,rol} : u),
      usuarioActual: s.usuarioActual?.id===id ? {...s.usuarioActual,rol} : s.usuarioActual
    }))
  },

  // ── Diálogos propios (reemplazan alert/confirm nativos) ────────────────────
  _dialogo: null,   // { tipo:'confirmar'|'aviso', titulo, mensaje, textoOk, peligro, resolve }

  // confirmar({ titulo, mensaje, textoOk, peligro }) → Promise<boolean>
  confirmar: (opts) => new Promise(resolve => {
    set({ _dialogo: { tipo: 'confirmar', textoOk: 'Confirmar', ...opts, resolve } })
  }),

  // notificar(mensaje, titulo?) → Promise<void> (aviso con un solo botón)
  notificar: (mensaje, titulo = 'Aviso') => new Promise(resolve => {
    set({ _dialogo: { tipo: 'aviso', titulo, mensaje, resolve } })
  }),

  // Avisos breves que no frenan (errores de Firestore, "guardado"). tipo: 'info' | 'error'
  _avisos: [],
  avisar: (texto, tipo = 'info') => {
    const id = Date.now() + Math.random()
    // el mismo error repetido (ej. un lote que falla 50 veces) se muestra una sola vez
    if (get()._avisos.some(a => a.texto === texto)) return
    set(s => ({ _avisos: [...s._avisos, { id, texto, tipo }].slice(-4) }))
    setTimeout(() => set(s => ({ _avisos: s._avisos.filter(a => a.id !== id) })), tipo === 'error' ? 9000 : 3500)
  },
  // Envuelve una escritura suelta: si Firestore la rechaza, avisa en vez de tragarse el error.
  _conAviso: (promesa, que) => Promise.resolve(promesa).catch(e => {
    console.error(e)
    get().avisar(`No se pudo ${que}: ${e?.message || e}`, 'error')
    return null
  }),

  _cerrarDialogo: (resultado) => {
    const d = get()._dialogo
    set({ _dialogo: null })
    d?.resolve?.(resultado)
  },
}))
