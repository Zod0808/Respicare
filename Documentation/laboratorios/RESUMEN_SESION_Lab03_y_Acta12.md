# Resumen de sesión — Plan de Mantenimiento de Software (Lab03) + Acta 12

Fecha de la sesión: 2026-11-07 a 2026-11-28 (ver commits/actas para fechas exactas).

## Qué se pidió

1. Leer `~/Downloads/Guia de Laboratorio - Mantenimiento de SW.pdf` y aplicarla al proyecto RespiCare.
2. Convertir el resultado a Word para enviarlo.
3. Generar el "acta" de la reunión en la que se hizo ese trabajo, siguiendo el formato de las actas anteriores.
4. (Este archivo) Resumen de todo lo anterior para recordar el contexto después de apagar la PC.

## Qué se entregó

### 1. `Documentation/laboratorios/Lab03_Plan_Mantenimiento_Software_RespiCare.md` (+ `.docx` + `.pdf`)

Plan de Mantenimiento de Software completo basado en **ISO/IEC 14764** (6 fases, 16 "Plantillas"), siguiendo la guía de laboratorio y la tesis UPS-CT005189 (Herrera Caldas, 2015) como fuente metodológica.

- **Grounding real**: en vez de inventar ejemplos, se usaron **5 Solicitudes de Modificación (MR) reales**, cada una basada en un commit real del repo:
  - MR-001 — `7dadee1d` — fix stacking context del navbar (correctivo)
  - MR-002 — `77e3af9c` — brechas de autorización + bug de argumentos invertidos en referidos (correctivo)
  - MR-003 — `05a1f99a` — dedupe de `immer` para evitar crash de React 19 en `/analytics` (correctivo)
  - MR-004 — `557d99aa` — sample rate de Sentry parametrizable (perfectivo)
  - MR-005 — `044a783e` — 42 alertas de Dependabot resueltas vía overrides npm + bump de pylint (perfectivo)
- **Las 16 Plantillas** se completaron para esas 5 MR a lo largo de las 6 fases (Implementación → Análisis de Modificaciones → Implementación de la Modificación → Aceptación y Revisión → Migración → Retiro).
- **Honestidad metodológica explícita** (convención ya establecida en el proyecto: nunca fabricar evidencia):
  - El análisis de "3 opciones de solución por MR" (Plantilla 4) es una reconstrucción pedagógica declarada como tal — las correcciones reales no tuvieron 3 opciones documentadas; se marcó siempre como "elegida" la opción que coincide con el fix real.
  - La Fase 4 (Aceptación y Revisión) se adaptó: revisión por rol separado en vez de intercambio entre grupos, porque el desarrollo es individual (Cesar implementador, Piero apoyo documental).
  - Las Fases 5 y 6 (Migración/Retiro) son escenarios **"planificado, aún no ejecutado"**, basados en documentación real existente: `docker-compose.vm.yml` (MongoDB standalone actual) y `docs/architecture/SCALABILITY_ARCHITECTURE.md` (roadmap real: replica set "respicare-rs" de 3 nodos, y arquitectura de microservicios/Kubernetes a 5 años).
- Se aprovechó para corregir de paso el nombre del docente desactualizado en `Lab02_Plan_de_Pruebas_RespiCare.md` → **Mag. Ricardo Eduardo Valcárcel Alvarado** (instrucción permanente guardada en memoria: aplica a todos los documentos).

### 2. Conversión a Word/PDF

- Generado con `pandoc` usando `Lab02_...docx` como `--reference-doc` (para heredar el estilo).
- Se detectaron y corrigieron dos defectos propios de la conversión antes de entregar:
  - **Imágenes huérfanas**: pandoc arrastró 8 imágenes no usadas del documento de referencia → se borraron del `.docx` (archivos de media + relaciones + content-types) y se revalidó.
  - **Tablas ilegibles en modo retrato**: varias Plantillas tienen 9–11 columnas; se cambió la orientación de página a **horizontal (landscape)** editando `<w:sectPr>` en el XML, lo que mejoró mucho la legibilidad.
- Resultado final: `Lab03_Plan_Mantenimiento_Software_RespiCare.docx` (32 KB) y `.pdf` (30 páginas), ambos validados.

### 3. `Documentation/actas/Acta_Reunion_12.docx`

Nueva acta siguiendo exactamente la estructura de las 11 anteriores (tabla Proyecto/Lugar/Fecha/Líder/Participantes, Agenda, Desarrollo de la Agenda en 4 "Puntos", Explicación y compromisos por punto, Calificación de Miembros, Aprobación con firmas).

- Fecha: **28/11/2026** (continuando la cadencia semanal desde la Acta 11, 21/11/2026).
- Contenido: documenta la elaboración del Plan de Mantenimiento (los 3 puntos de arriba) y la conversión a Word/PDF.
- Calificación de Miembros: Cesar = 20, Piero = 20 (igual que en actas anteriores).
- Firmas (imágenes embebidas de Cesar y Piero) se mantuvieron sin cambios, copiadas de la Acta 11.
- Es **solo `.docx`**, sin PDF — así son todas las actas anteriores (1 al 11), no se generó PDF porque no es el patrón del proyecto para este tipo de documento.

## Pendientes / cosas a tener en cuenta

- `Acta_Reunion_9.docx` no existe en el directorio `Documentation/actas/` — no se investigó por qué (no era parte de esta tarea).
- El Lab03 documenta explícitamente que **24 de los 28+ casos de prueba del catálogo** y otras partes del ciclo de mantenimiento quedan pendientes de iteraciones futuras (no es un defecto, es una limitación reconocida del alcance de este laboratorio).
- Las Fases 5/6 (migración a replica set, retiro a microservicios) son **planes, no ejecutados**. Si en el futuro se ejecutan de verdad, el documento debería actualizarse con evidencia real en vez del escenario proyectado.
- No se verificó con el usuario si la fecha 28/11/2026 de la Acta 12 es exactamente la fecha real de la reunión (se infirió por la cadencia semanal de actas previas).

## Dónde está todo

```
Documentation/laboratorios/Lab03_Plan_Mantenimiento_Software_RespiCare.md
Documentation/laboratorios/Lab03_Plan_Mantenimiento_Software_RespiCare.docx
Documentation/laboratorios/Lab03_Plan_Mantenimiento_Software_RespiCare.pdf
Documentation/actas/Acta_Reunion_12.docx
Documentation/laboratorios/RESUMEN_SESION_Lab03_y_Acta12.md   <- este archivo
```
