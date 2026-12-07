# Laboratorio N.° 03 — Plan de Mantenimiento de Software

## I. Datos Informativos

| Campo | Detalle |
|---|---|
| Universidad | Universidad Privada de Tacna (UPT) |
| Facultad | Facultad de Ingeniería (EPIS) |
| Asignatura | Mantenimiento de Software |
| Unidad | Gestión del Mantenimiento de Software |
| Docente | Mag. Ricardo Eduardo Valcárcel Alvarado |
| Estudiante | Chávez Linares, Cesar Fabian |
| Código | 2019063854 |
| Rol en el proyecto | Mantenedor / Desarrollador Full-Stack |
| Proyecto | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| Duración | 4 horas académicas |
| Modalidad | Trabajo grupal aplicado al proyecto desarrollado durante el curso |
| Norma de referencia | ISO/IEC 14764 (Mantenimiento de software) e ISO/IEC 12207 (Procesos del ciclo de vida del software) |
| Fuente base de la guía | Capítulo 4 de UPS-CT005189: Herrera Caldas, V. A. (2015) |
| Fecha de elaboración | Noviembre 2026 |

> **Nota de autoría.** El desarrollo técnico (código, pruebas, infraestructura) del proyecto RespiCare es responsabilidad individual de Cesar Fabian Chávez Linares. Piero Alexander Paja de la Cruz (2020067576) participa como integrante del equipo en los entregables documentales del curso, sin intervención en la implementación, por lo que en este laboratorio se le referencia únicamente en roles de apoyo documental (ver Plantilla 7, Fase 1).

## II. Objetivo General

Elaborar el Plan de Mantenimiento de Software del proyecto RespiCare, aplicando las seis fases del proceso de mantenimiento de ISO/IEC 14764 sobre solicitudes de modificación (MR) reales, extraídas y verificadas directamente del historial de control de versiones del repositorio (`git log`), en vez de ejemplos ficticios.

### Objetivos específicos

1. Redactar las secciones preliminares del plan (introducción, alcance, propósito, documentos aplicables, definiciones).
2. Registrar y analizar MR de los cuatro tipos de mantenimiento (correctivo, adaptativo, perfectivo, preventivo) usando las Plantillas 1 a 7.
3. Identificar los componentes afectados por cada modificación y diseñar su plan de pruebas (Plantillas 8 y 9).
4. Validar el mantenimiento realizado mediante una revisión estructurada (Plantilla 10).
5. Planificar un escenario de migración (Plantillas 11 a 15).
6. Planificar el retiro del software a futuro (Plantilla 16).

## III. Marco de Referencia

### Fases del proceso de mantenimiento (ISO/IEC 14764)

| Fase | Nombre | Plantillas | Actividad |
|---|---|---|---|
| 1 | Proceso de implementación | Plantilla 1 | Actividad 5 |
| 2 | Análisis de modificaciones | Plantillas 2-7 | Actividades 6-7 |
| 3 | Implementación de la modificación | Plantillas 8-9 | Actividades 8-9 |
| 4 | Aceptación y revisión | Plantilla 10 | Actividad 10 |
| 5 | Migración | Plantillas 11-15 | Actividad 11 |
| 6 | Retiro | Plantilla 16 | Actividad 12 |

### Tipos de mantenimiento

| | Reactivo | Proactivo |
|---|---|---|
| **Corrección** | Correctivo — corrige errores ya detectados | Preventivo — corrige fallas latentes antes de que se manifiesten |
| **Mejora** | Adaptativo — adapta el sistema a un cambio del entorno externo o del requerimiento | Perfectivo — mejora el rendimiento o la mantenibilidad |

### Escala de prioridad (Pigoski)

| Prioridad | Criterio |
|---|---|
| 1 | Impide una actividad esencial o pone en peligro la seguridad |
| 2 | Afecta negativamente una actividad esencial, sin solución temporal |
| 3 | Afecta negativamente una actividad esencial, con solución temporal o es un inconveniente |
| 4 | Molesta al usuario, sin afectar actividades esenciales |
| 5 | Cualquier otro efecto |

### Metodología de este laboratorio

Las cinco solicitudes de modificación (MR-001 a MR-005) analizadas en este plan **no son ejemplos inventados**: corresponden a cinco commits reales del repositorio de RespiCare, verificados con `git log`/`git show` antes de redactar cada plantilla (hash, autor, fecha, archivos y diff exactos). Las Plantillas 1, 2, 3, 6, 7, 8 y 9 documentan hechos verificables del repositorio. Las Plantillas 4 y 5 (análisis de ≥3 opciones de solución, exigido por la Actividad 6 de la guía) sí son una reconstrucción pedagógica: en la realidad el mantenedor implementó directamente la solución documentada como "Opción 2" en cada caso; las opciones 1 y 3 son alternativas plausibles construidas para esta actividad, explícitamente marcadas como tales, y no se presentan como decisiones que realmente se debatieron en su momento. Por la misma razón de honestidad documental, las plantillas de las Fases 5 y 6 (migración y retiro) describen un escenario **planificado pero aún no ejecutado**: la migración de MongoDB a un replica set de 3 nodos es el siguiente paso pendiente del propio roadmap de escalabilidad del proyecto (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`), y el retiro proyecta un horizonte de 5 años sobre el mismo roadmap; ninguna de las dos se presenta como ya realizada.

## IV. Plan de Mantenimiento de Software del Proyecto RespiCare

### 4.1 Introducción

**Sistema:** RespiCare es una plataforma web (React/Next.js) y móvil (Capacitor + React, con módulos nativos BLE/Health Connect/HealthKit) para la detección temprana de enfermedades respiratorias en la región de Tacna. Combina un backend en Node.js/TypeScript/Express (`backend/`, puerto 3001), un servicio de inteligencia artificial en Python/FastAPI (`ai-​services/`, puerto 8000) que integra modelos de machine learning, reglas clínicas de emergencia y validación de coherencia médica, y una capa de persistencia en MongoDB 6.0 y Redis 7.

**Finalidad:** apoyar el diagnóstico temprano de enfermedades respiratorias, reduciendo el tiempo entre la aparición de síntomas y la atención médica, mediante pre-diagnóstico asistido por IA, validación médica humana y alertas de emergencia.

**Usuarios:** pacientes (reportan síntomas, consultan historial), médicos (validan pre-diagnósticos, atienden referidos y emergencias), administradores (gestionan usuarios, contenido educativo, reportes epidemiológicos e interoperabilidad institucional con MINSA/DIRESA).

**Entorno tecnológico de producción:** Vercel (SPA React) → Cloudflare Tunnel → Nginx (Alpine, reverse proxy) → Backend (Node.js/Express/TS) + AI Services (Python/FastAPI) → MongoDB 6.0 + Redis 7, desplegados con Docker Compose sobre una única VM (`docker-compose.vm.yml`).

**¿Por qué RespiCare necesita un plan de mantenimiento?** Al tratarse de un sistema de salud digital en producción activa, con usuarios reales (pacientes y médicos) y datos clínicos sensibles, todo cambio posterior a la entrega —corrección de errores, adaptación a nuevas versiones de dependencias (p. ej. React 19), mejoras de rendimiento u observabilidad, o actualizaciones preventivas de seguridad— debe seguir un proceso controlado y trazable. ISO/IEC 14764 define ese proceso en seis fases (sección III): implementación de la solicitud, análisis de la modificación, implementación del cambio, aceptación/revisión, migración y retiro. Aplicar estas fases a RespiCare reduce el riesgo de regresiones sobre flujos clínicos críticos (RF-004 motor de reglas de emergencia, RF-007 validación médica) y deja evidencia auditable de cada cambio, algo especialmente relevante en software de salud.

### 4.2 Alcance y Propósito

**4.2.1 Alcance.** Este plan cubre los componentes de software de RespiCare descritos en el `README.md` del repositorio. No cubre el hardware de los wearables de terceros (solo la capa de integración BLE/Health Connect/HealthKit) ni los sistemas institucionales externos (MINSA/DIRESA), de los que RespiCare es consumidor vía `institutionalIntegrationService`.

| Componente | Módulo | ¿Incluido? | Tipo(s) de mantenimiento aplicable |
|---|---|---|---|
| Backend (`backend/`) | API REST, controladores, servicios, modelos Mongoose | Sí | Correctivo, Adaptativo, Perfectivo, Preventivo |
| AI Services (`ai-​services/`) | Endpoints FastAPI, motor de reglas, validación de coherencia, SHAP | Sí | Correctivo, Adaptativo, Perfectivo, Preventivo |
| Web (`web/`) | Next.js/React, flujos de paciente/médico/admin, Cypress E2E | Sí | Correctivo, Adaptativo, Perfectivo, Preventivo |
| Mobile (`mobile/​medical-​app/`) | Capacitor/React, BLE, Health Connect, HealthKit | Sí | Correctivo, Adaptativo, Preventivo |
| Infraestructura (Docker Compose, Nginx, Cloudflare Tunnel) | Despliegue y orquestación | Sí | Perfectivo, Preventivo (Fase 5/6 de este plan) |
| Hardware de wearables de terceros | Sensores físicos | No | — (fuera de alcance; solo su capa de integración) |
| Plataformas institucionales (MINSA/DIRESA) | Sistemas externos | No | — (fuera de alcance; RespiCare solo las consume) |

**4.2.2 Propósito.** Establecer un procedimiento único y repetible para recibir, priorizar, analizar, implementar, validar, migrar y eventualmente retirar cambios sobre RespiCare, de manera que cualquier integrante del equipo de mantenimiento pueda ejecutar el proceso completo sin depender del conocimiento tácito del autor original del cambio.

### 4.3 Documentos Aplicables

| N° | Documento | Descripción | Responsable | Ubicación/enlace |
|---|---|---|---|---|
| 1 | Matriz de trazabilidad de requisitos | 14 requerimientos funcionales (RF-001 a RF-014) | Cesar Chávez | `Documentation/​trazabilidad/​Matriz_​Trazabilidad_​Respi​Care.​xlsx` |
| 2 | Plan de pruebas | Casos de prueba trazados a los RF, incluyendo evidencia de ejecución | Cesar Chávez | `Documentation/​laboratorios/​Lab02_​Plan_​de_​Pruebas_​Respi​Care.​md` |
| 3 | Diccionario de datos | Esquemas Mongoose del dominio clínico | Cesar Chávez | `backend/​src/​models/​` |
| 4 | Manual de usuario | Guías de uso web y móvil | Cesar Chávez | `docs/​manuals/​MANUAL_​USUARIO_​WEB.​md`, `docs/​manuals/​MANUAL_​USUARIO_​MOBILE.​md` |
| 5 | Manual técnico / arquitectura | Arquitectura limpia del backend y arquitectura de escalabilidad objetivo | Cesar Chávez | `docs/​backend/​CLEAN_​ARCHITECTURE.​md`, `docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md` |
| 6 | Catálogo de pruebas | ~272 archivos de prueba del repositorio | Cesar Chávez | `docs/​testing/​CATALOGO_​PRUEBAS.​md` |
| 7 | Repositorio de control de versiones | Historial completo de cambios (fuente de los MR de este plan) | Cesar Chávez | Repositorio Git, rama `fabian` |
| 8 | ISO/IEC 14764:2006 | Norma de mantenimiento de software | — | Norma internacional |
| 9 | ISO/IEC 12207:2008 | Procesos del ciclo de vida del software | — | Norma internacional |
| 10 | IEEE Std 610.12-1990 | Glosario estándar de terminología de ingeniería de software | — | Norma internacional |

### 4.4 Definiciones

| Término | Definición aplicada a RespiCare |
|---|---|
| MR (Solicitud de Modificación) | Petición formal de cambio sobre el sistema, registrada en la Plantilla 1 (p. ej., MR-002, el hueco de autorización en referidos) |
| Mantenimiento correctivo | Corrige un error ya detectado (p. ej., MR-001, MR-002) |
| Mantenimiento adaptativo | Adapta el sistema a un cambio del entorno externo (p. ej., MR-003, compatibilidad con React 19) |
| Mantenimiento preventivo | Corrige una falla latente antes de que se manifieste (p. ej., MR-005, 42 alertas de Dependabot) |
| Mantenimiento perfectivo | Mejora el rendimiento o la mantenibilidad sin corregir un error funcional (p. ej., MR-004, sample rate de Sentry) |
| Mantenibilidad | Facilidad con la que RespiCare puede modificarse; se favorece con capas separadas (controladores/servicios/modelos en backend, arquitectura limpia documentada en `docs/​backend/​CLEAN_​ARCHITECTURE.​md`) |
| Mantenedor | Rol responsable de recibir, analizar e implementar los MR; en este plan, Cesar Fabian Chávez Linares |
| PR (Informe de Problema) | Reporte de una falla observada que origina un MR; en RespiCare puede provenir de QA interno, auditoría de seguridad o una alerta automática (Dependabot) |
| Migración | Traslado de un elemento del sistema a un nuevo entorno de ejecución sin cambiar su función (Fase 5 de este plan: MongoDB standalone → replica set) |
| Retiro (baja) | Discontinuación controlada de un producto de software, con soporte residual planificado (Fase 6 de este plan) |

### 4.5 Fase 1 — Proceso de Implementación (Actividad 5)

#### Plantilla 1 — Solicitud de Modificación (MR)

| MR | Solicitante | Fecha recepción | Descripción del problema | Prioridad solicitante | Mantenedor | Prioridad final | Tipo de mantenimiento | Estado | Fecha análisis | Aprobado por |
|---|---|---|---|---|---|---|---|---|---|---|
| MR-001 | QA interno (autoevaluación de usabilidad web) | 2026-11-19 | El menú desplegable "Analítica/Clínica" del navbar no es clickeable en `/heatmap`: queda oculto detrás del encabezado de la página | 4 | Cesar Chávez | 4 | Correctivo | Aprobado e implementado | 2026-11-19 | Cesar Chávez |
| MR-002 | Auditoría interna de seguridad / revisión de código | 2026-10-30 | Un médico puede aceptar un referido ya asignado a otro médico vía `/accept`; además, `/complete` y `/cancel` invierten los argumentos y graban el ID de usuario en el campo de notas clínicas | 2 | Cesar Chávez | 2 | Correctivo | Aprobado e implementado | 2026-10-30 | Cesar Chávez |
| MR-003 | QA interno (error reportado en `/analytics`) | 2026-11-19 | Excepción `Cannot assign to read only property` al renderizar los gráficos de `/analytics` tras actualizar a React 19 | 2 | Cesar Chávez | 2 | Adaptativo | Aprobado e implementado | 2026-11-19 | Cesar Chávez |
| MR-004 | DevOps / monitoreo de infraestructura | 2026-11-07 | Sentry traza el 100 % de las transacciones (incluida cada consulta a MongoDB) fuera de producción, con riesgo de saturación y consumo excesivo de cuota | 4 | Cesar Chávez | 4 | Perfectivo | Aprobado e implementado | 2026-11-07 | Cesar Chávez |
| MR-005 | Alerta automática de Dependabot (GitHub) | 2026-11-07 | 42 alertas de seguridad en dependencias transitivas (`minimatch`, `glob`, `systeminformation`, `node-forge`, `follow-redirects`, `svgo`, `postcss-selector-parser`) y `pylint` desactualizado en `ai-​services` | 3 | Cesar Chávez | 3 | Preventivo | Aprobado e implementado | 2026-11-07 | Cesar Chávez |

### 4.6 Fase 2 — Análisis de Modificaciones (Actividades 6-7)

#### Plantilla 2 — Registro del Historial del MR

| ID MR | Fecha de recepción | Fecha de análisis | Estado del MR | Documentos afectados |
|---|---|---|---|---|
| MR-001 | 2026-11-19 | 2026-11-19 | Cerrado | `web/​src/​components/​Navbar.​js`, `web/​src/​components/​Navbar.​css` |
| MR-002 | 2026-10-30 | 2026-10-30 | Cerrado | `backend/​src/​routes/​referral​Routes.​ts`, `backend/​src/​services/​referral​Service.​ts`, `backend/​src/​models/​Referral.​ts`, `backend/​tests/​integration/​referrals.​integration.​test.​ts` |
| MR-003 | 2026-11-19 | 2026-11-19 | Cerrado | `web/​package.​json`, `web/​package-​lock.​json` |
| MR-004 | 2026-11-07 | 2026-11-07 | Cerrado | `backend/​src/​utils/​sentry.​ts`, `backend/.​env.​example` |
| MR-005 | 2026-11-07 | 2026-11-07 | Cerrado | `backend/​package.​json`, `web/​package.​json`, `mobile/​medical-​app/​package.​json`, `ai-​services/​requirements-​lint.​txt` |

#### Plantilla 3 — Registro de Pruebas del MR (reproducción de la falla)

| ID prueba | ID MR | Responsable | Objetivo | Resultado obtenido |
|---|---|---|---|---|
| PRB-001 | MR-001 | Cesar Chávez | Reproducir el menú no clickeable en `/heatmap` con el navbar en `position: sticky` | Falla reproducida: `.navbar` crea su propio stacking context y atrapa el dropdown, que queda detrás del header de la página |
| PRB-002 | MR-002 | Cesar Chávez | Reproducir que un médico B puede aceptar un referido ya asignado al médico A, y que `complete`/`cancel` invierten los argumentos | Falla reproducida en `backend/​tests/​integration/​referrals.​integration.​test.​ts` antes del fix |
| PRB-003 | MR-003 | Cesar Chávez | Reproducir el crash de React 19 al cargar `/analytics` | Falla reproducida: `recharts` y `@reduxjs/toolkit` resuelven versiones distintas de `immer`, y dos instancias mutan el mismo Fiber tree |
| PRB-004 | MR-004 | Cesar Chávez | Reproducir el volumen de transacciones de Sentry en un entorno no-productivo con `tracesSampleRate=1.0` | Falla reproducida: cada consulta a MongoDB se traza individualmente, generando un volumen excesivo de transacciones |
| PRB-005 | MR-005 | Cesar Chávez | Reproducir las 42 alertas reportadas por Dependabot en `backend`, `web`, `mobile/​medical-​app` y `ai-​services` | Falla reproducida: 42 alertas confirmadas sobre dependencias transitivas |

#### Plantilla 4 — Registro de Opciones

> Las columnas Extensión/Impacto/Riesgo se describen cualitativamente aquí y se puntúan 1 (más favorable) a 5 (menos favorable) en la matriz comparativa de la sección 4.7 (Actividad 7). La opción 2 es, en los cinco casos, la que realmente se implementó.

**MR-001 — Requerimiento de la organización:** restaurar la interacción del menú sin introducir regresiones visuales en otras páginas.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Subir el `z-index` del menú y de los headers de página a un valor arbitrariamente alto | Baja (solo CSS) | Medio: no corrige la causa raíz, abre una "guerra de z-index" con futuros stacking contexts | Medio |
| 2 (elegida) | Portal del menú a `document.body` con `createPortal`, comparando su posición en la raíz del DOM | Baja (un componente) | Bajo: corrige la causa raíz (stacking context anidado) | Bajo |
| 3 | Quitar `position: sticky` del navbar | Media (afecta a todas las páginas) | Alto: regresión de UX, el navbar deja de quedar fijo al hacer scroll | Alto |

**MR-002 — Requerimiento de la organización:** cerrar el hueco de autorización sin romper los endpoints de referidos existentes.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Corregir solo el chequeo de reasignación en `/accept`, sin filtrar `/pending/list` ni `/overdue/list` por médico | Baja | Bajo esfuerzo, pero deja expuesta la fuga de datos clínicos entre médicos en los listados | Medio (vulnerabilidad residual) |
| 2 (elegida) | Cerrar las 3 fugas (accept, pending/list, overdue/list) y corregir el orden de argumentos en complete/cancel | Media | Alto: cierra la vulnerabilidad completa y corrige la pérdida silenciosa de notas clínicas | Bajo |
| 3 | Reescribir primero un middleware de autorización genérico y reutilizable para todos los recursos clínicos | Alta (refactor amplio) | Alto, pero retrasa la corrección de una vulnerabilidad activa | Alto |

**MR-003 — Requerimiento de la organización:** mantener la actualización a React 19 sin degradar `/analytics`.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Revertir React a la versión 18.x | Media (downgrade de una dependencia núcleo) | Alto: se pierden las mejoras/soporte de React 19 en toda la aplicación | Alto |
| 2 (elegida) | Forzar una única versión de `immer` (11.2.9) compartida entre `recharts` y `@reduxjs/toolkit` vía `npm overrides` | Baja (`package.json`) | Bajo: corrige la causa raíz (dos instancias de immer mutando el mismo Fiber tree) | Bajo |
| 3 | Reemplazar `recharts` por otra librería de gráficos sin dependencia de `immer` | Alta (reescribir todos los componentes de `/analytics`) | Alto, pero desproporcionado para el problema puntual | Alto |

**MR-004 — Requerimiento de la organización:** mantener observabilidad de Sentry sin saturar el backend fuera de producción.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Desactivar por completo la integración de Mongo en Sentry fuera de producción | Baja | Medio: se pierde visibilidad de queries lentas en desarrollo/staging | Medio |
| 2 (elegida) | Parametrizar `tracesSampleRate`/`profilesSampleRate` vía variable de entorno con default seguro 0.1 en todos los entornos | Baja | Bajo: mantiene observabilidad configurable sin saturar | Bajo |
| 3 | Deshabilitar Sentry por completo fuera de producción | Baja | Alto: se pierde la captura de errores en staging, donde históricamente se detectan regresiones antes de producción | Medio |

**MR-005 — Requerimiento de la organización:** resolver las 42 alertas sin romper el toolchain de `react-scripts` (EOL).

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Actualizar directamente las versiones mayores de `webpack-dev-server`/`webpack-dev-middleware`/`ajv` | Alta | Alto riesgo de romper el dev server de `react-scripts` (ya EOL, sin soporte de versiones nuevas) | Alto |
| 2 (elegida) | `npm overrides` para forzar versiones parcheadas de las dependencias transitivas, sin tocar las mayores de `react-scripts`; bump de `pylint` 3.0.3→4.0.9 en `ai-​services` | Media (3 proyectos) | Bajo: resuelve las 42 alertas sin romper el toolchain | Bajo |
| 3 | Migrar `web` de `react-scripts` a Vite para eliminar de raíz la cadena de dependencias vulnerables | Alta | Alto, fuera de alcance de una corrección preventiva puntual | Alto |

#### Plantilla 5 — Registro de Asignación de Recursos

*(Costo estimado a una tarifa interna referencial de S/ 25/hora-persona.)*

| ID MR | ID Opción | N° Personas | N° Horas | Costo | Observación |
|---|---|---|---|---|---|
| MR-001 | 1 | 1 | 1 | S/ 25 | Riesgo de regresión futura por acumulación de z-index |
| MR-001 | 2 | 1 | 2 | S/ 50 | Opción elegida |
| MR-001 | 3 | 1 | 3 | S/ 75 | Requiere revalidar UX de scroll en todas las páginas |
| MR-002 | 1 | 1 | 2 | S/ 50 | Deja vulnerabilidad residual, no recomendable |
| MR-002 | 2 | 1 | 3 | S/ 75 | Opción elegida |
| MR-002 | 3 | 1 | 8 | S/ 200 | Refactor amplio, fuera de la urgencia del MR |
| MR-003 | 1 | 1 | 4 | S/ 100 | Pérdida de beneficios de React 19 |
| MR-003 | 2 | 1 | 1 | S/ 25 | Opción elegida |
| MR-003 | 3 | 1 | 16 | S/ 400 | Reescritura de todos los gráficos de analytics |
| MR-004 | 1 | 1 | 1 | S/ 25 | Pierde visibilidad de queries lentas |
| MR-004 | 2 | 1 | 1 | S/ 25 | Opción elegida |
| MR-004 | 3 | 1 | 1 | S/ 25 | Pierde captura de errores en staging |
| MR-005 | 1 | 1 | 6 | S/ 150 | Alto riesgo sobre el dev server EOL |
| MR-005 | 2 | 1 | 3 | S/ 75 | Opción elegida |
| MR-005 | 3 | 1 | 24 | S/ 600 | Migración de build tool, fuera de alcance |

### 4.7 Selección de la Mejor Opción (Actividad 7)

**Matriz comparativa** (Costo/Riesgo/Tiempo puntuados 1 = más favorable a 5 = menos favorable; menor suma = mejor candidata):

| MR | Opción | Costo | Riesgo | Tiempo | Total |
|---|---|---|---|---|---|
| MR-001 | 1 | 1 | 3 | 1 | 5 |
| MR-001 | **2** | 1 | 1 | 2 | **4** |
| MR-001 | 3 | 2 | 4 | 2 | 8 |
| MR-002 | 1 | 1 | 4 | 1 | 6 |
| MR-002 | **2** | 2 | 1 | 2 | **5** |
| MR-002 | 3 | 4 | 4 | 5 | 13 |
| MR-003 | 1 | 3 | 4 | 2 | 9 |
| MR-003 | **2** | 1 | 1 | 1 | **3** |
| MR-003 | 3 | 5 | 4 | 5 | 14 |
| MR-004 | 1 | 1 | 2 | 1 | 4 |
| MR-004 | **2** | 1 | 1 | 1 | **3** |
| MR-004 | 3 | 1 | 3 | 1 | 5 |
| MR-005 | 1 | 3 | 5 | 3 | 11 |
| MR-005 | **2** | 2 | 1 | 2 | **5** |
| MR-005 | 3 | 5 | 5 | 5 | 15 |

En los cinco MR, la Opción 2 obtiene el total más bajo y coincide con la solución realmente implementada en el repositorio — justificación técnica consistente, no una coincidencia forzada: en cada caso corrige la causa raíz identificada en la Plantilla 3 con el menor costo y riesgo.

#### Plantilla 6 — Registro del Análisis de la Solicitud de Modificación

| ID MR | Descripción de la solución | Estado del MR | Motivo del rechazo | Responsable del análisis |
|---|---|---|---|---|
| MR-001 | Portal del dropdown a `document.body` vía `createPortal` | Aprobado | — | Cesar Chávez |
| MR-002 | Verificación de reasignación en `/accept`, filtrado por médico en listados, corrección de orden de argumentos en complete/cancel | Aprobado | — | Cesar Chávez |
| MR-003 | `npm override` fijando `immer` 11.2.9 para `@reduxjs/toolkit` | Aprobado | — | Cesar Chávez |
| MR-004 | `tracesSampleRate`/`profilesSampleRate` parametrizados vía env var, default 0.1 | Aprobado | — | Cesar Chávez |
| MR-005 | `npm overrides` sobre dependencias transitivas vulnerables + bump de `pylint` | Aprobado | — | Cesar Chávez |

#### Plantilla 7 — Registro del Equipo de Trabajo

| Detalle del mantenimiento | Nombre y apellido | Rol | Observación |
|---|---|---|---|
| Implementación de las 5 correcciones (MR-001 a MR-005) | Cesar Fabian Chávez Linares | Mantenedor / Desarrollador Full-Stack | Autor de los 5 commits verificados en el repositorio |
| Documentación del plan de mantenimiento | Piero Alexander Paja de la Cruz (2020067576) | Apoyo documental | No participa en la implementación técnica; su rol en el equipo es exclusivamente documental, por acuerdo registrado en `Documentation/​actas/​Acta_​Reunion_​4.​docx` |

### 4.8 Fase 3 — Implementación de la Modificación (Actividades 8-9)

#### Plantilla 8 — Listado de los Elementos a Modificar

| N° | Elemento a ser modificado | Capa de la arquitectura | Descripción de la modificación | Responsable | Duración |
|---|---|---|---|---|---|
| 1 | `web/​src/​components/​Navbar.​js` (MR-001) | Presentación (UI web) | Importar `createPortal` y renderizar `.nav-dropdown-menu` en `document.body`; agregar `menuRef` para no cerrar el menú al clickear sus opciones | Cesar Chávez | 1.5 h |
| 2 | `web/​src/​components/​Navbar.​css` (MR-001) | Presentación (estilos) | Ajustar las reglas de posicionamiento del menú ya portado | Cesar Chávez | 0.5 h |
| 3 | `backend/​src/​routes/​referral​Routes.​ts` (MR-002) | Lógica de negocio (rutas/autorización) | Separar el chequeo "asignado a mí" del de `manage_all_referrals`; agregar verificación de reasignación; corregir el orden de argumentos en complete/cancel | Cesar Chávez | 2 h |
| 4 | `backend/​src/​services/​referral​Service.​ts` (MR-002) | Lógica de negocio (servicios) | Agregar parámetro opcional `doctorId` a `getPendingReferrals`/`getOverdueReferrals` | Cesar Chávez | 0.5 h |
| 5 | `backend/​src/​models/​Referral.​ts` (MR-002) | Datos (modelo Mongoose) | Ajustar `findPending`/`findOverdue` para filtrar por `doctorId` | Cesar Chávez | 1 h |
| 6 | `backend/​tests/​integration/​referrals.​integration.​test.​ts` (MR-002) | Pruebas (integración) | Agregar casos que cubren los 3 huecos de autorización cerrados | Cesar Chávez | 2 h |
| 7 | `web/​package.​json` (MR-003) | Dependencias (build) | Agregar `overrides` forzando `immer` 11.2.9 para `@reduxjs/toolkit` | Cesar Chávez | 0.5 h |
| 8 | `backend/​src/​utils/​sentry.​ts` (MR-004) | Infraestructura / observabilidad | Parametrizar `tracesSampleRate`/`profilesSampleRate` vía env var, default 0.1 | Cesar Chávez | 0.5 h |
| 9 | `backend/.​env.​example` (MR-004) | Configuración | Documentar `SENTRY_TRACES_SAMPLE_RATE`/`SENTRY_PROFILES_SAMPLE_RATE` | Cesar Chávez | 0.2 h |
| 10 | `backend/​package.​json`, `web/​package.​json`, `mobile/​medical-​app/​package.​json` (overrides, MR-005) | Dependencias | Forzar versiones parcheadas de `minimatch`, `glob`, `systeminformation`, `node-forge`, `follow-redirects`, `svgo`, `postcss-selector-parser` | Cesar Chávez | 3 h |
| 11 | `ai-​services/​requirements-​lint.​txt` (MR-005) | Dependencias (Python) | Bump `pylint` 3.0.3 → 4.0.9 | Cesar Chávez | 0.3 h |

#### Plantilla 9 — Registro de Pruebas sobre el Sistema Modificado

| ID MR | Tipo de prueba | Elemento a probar | Precondición | Datos de entrada | Resultados esperados | Resultados obtenidos |
|---|---|---|---|---|---|---|
| MR-001 | Funcional, Visual, Accesibilidad | `NavDropdown` en `/heatmap` | Usuario autenticado rol doctor/admin | Click en botón "Clínica"/"Analítica" | El menú se muestra sobre el header de la página y sus opciones son clickeables | OK — `web/​src/​components/​__tests__/​Navbar.​test.​js`, `Navbar.​enhanced.​test.​js`, `web/​src/​tests/​visual/​navbar.​visual.​test.​js`, `web/​src/​tests/​accessibility/​navbar.​accessibility.​test.​js` en verde |
| MR-002 | Unitaria, Integración, Aceptación (E2E) | `POST /referrals/:id/accept`, `GET /referrals/pending/list`, `GET /referrals/overdue/list`, `POST /referrals/:id/complete`, `POST /referrals/:id/cancel` | 2 médicos con tokens válidos, un referido asignado al médico A | Médico B intenta aceptar/leer el referido de A; médico A completa/cancela con notas | 403 para médico B en accept y listados filtrados por médico; notas guardadas correctamente en `clinicalNotes` | OK — `backend/​tests/​integration/​referrals.​integration.​test.​ts`, `backend/​tests/​unit/​services/​referral​Service.​test.​ts`, `backend/​tests/​unit/​models/​Referral.​test.​ts`, `backend/​tests/​e2e/​referrals.​e2e.​test.​ts` en verde |
| MR-003 | Funcional, Aceptación (E2E) | Página `/analytics` y sus gráficos (recharts) | React 19 instalado, usuario autenticado rol admin/doctor | Navegar a `/analytics` | Los gráficos renderizan sin la excepción `Cannot assign to read only property` | OK — `web/​cypress/​e2e/​analytics.​cy.​js` pasa sin errores de consola tras fijar `immer` 11.2.9 |
| MR-004 | Verificación de configuración / observabilidad | Inicialización de Sentry (`initSentry`) | `SENTRY_ENABLED=true`, entorno ≠ producción, sin override explícito | Tráfico normal de consultas a MongoDB | `tracesSampleRate` efectivo ≤ 0.1 salvo override explícito | OK — `parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE \|\| '0.1')` en `backend/​src/​utils/​sentry.​ts` cae a 0.1 sin override |
| MR-005 | Instalación / compilación (no funcional) | Instalación de dependencias en `backend`, `web`, `mobile/​medical-​app`, `ai-​services` | Lockfiles actualizados con los `overrides` | `npm ci` / `pip install` en los 4 proyectos | Instalación y build exitosos, 0 alertas remanentes en las dependencias cubiertas | OK — los 4 proyectos compilan/instalan correctamente (confirmado en el commit `044a783e`), 42 alertas resueltas |

### 4.9 Fase 4 — Aceptación y Revisión (Actividad 10)

> **Adaptación metodológica.** La guía de laboratorio pide que dos grupos intercambien proyectos para validar el mantenimiento el uno al otro. El desarrollo técnico de RespiCare es individual (ver nota de autoría, sección I), por lo que no existe un segundo equipo de desarrollo con quien intercambiar el proyecto. Se adapta la actividad a una revisión por rol separado: el mismo mantenedor (Cesar Chávez), actuando explícitamente como "equipo revisor" independiente de su rol como "equipo desarrollador", re-ejecuta la evidencia de prueba de cada MR (Plantilla 9) y evalúa los cuatro criterios pedidos por la guía. Esta limitación se documenta aquí de forma explícita en vez de simularse como una validación cruzada real.

#### Plantilla 10 — Registro de Pruebas de Aprobación

| ID MR | Elemento a probar | Resultados esperados | Resultados obtenidos | Estado | Observaciones |
|---|---|---|---|---|---|
| MR-001 | `NavDropdown` en `/heatmap` | Menú clickeable sobre el header de la página | Confirmado — ver Plantilla 9 | Aprobado | Funcionamiento correcto, cumple el requerimiento, evidencia de prueba y documentación actualizadas |
| MR-002 | Endpoints de `/referrals` (accept, pending/list, overdue/list, complete, cancel) | 403 para médico no autorizado; notas clínicas correctamente guardadas | Confirmado — ver Plantilla 9 | Aprobado | Cierra una vulnerabilidad de autorización sobre datos clínicos; evidencia en 4 suites de prueba |
| MR-003 | Página `/analytics` | Gráficos renderizan sin crash en React 19 | Confirmado — ver Plantilla 9 | Aprobado | Evidencia en Cypress (`analytics.​cy.​js`) |
| MR-004 | Inicialización de Sentry | `tracesSampleRate` ≤ 0.1 por defecto | Confirmado — ver Plantilla 9 | Aprobado | Cambio de configuración, sin regresión funcional |
| MR-005 | Instalación de dependencias en los 4 proyectos | Build/instalación exitosos, 0 alertas remanentes | Confirmado — ver Plantilla 9 | Aprobado | Verificado en el propio commit (`044a783e`) |

### 4.10 Fase 5 — Migración (Actividad 11)

**Escenario:** RespiCare ejecuta hoy MongoDB como un único contenedor `mongo:6.0` (`respicare-mongodb`, servicio `mongo` en `docker-compose.vm.yml`), sin réplicas ni failover automático. El propio roadmap de escalabilidad del proyecto (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`, "Fase 6: Base de Datos", semana 8-9 del roadmap) define como siguiente paso migrar esa instancia a un *replica set* de 3 nodos (`respicare-rs`: 1 Primary + 2 Secondary), con lecturas pesadas de analítica/reportes dirigidas a los secundarios (`readPreference: secondaryPreferred`). Este plan documenta esa migración **tal como está planificada, sin haberse ejecutado aún en producción** (ver nota de metodología, sección III).

#### Plantilla 11 — Listado de los Elementos a Migrar

| N° | Elemento a migrar (origen) | Descripción del elemento origen | Elemento destino | Descripción del elemento destino | Responsable |
|---|---|---|---|---|---|
| 1 | Contenedor `respicare-mongodb` (`mongo:6.0`, `docker-compose.vm.yml`) | Instancia MongoDB standalone, punto único de fallo, sin failover | Replica Set `respicare-rs` (1 Primary + 2 Secondary) | Alta disponibilidad (99.9 %+), lecturas distribuidas, failover automático | Cesar Chávez |
| 2 | Colección `medicalhistories` en instancia única | Lecturas y escrituras concentradas en un solo nodo | Misma colección con `readPreference: secondaryPreferred` para analítica/reportes | Descarga de lecturas pesadas (dashboards, reportes epidemiológicos) hacia los secundarios | Cesar Chávez |
| 3 | `MONGO_URI` apuntando a un host único | Cadena de conexión simple `mongodb://host:27017/respicare` | `MONGO_URI` con `replicaSet=respicare-rs` y múltiples seeds | Backend y ai-services deben reconectar con awareness de replica set | Cesar Chávez |

#### Plantilla 12 — Listado de Herramientas

| N° | Nombre | Tipo | Descripción | Elemento | Responsable |
|---|---|---|---|---|---|
| 1 | `mongodump` / `mongorestore` | CLI de respaldo y restauración | Exportar la base `respicare` completa antes de iniciar la migración | Elemento 1 | Cesar Chávez |
| 2 | `mongosh` + `rs.initiate()` | Shell de administración | Inicializar el replica set y agregar los 2 nodos secundarios | Elemento 1 | Cesar Chávez |
| 3 | Docker Compose (nuevos servicios `mongo-secondary-1`/`2`) | Orquestación de contenedores | Levantar los contenedores adicionales en `docker-compose.vm.yml` | Elemento 1 | Cesar Chávez |
| 4 | Suite de pruebas de integración existente | Pruebas automatizadas | Verificar que backend y ai-services siguen leyendo/escribiendo correctamente tras el cambio de cadena de conexión | Elemento 3 | Cesar Chávez |

#### Plantilla 13 — Conversión de Datos

**Elemento a migrar:** colección `medicalhistories` (mayor volumen de escritura según `backend/​src/​models/`; el mismo procedimiento aplica a `wearabledata` y `symptomreports`).

| Bloque | Código | Tablas | Columnas | Tipo de dato | Descripción |
|---|---|---|---|---|---|
| ORIGEN | MH-ORIG | `medicalhistories` (instancia standalone) | `patientId`, `symptoms`, `diagnosis`, `createdAt` | ObjectId / String / Array / Date | Documento sin distribución; un solo nodo responde todas las lecturas y escrituras |
| DESTINO | MH-DEST | `medicalhistories` (replica set `respicare-rs`) | Mismas columnas, mismo esquema de documento | Idéntico al origen | El esquema no cambia; solo cambia la topología de replicación. Las lecturas de reportes/analítica se dirigen a los secundarios vía `readPreference` |

#### Plantilla 14 — Registro de la Verificación de la Migración

| Elemento migrado | Resultado esperado | Resultado obtenido | Aprobado | Fecha |
|---|---|---|---|---|
| Replica Set `respicare-rs` inicializado | 3 nodos en estado `PRIMARY`/`SECONDARY` saludable | Pendiente de ejecución — migración planificada, aún no ejecutada sobre el entorno de producción actual | — | Por definir (Fase 6 del roadmap, semana 8-9) |
| Lecturas de `medicalhistories` desde secundarios | Backend/ai-services leen reportes sin afectar al Primary | Pendiente de ejecución | — | Por definir |
| Reconexión de backend/ai-services con `replicaSet=respicare-rs` | Cero downtime perceptible para pacientes/médicos | Pendiente de ejecución | — | Por definir |

#### Plantilla 15 — Registro del Soporte del Antiguo Entorno

| Bloque | Elemento | Tipo de soporte | Descripción | Observación |
|---|---|---|---|---|
| Elementos migrados | Instancia standalone `respicare-mongodb` | Paralelo | Se mantiene corriendo como respaldo de lectura durante la ventana de transición, sincronizada manualmente hasta confirmar estabilidad del replica set | Apagar solo tras un período sin incidentes |
| Elementos no migrados | Redis (`respicare-redis`, caché/sesiones) | Sin cambios | No forma parte de esta migración | Candidato a Redis Cluster en una fase posterior del roadmap (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`, "Estrategias de Caching") |

### 4.10bis Fase 6 — Retiro del Software (Actividad 12)

**Escenario (horizonte de 5 años, ~2031):** el despliegue monolítico actual sobre una única VM (`docker-compose.vm.yml`, Nginx como reverse proxy único, Cloudflare Tunnel) es reemplazado por la arquitectura de microservicios en Kubernetes ya documentada como objetivo en `docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md` (Auth/Clinical/ML/Analytics/Notification/Integration Services detrás de un API Gateway Kong, con Istio como service mesh y RabbitMQ como cola de mensajes).

**Motivos del retiro:** el monolito en una sola VM no escala horizontalmente por servicio (todo compite por los mismos recursos), no aísla fallos (un servicio caído puede degradar a los demás) y dificulta el despliegue independiente de los módulos de IA (que requieren GPU) frente a los módulos transaccionales (que no). El análisis de costos de mantener el monolito vs. migrar a microservicios ya está desarrollado en el propio roadmap del proyecto.

**Cronograma propuesto:**

| Actividad | Responsable | Inicio | Fin |
|---|---|---|---|
| Análisis de requerimientos e impacto del retiro | Cesar Chávez | 2031-01 | 2031-02 |
| Notificación del intento a los usuarios (pacientes, médicos, DIRESA/MINSA) | Cesar Chávez | 2031-02 | 2031-02 |
| Capacitación en el software sustituto (arquitectura de microservicios) | Cesar Chávez | 2031-03 | 2031-04 |
| Migración/transición de datos | Cesar Chávez | 2031-04 | 2031-06 |
| Archivado de software, documentación y datos | Cesar Chávez | 2031-06 | 2031-07 |
| Notificación de finalización | Cesar Chávez | 2031-07 | 2031-07 |

#### Plantilla 16 — Registro de Retiro del Producto de Software

| Elemento | Tipo de soporte residual | Descripción de soporte residual | Impacto | Responsable | Tiempo |
|---|---|---|---|---|---|
| `docker-compose.vm.yml` (despliegue monolítico en VM única) | Limitado (solo lectura / rollback de emergencia) | Se mantiene archivado en el repositorio (tag pre-retiro) por 6 meses tras el corte, sin nuevas features | Alto (es el despliegue productivo actual) | Cesar Chávez | 6 meses |
| Nginx como reverse proxy único | Reemplazado por Kong API Gateway | La configuración de Nginx se archiva como referencia histórica | Medio | Cesar Chávez | 1 mes |
| Replica Set `respicare-rs` (resultado de la Fase 5 de este mismo plan) | Reemplazado por la estrategia de sharding (>10M documentos) | Se conserva como respaldo de lectura durante la transición al clúster shardeado | Alto | Cesar Chávez | 3 meses |

## V. Informe Final

### Consolidación

| N° | Sección del informe | Numeración en el plan | Actividades origen |
|---|---|---|---|
| 1 | Introducción | 4.1 | Actividad 1 |
| 2 | Alcance y Propósito | 4.2 | Actividad 2 |
| 3 | Documentos Aplicables | 4.3 | Actividad 3 |
| 4 | Definiciones | 4.4 | Actividad 4 |
| 5 | Fase 1 — Implementación | 4.5 | Actividad 5 |
| 6 | Fase 2 — Análisis de Modificaciones | 4.6-4.7 | Actividades 6-7 |
| 7 | Fase 3 — Implementación de la Modificación | 4.8 | Actividades 8-9 |
| 8 | Fase 4 — Aceptación y Revisión | 4.9 | Actividad 10 |
| 9 | Fase 5 — Migración | 4.10 | Actividad 11 |
| 10 | Fase 6 — Retiro del Software | 4.10bis | Actividad 12 |

### Conclusiones

- **¿Qué aportó este plan a la mantenibilidad de RespiCare?** Evidenció que las cinco modificaciones reales analizadas ya siguen, de hecho, buenas prácticas de mantenimiento (corrección de causa raíz, overrides de dependencias en vez de reescrituras, cobertura de prueba por capa), y deja ese proceso formalizado y trazable para el resto del equipo.
- **¿Qué dificultades surgieron al aplicar las fases?** La Fase 2 (análisis con ≥3 opciones) exigió reconstruir alternativas que no se evaluaron formalmente en el momento real del fix; y la Fase 4 (validación entre grupos) no pudo ejecutarse como un intercambio real por tratarse de un desarrollo individual, por lo que se adaptó a una revisión por rol separado (sección 4.9).
- **¿Qué diferencias existieron entre los tipos de mantenimiento?** Los correctivos (MR-001, MR-002) partieron de una falla ya observada y reproducible; el adaptativo (MR-003) fue forzado por un cambio de versión mayor de una dependencia externa (React 19) fuera del control del equipo; el perfectivo (MR-004) no corrigió un error funcional sino un riesgo de saturación de observabilidad; el preventivo (MR-005) se originó en una alerta automatizada (Dependabot) antes de que la vulnerabilidad fuera explotada.
- **Mejoras recomendadas para futuras intervenciones:** registrar los MR en una herramienta de seguimiento (en vez de solo el historial de Git) para no tener que reconstruir fechas/prioridades retroactivamente; y, al evaluar opciones de solución, documentar las alternativas descartadas en el propio Pull Request, no solo mentalmente, para que la Plantilla 4 no deba reconstruirse después.

### Lista de verificación de entregables

| Actividad | Entregable | Plantillas | Cumplido |
|---|---|---|---|
| 1 | Introducción y descripción del sistema | — | ✅ |
| 2 | Alcance y propósito | — | ✅ |
| 3 | Documentos aplicables | — | ✅ |
| 4 | Definiciones | — | ✅ |
| 5 | 5 solicitudes de modificación (2 correctivas, 1 adaptativa, 1 perfectiva, 1 preventiva) | Plantilla 1 | ✅ |
| 6 | Análisis de las 5 solicitudes | Plantillas 2, 3, 4, 5 | ✅ |
| 7 | Justificación de la mejor opción + aprobación + equipo | Plantillas 6, 7 | ✅ |
| 8 | Componentes afectados por MR | Plantilla 8 | ✅ |
| 9 | Plan de pruebas por MR | Plantilla 9 | ✅ |
| 10 | Validación del mantenimiento | Plantilla 10 | ✅ |
| 11 | Plan de migración | Plantillas 11, 12, 13, 14, 15 | ✅ |
| 12 | Plan de retiro + cronograma | Plantilla 16 | ✅ |
| Final | Informe final con conclusiones | — | ✅ |

### Criterios de evaluación (propuesta, 20 puntos)

| Criterio | Puntos |
|---|---|
| Secciones 4.1-4.4: coherencia con el proyecto real | 3 |
| Fases 1-2: MR completos y análisis de 3 opciones | 4 |
| Fase 3: componentes afectados y pruebas | 3 |
| Fase 4: validación (o su adaptación justificada) | 3 |
| Fase 5: escenario de migración realista | 3 |
| Fase 6: plan de retiro y cronograma | 2 |
| Informe final y conclusiones | 2 |
| **Total** | **20** |

## Referencias

- Herrera Caldas, V. A. (2015). *Capítulo 4: Plan de Mantenimiento de Software* (Tesis UPS-CT005189).
- ISO/IEC 14764:2006 — Software Engineering — Software Life Cycle Processes — Maintenance.
- ISO/IEC 12207:2008 — Systems and Software Engineering — Software Life Cycle Processes.
- IEEE Std 610.12-1990 — IEEE Standard Glossary of Software Engineering Terminology.
- Commits del repositorio RespiCare (rama `fabian`): `7dadee1d`, `77e3af9c`, `05a1f99a`, `557d99aa`, `044a783e`.
