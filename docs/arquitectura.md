# Arquitectura

[English version](architecture.md)

App de una sola página (React + Vite) que habla directo con Firebase. No hay servidor propio.

## Carpetas

| Carpeta | Qué tiene |
|---|---|
| `src/app` | Rutas y layout general |
| `src/features` | Una carpeta por pantalla: timer, historial, calendario, métricas, comparador, reportes, reportes ejecutivos, proyectos, perfil, auth y `prod` (producción BIM) |
| `src/store` | Estado con Zustand: `useStore` (horas, usuarios, obras) y `useProdStore` (planos, impresiones, avance, cómputos, plan) |
| `src/services/firebase.js` | Lectura y escritura en Firestore |
| `src/data` | Datos de ejemplo (`mock.js`) y catálogos de producción (`catalogoProd.js`: rubros, subrubros, personas y semillas de ejemplo) |
| `src/utils/publicados.js` | Lógica pura de la carga de PDFs publicados, con sus pruebas en `test/` |
| `demo/` | Entrada de la demo: reemplaza Firebase por una base en memoria (`test/stub-firebase.js`) |

## Datos en Firestore

- Horas: `registros`, `usuarios`, `proyectos`, `disciplinas`, `areas`, `config`, `tiempoLibre`, `vistas_ejecutivas`.
- Producción BIM: colecciones con prefijo `ndprod_` (planos, impresiones, avance, cómputos, plan, tareas y restricciones).

Las reglas (`firestore.rules`) dejan leer y escribir solo a las cuentas de la lista `cuentas()`. Los permisos por rol (administrador, usuario, visor) los aplica la interfaz.

## Pruebas

`npm test` corre las pruebas de la carga de publicados. La CI de GitHub (`.github/workflows/ci.yml`) instala, prueba y compila la app y la demo en cada push.
