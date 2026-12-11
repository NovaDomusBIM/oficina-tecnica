# Oficina Técnica

[![CI](https://github.com/NovaDomusBIM/oficina-tecnica/actions/workflows/ci.yml/badge.svg)](https://github.com/NovaDomusBIM/oficina-tecnica/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

App web para la **oficina técnica de una constructora o un estudio de arquitectura**: registra las horas del equipo y sigue la producción BIM de cada obra (planos, revisiones, impresiones, avance, cómputos y planificación).

[English version](README.md)

## Qué hace

**Horas**
- Timer por obra, disciplina y área (modelado, documentación, cómputos), con descuento de almuerzo.
- Historial, calendario con feriados y días no laborables, métricas de horas por m² y comparación entre obras.
- Reportes y vistas ejecutivas armables, con exportación a PDF y Excel.

**Producción BIM**
- Registro de planos con código `obra-rubro-subrubro-número` (por ejemplo `10-ARQ-PA-05`), revisiones y estado de emisión. Los rubros y subrubros se editan desde la pantalla **Maestro**.
- Carga de una carpeta de PDFs publicados: detecta revisiones nuevas y arma el lote para actualizar el registro.
- Control de impresiones (qué se imprimió, quién lo recibió, qué está vigente).
- Avance de modelado y documentación por sistema, cómputos y presupuesto por rubro.
- Planificación de tareas a 4 semanas, planificación contra horas reales, restricciones e informe mensual.

**Usuarios**: administrador, usuario y visor.

## Probarla sin instalar nada de Firebase

```bash
npm ci
npm run demo
```

Abre la app con una base en memoria y datos inventados. Abajo hay una barra para verla como cada rol. Nada de lo que cargues se guarda.

## Instalarla

Ver [docs/instalacion.md](docs/instalacion.md). En resumen: un proyecto de Firebase (Firestore y Authentication), un archivo `.env.local` con su configuración, las reglas de `firestore.rules` con los emails de la oficina, y un hosting estático (por ejemplo Vercel).

## Desarrollo

```bash
npm run dev          # app real (necesita .env.local)
npm run demo         # app con datos inventados
npm test             # pruebas de la carga de publicados
npm run build        # build de producción en dist/
```

Cómo está armada: [docs/arquitectura.md](docs/arquitectura.md).

Stack: React 18, Vite, Zustand, React Router, Firebase (Firestore y Auth), Recharts, react-grid-layout, jsPDF y SheetJS.

## Licencia

[MIT](LICENSE).
