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
| Fecha de elaboración | Diciembre 2026 (v2 — replanificado) |

> **Nota de autoría.** El desarrollo técnico (código, pruebas, infraestructura) del proyecto RespiCare es responsabilidad individual de Cesar Fabian Chávez Linares. Piero Alexander Paja de la Cruz (2020067576) participa como integrante del equipo en los entregables documentales del curso, sin intervención en la implementación, por lo que en este laboratorio se le referencia únicamente en roles de apoyo documental (ver Plantilla 7, Fase 1).

> **Nota de versión.** La primera versión de este plan documentó cinco modificaciones **ya ejecutadas** (commits ya mergeados en el repositorio), lo que el docente observó correctamente como un informe de mantenimiento ya realizado, no como un *plan*. Esta versión lo corrige: los cinco MR siguientes son problemas reales y verificables del sistema en producción, pero **deliberadamente no implementados todavía** — se planifica su análisis, diseño de solución y cronograma de ejecución proyectado para 2027, replicando el mismo tratamiento que este plan ya daba a las Fases 5 y 6 (migración y retiro), que desde el inicio se documentaron como escenarios planificados y no ejecutados.

> **Nota de actualización (14 de diciembre de 2026).** El 12 de diciembre de 2026 —un día después de la fecha de elaboración de este plan— se integró en la rama principal el reporte a Sentry (`captureMessage`) descrito en la Opción 2 (recomendada) de MR-001 y MR-002 (commit `02821b1a`, "fix(backend): reportar a Sentry fallos silenciosos de auditoría y alertas de wearable"), adelantándose al cronograma proyectado (Plantilla 8: Q2 y Q1 de 2027, respectivamente). Esto cierra la pérdida silenciosa de trazabilidad de ambos MR: el fallo ya no queda solo en el log local, sino que se reporta a Sentry. La cola de reintento sobre Redis/BullMQ, también parte de la Opción 2, **no** se incluyó en ese commit y sigue pendiente, por lo que el estado de MR-001 y MR-002 se registra como **"Implementado parcialmente"** en las plantillas siguientes, no como "Implementado". MR-003, MR-004 y MR-005 no cambian de estado: siguen pendientes, planificados para 2027.

## II. Objetivo General

Elaborar el Plan de Mantenimiento de Software del proyecto RespiCare, aplicando las seis fases del proceso de mantenimiento de ISO/IEC 14764 sobre solicitudes de modificación (MR) reales y **aún no resueltas**, identificadas mediante auditoría técnica del sistema en producción (`npm audit`, revisión de código, roadmap de escalabilidad del propio proyecto) y proyectadas para su implementación durante 2027, en vez de documentar mantenimiento ya ejecutado.

### Objetivos específicos

1. Redactar las secciones preliminares del plan (introducción, alcance, propósito, documentos aplicables, definiciones).
2. Registrar y analizar MR de los cuatro tipos de mantenimiento (correctivo, adaptativo, perfectivo, preventivo) usando las Plantillas 1 a 7.
3. Identificar los componentes afectados por cada modificación y diseñar su plan de pruebas (Plantillas 8 y 9).
4. Planificar la validación del mantenimiento una vez ejecutado (Plantilla 10).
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

### Factores clave del mantenimiento

La priorización Pigoski (tabla anterior) depende de cinco factores que, en el caso concreto de RespiCare, se pueden verificar directamente contra el repositorio en vez de asumirse en abstracto:

| Factor | Qué mide | Evidencia en RespiCare |
|---|---|---|
| Calidad y cobertura de pruebas | Qué tan seguro es modificar el código sin introducir regresiones | 272 archivos de prueba (Jest/Pytest/Cypress) y CI que ejecuta la suite en cada PR; reduce el riesgo de las Fases 2-3, pero no sustituye la verificación manual de los MR-001 a MR-005 |
| Deuda técnica y dependencias | Vulnerabilidades y versiones desactualizadas que generan mantenimiento correctivo/preventivo no planificado | Hallazgos reales de `npm audit` en `web/` (MR-003, `react-scripts`) y `backend/` (MR-004, `mongoose`/`mongodb`) |
| Código ya escrito pero no integrado del todo | Trabajo de mantenimiento iniciado y no cerrado, que aumenta el riesgo de divergencia entre ramas | `backend/src/middleware/institutionalAuth.ts` (MR-001) y `backend/src/services/wearableAlertService.ts` (MR-002): el reporte a Sentry ya se mergeó a la rama principal el 2026-12-12 (commit `02821b1a`); la cola de reintento sobre Redis/BullMQ, también parte de la Opción 2 recomendada, sigue sin integrarse |
| Documentación de arquitectura y roadmap | Qué tan predecible es la Fase de implementación (Actividad 5-9) frente a cambios de infraestructura ya anticipados | Roadmap de escalabilidad documentado en `docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`, que define los próximos pasos de mantenimiento adaptativo/perfectivo |
| Disponibilidad y continuidad del mantenedor | Riesgo de que el conocimiento del sistema dependa de una sola persona (bus factor) | Rol único de Mantenedor en este plan (Piero Paja de la Cruz); mitigado parcialmente por la documentación de las Plantillas 2-7, que deja registro reproducible del análisis de cada MR |

Estos factores no reemplazan la escala de prioridad Pigoski: la condicionan. Un MR con prioridad 2 pero baja cobertura de pruebas (p. ej. MR-003, ligado a `wearableAlertService.ts`) exige más tiempo de la Fase 2 (Análisis de modificaciones) que uno equivalente con cobertura completa, y así se refleja en el cronograma proyectado de la Plantilla 8.

### Metodología de este laboratorio

Las cinco solicitudes de modificación (MR-001 a MR-005) analizadas en este plan **no son ejemplos inventados ni mantenimiento ya ejecutado en su totalidad**: son problemas reales y reproducibles del sistema en producción a la fecha de elaboración de este plan (11 de diciembre de 2026), verificados directamente por el mantenedor. Cada MR se sustenta en evidencia técnica verificable: salida de `npm audit` en `backend/` y `web/`, código de diagnóstico que en el caso de MR-001 y MR-002 ya se mergeó parcialmente a la rama principal el 2026-12-12 (commit `02821b1a`, `backend/src/middleware/institutionalAuth.ts`, `backend/src/services/wearableAlertService.ts`; ver nota de actualización, sección I), y el roadmap de escalabilidad del propio proyecto (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`). Las Plantillas 4 y 5 presentan ≥3 opciones reales de solución para cada MR (Actividad 6 de la guía); de las cinco, solo la Opción 2 de MR-001 y MR-002 se implementó, y solo parcialmente (reporte a Sentry; la cola de reintento sigue pendiente) — el resto de MR, y el resto de cada una de esas dos opciones, siguen sin implementarse, y la columna "(recomendada)" indica la decisión de planificación tomada en este plan, no un hecho consumado en los demás casos. El cronograma (Plantilla 8) proyecta la ejecución de los 5 MR durante distintos trimestres de 2027, según su prioridad Pigoski; MR-001 y MR-002 se adelantaron parcialmente a ese cronograma. Esto es consistente con el tratamiento que este mismo plan ya daba a las Fases 5 y 6 (migración y retiro), documentadas como escenarios planificados y no ejecutados desde la primera versión.

## IV. Plan de Mantenimiento de Software del Proyecto RespiCare

### 4.1 Introducción

**Sistema:** RespiCare es una plataforma web (React/Next.js) y móvil (Capacitor + React, con módulos nativos BLE/Health Connect/HealthKit) para la detección temprana de enfermedades respiratorias en la región de Tacna. Combina un backend en Node.js/TypeScript/Express (`backend/`, puerto 3001), un servicio de inteligencia artificial en Python/FastAPI (`ai-​services/`, puerto 8000) que integra modelos de machine learning, reglas clínicas de emergencia y validación de coherencia médica, y una capa de persistencia en MongoDB 6.0 y Redis 7.

**Finalidad:** apoyar el diagnóstico temprano de enfermedades respiratorias, reduciendo el tiempo entre la aparición de síntomas y la atención médica, mediante pre-diagnóstico asistido por IA, validación médica humana y alertas de emergencia.

**Usuarios:** pacientes (reportan síntomas, consultan historial), médicos (validan pre-diagnósticos, atienden referidos y emergencias), administradores (gestionan usuarios, contenido educativo, reportes epidemiológicos e interoperabilidad institucional con MINSA/DIRESA).

**Entorno tecnológico de producción:** Vercel (SPA React) → Cloudflare Tunnel → Nginx (Alpine, reverse proxy) → Backend (Node.js/Express/TS) + AI Services (Python/FastAPI) → MongoDB 6.0 + Redis 7, desplegados con Docker Compose sobre una única VM (`docker-compose.vm.yml`).

**¿Por qué RespiCare necesita un plan de mantenimiento?** Al tratarse de un sistema de salud digital en producción activa, con usuarios reales (pacientes y médicos) y datos clínicos sensibles, todo cambio posterior a la entrega —corrección de errores, adaptación a herramientas externas que llegan a su fin de vida (p. ej. Create React App), mejoras de rendimiento u observabilidad, o actualizaciones preventivas de seguridad— debe seguir un proceso controlado y trazable **antes** de ejecutarse, no solo documentarse después. ISO/IEC 14764 define ese proceso en seis fases (sección III): implementación de la solicitud, análisis de la modificación, implementación del cambio, aceptación/revisión, migración y retiro. Aplicar estas fases a RespiCare reduce el riesgo de regresiones sobre flujos clínicos críticos (RF-004 motor de reglas de emergencia, RF-007 validación médica, RF-009 alertas, RF-013 interoperabilidad institucional) y deja evidencia auditable de cada cambio planificado, algo especialmente relevante en software de salud.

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

**4.2.2 Propósito.** Establecer un procedimiento único y repetible para recibir, priorizar, analizar, planificar, implementar, validar, migrar y eventualmente retirar cambios sobre RespiCare, de manera que cualquier integrante del equipo de mantenimiento pueda ejecutar el proceso completo sin depender del conocimiento tácito del autor original del cambio.

### 4.3 Documentos Aplicables

| N° | Documento | Descripción | Responsable | Ubicación/enlace |
|---|---|---|---|---|
| 1 | Matriz de trazabilidad de requisitos | 14 requerimientos funcionales (RF-001 a RF-014) | Cesar Chávez | `Documentation/​trazabilidad/​Matriz_​Trazabilidad_​Respi​Care.​xlsx` |
| 2 | Plan de pruebas | Casos de prueba trazados a los RF, incluyendo evidencia de ejecución | Cesar Chávez | `Documentation/​laboratorios/​Lab02_​Plan_​de_​Pruebas_​Respi​Care.​md` |
| 3 | Diccionario de datos | Esquemas Mongoose del dominio clínico | Cesar Chávez | `backend/​src/​models/​` |
| 4 | Manual de usuario | Guías de uso web y móvil | Cesar Chávez | `docs/​manuals/​MANUAL_​USUARIO_​WEB.​md`, `docs/​manuals/​MANUAL_​USUARIO_​MOBILE.​md` |
| 5 | Manual técnico / arquitectura | Arquitectura limpia del backend y arquitectura de escalabilidad objetivo | Cesar Chávez | `docs/​backend/​CLEAN_​ARCHITECTURE.​md`, `docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md` |
| 6 | Catálogo de pruebas | ~272 archivos de prueba del repositorio | Cesar Chávez | `docs/​testing/​CATALOGO_​PRUEBAS.​md` |
| 7 | Auditoría técnica de dependencias | `npm audit` en `backend/` y `web/`, fuente de los MR-003 y MR-004 de este plan | Cesar Chávez | `backend/package.json`, `web/package.json` |
| 8 | ISO/IEC 14764:2006 | Norma de mantenimiento de software | — | Norma internacional |
| 9 | ISO/IEC 12207:2008 | Procesos del ciclo de vida del software | — | Norma internacional |
| 10 | IEEE Std 610.12-1990 | Glosario estándar de terminología de ingeniería de software | — | Norma internacional |

### 4.4 Definiciones

| Término | Definición aplicada a RespiCare |
|---|---|
| MR (Solicitud de Modificación) | Petición formal de cambio sobre el sistema, registrada en la Plantilla 1 (p. ej., MR-002, la pérdida silenciosa de alertas de wearable no persistidas) |
| Mantenimiento correctivo | Corrige un error ya detectado (p. ej., MR-001, MR-002: fugas silenciosas de trazabilidad) |
| Mantenimiento adaptativo | Adapta el sistema a un cambio del entorno externo (p. ej., MR-003, fin de vida de Create React App) |
| Mantenimiento preventivo | Corrige una falla latente antes de que se manifieste (p. ej., MR-004, vulnerabilidades críticas aún no explotadas del driver de MongoDB) |
| Mantenimiento perfectivo | Mejora el rendimiento o la mantenibilidad sin corregir un error funcional (p. ej., MR-005, Redis Cluster) |
| Mantenibilidad | Facilidad con la que RespiCare puede modificarse; se favorece con capas separadas (controladores/servicios/modelos en backend, arquitectura limpia documentada en `docs/​backend/​CLEAN_​ARCHITECTURE.​md`) |
| Mantenedor | Rol responsable de recibir, analizar, planificar e implementar los MR; en este plan, Cesar Fabian Chávez Linares |
| PR (Informe de Problema) | Reporte de una falla o riesgo observado que origina un MR; en RespiCare puede provenir de QA interno, auditoría de dependencias (`npm audit`) o revisión de código |
| Migración | Traslado de un elemento del sistema a un nuevo entorno de ejecución sin cambiar su función (Fase 5 de este plan: MongoDB standalone → replica set) |
| Retiro (baja) | Discontinuación controlada de un producto de software, con soporte residual planificado (Fase 6 de este plan) |

### 4.5 Fase 1 — Proceso de Implementación (Actividad 5)

#### Plantilla 1 — Solicitud de Modificación (MR)

| MR | Solicitante | Fecha recepción | Descripción del problema | Prioridad solicitante | Mantenedor | Prioridad final | Tipo de mantenimiento | Estado | Fecha análisis | Aprobado por |
|---|---|---|---|---|---|---|---|---|---|---|
| MR-001 | Auditoría interna de código (revisión de observabilidad, ligada a `Especificacion_CP-013_Interoperabilidad_Institucional.docx`) | 2026-12-11 | El log de auditoría institucional (RF-013) falla silenciosamente: si `InstitutionalAuditLog.create()` lanza error, la respuesta ya fue enviada al cliente institucional (MINSA/DIRESA) y no queda rastro trazable de la operación | 3 | Cesar Chávez | 3 | Correctivo | Implementado parcialmente — 2026-12-12 (commit `02821b1a`); cola de reintento pendiente | 2026-12-11 | Cesar Chávez (plan) |
| MR-002 | Auditoría interna de código (revisión clínica, ligada a `Especificacion_CP-014_Wearables_Validacion_Clinica.docx`) | 2026-12-11 | Si `AlertModel.create()` falla al persistir una alerta de wearable (RF-009), la alerta nunca llega al centro de notificaciones del paciente/médico, aunque ya fue detectada en memoria | 2 | Cesar Chávez | 2 | Correctivo | Implementado parcialmente — 2026-12-12 (commit `02821b1a`); cola de reintento pendiente | 2026-12-11 | Cesar Chávez (plan) |
| MR-003 | DevOps / análisis de dependencias (`npm audit` en `web/`) | 2026-12-11 | `web` sigue sobre `react-scripts` 5.0.1 (Create React App, en fin de vida); 33 vulnerabilidades (31 moderadas, 2 altas) en la cadena de `webpack-dev-server`/`jest` ya no se pueden parchear sin romper el toolchain | 4 | Cesar Chávez | 4 | Adaptativo | Pendiente — planificado para 2027 | 2026-12-11 | Cesar Chávez (plan) |
| MR-004 | DevOps / análisis de dependencias (`npm audit` en `backend/`) | 2026-12-11 | El driver `mongodb` usado por `mongoose` 8.18.0 tiene 2 vulnerabilidades críticas (bypass de `ALLOWED_HOSTS` vía OIDC, redirección de tráfico vía SRV) que exigen una actualización mayor a `mongoose` 9.x | 1 | Cesar Chávez | 1 | Preventivo | Pendiente — planificado para 2027 | 2026-12-11 | Cesar Chávez (plan) |
| MR-005 | Roadmap de escalabilidad del proyecto (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`) | 2026-12-11 | Redis corre como instancia única (`respicare-redis`), sin réplicas; es punto único de fallo para caché y sesiones, y el propio roadmap ya identifica Redis Cluster como siguiente paso de la estrategia de caching | 4 | Cesar Chávez | 4 | Perfectivo | Pendiente — planificado para 2027 | 2026-12-11 | Cesar Chávez (plan) |

### 4.6 Fase 2 — Análisis de Modificaciones (Actividades 6-7)

#### Plantilla 2 — Registro del Historial del MR

| ID MR | Fecha de recepción | Fecha de análisis | Estado del MR | Documentos/elementos que se planea modificar |
|---|---|---|---|---|
| MR-001 | 2026-12-11 | 2026-12-11 | Implementado parcialmente (2026-12-12) | `backend/​src/​middleware/​institutional​Auth.​ts` (reporte a Sentry, ya mergeado); nueva cola de reintento y `backend/​tests/​unit/​middleware/​institutional​Auth.​test.​ts` siguen pendientes |
| MR-002 | 2026-12-11 | 2026-12-11 | Implementado parcialmente (2026-12-12) | `backend/​src/​services/​wearable​Alert​Service.​ts` (reporte a Sentry, ya mergeado); nueva cola de reintento y `backend/​tests/​unit/​services/​wearable​Alert​Service.​test.​ts` siguen pendientes |
| MR-003 | 2026-12-11 | 2026-12-11 | Pendiente de implementación | `web/​package.​json`, `web/​vite.​config.​js` (nuevo), `web/​src/​**`, suites de prueba (`jest` → `vitest`) |
| MR-004 | 2026-12-11 | 2026-12-11 | Pendiente de implementación | `backend/​package.​json`, `backend/​src/​models/​**`, `backend/​tests/​**` |
| MR-005 | 2026-12-11 | 2026-12-11 | Pendiente de implementación | `docker-​compose.​vm.​yml`, `backend/​src/​config/​redis​Client.​ts` |

#### Plantilla 3 — Registro de Pruebas del MR (reproducción de la falla)

| ID prueba | ID MR | Responsable | Objetivo | Resultado obtenido |
|---|---|---|---|---|
| PRB-001 | MR-001 | Cesar Chávez | Forzar un fallo de escritura en `InstitutionalAuditLog.create()` tras una sincronización institucional exitosa | Falla reproducida: el middleware ya respondió al cliente institucional; el `catch` solo dejaba un `logger.error` en Winston, sin alerta en el panel de observabilidad ni reintento. Cerrado parcialmente el 2026-12-12: el `catch` ahora también reporta a Sentry; el reintento sigue sin implementarse |
| PRB-002 | MR-002 | Cesar Chávez | Forzar un fallo de escritura en `AlertModel.create()` dentro de `checkThresholdsAndAlert()` con un umbral crítico superado | Falla reproducida: la alerta se devuelve en memoria (`triggered`) pero nunca se persiste ni llega al centro de notificaciones. Cerrado parcialmente el 2026-12-12: el `catch` ahora también reporta a Sentry; el reintento sigue sin implementarse |
| PRB-003 | MR-003 | Cesar Chávez | Ejecutar `npm audit` en `web/` sobre la cadena de dependencias de `react-scripts` | 33 vulnerabilidades confirmadas (31 moderadas, 2 altas); fix disponible solo vía `npm audit fix --force`, cambio disruptivo sobre `react-scripts` |
| PRB-004 | MR-004 | Cesar Chávez | Ejecutar `npm audit` en `backend/` sobre `mongoose`/`mongodb` | 3 vulnerabilidades confirmadas (2 críticas: SRV redirect, OIDC `ALLOWED_HOSTS` bypass); fix disponible solo vía upgrade mayor a `mongoose` 9.x |
| PRB-005 | MR-005 | Cesar Chávez | Revisar la topología de Redis en `docker-​compose.​vm.​yml` y el roadmap de escalabilidad | Confirmado: un único contenedor `respicare-redis`, sin réplicas; el roadmap ya marca Redis Cluster como pendiente |

#### Plantilla 4 — Registro de Opciones

> Las columnas Extensión/Impacto/Riesgo se describen cualitativamente aquí y se puntúan 1 (más favorable) a 5 (menos favorable) en la matriz comparativa de la sección 4.7 (Actividad 7). Ninguna opción se ha implementado todavía, salvo la mitad de la Opción 2 de MR-001 y MR-002 (reporte a Sentry, mergeado el 2026-12-12); "(recomendada)" es la decisión de planificación de este plan, a ejecutar en 2027.

**MR-001 — Requerimiento de la organización:** no perder trazabilidad auditable de las operaciones institucionales, sin introducir latencia perceptible en la API de interoperabilidad.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | No actuar: mantener solo el `logger.error` en Winston que existe hoy | Nula | Bajo esfuerzo, pero mantiene la brecha de trazabilidad regulatoria frente a MINSA/DIRESA | Alto (auditoría sin evidencia) |
| 2 (recomendada — implementada parcialmente el 2026-12-12) | Reportar el fallo a Sentry en el `catch` (mergeado el 2026-12-12, commit `02821b1a`) + cola de reintento simple sobre Redis para reescribir el log fallido (pendiente) | Baja (un middleware + un worker) | Bajo: corrige la causa raíz sin rediseñar el flujo institucional | Bajo |
| 3 | Reescribir el middleware para que el audit log sea síncrono y bloqueante antes de responder al cliente institucional | Media | Alto: riesgo de timeouts en la API institucional por acoplar la respuesta a la escritura del log | Alto |

**MR-002 — Requerimiento de la organización:** garantizar que ninguna alerta clínica detectada se pierda por un fallo de persistencia, sin rediseñar el pipeline de alertas completo.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | No actuar: mantener solo el `logger.error` que existe hoy | Nula | Bajo esfuerzo, pero deja alertas clínicas sin notificación ante un fallo transitorio de BD | Alto (riesgo clínico) |
| 2 (recomendada — implementada parcialmente el 2026-12-12) | Reportar el fallo a Sentry en el `catch` (mergeado el 2026-12-12, commit `02821b1a`) + cola de reintento con Redis/BullMQ para reescribir la alerta no persistida (pendiente) | Baja (un servicio + un worker) | Bajo: corrige la causa raíz con el mismo mecanismo de reintento planificado para MR-001 | Bajo |
| 3 | Mover todo el pipeline de alertas a un bus de mensajería (RabbitMQ, ya contemplado en el roadmap de microservicios) | Alta (adelanta trabajo de Fase 6) | Alto, pero desproporcionado para resolver un fallo puntual de persistencia | Alto |

**MR-003 — Requerimiento de la organización:** eliminar la dependencia de un toolchain en fin de vida sin detener el desarrollo de `web` durante la migración.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Mantener `react-scripts` y seguir aplicando `npm overrides` indefinidamente | Baja (recurrente) | Medio: la brecha de vulnerabilidades vuelve a crecer con cada nueva versión de `jest`/`webpack-dev-server` | Medio (deuda técnica creciente) |
| 2 (recomendada) | Migrar incrementalmente de Create React App a Vite + Vitest, preservando `react-router` y la estructura de componentes | Media-Alta (todo el proyecto `web`, por etapas) | Bajo-Medio: elimina la dependencia de CRA de raíz; Vite no agrega las vulnerabilidades heredadas de `webpack-dev-server` | Medio |
| 3 | Migrar `web` de SPA a Next.js, para unificar con el stack del móvil (Capacitor + Next.js) | Alta | Alto: replantea el ruteo SPA actual y el despliegue en Vercel | Alto |

**MR-004 — Requerimiento de la organización:** resolver las 2 vulnerabilidades críticas del driver de MongoDB antes de que sean explotadas, sin interrumpir el servicio clínico en producción.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | No actuar (aceptar el riesgo) | Nula | Bajo esfuerzo, pero deja abiertas 2 CVE críticas sobre datos clínicos en producción | Alto (seguridad de datos de salud) |
| 2 (recomendada) | Actualizar `mongoose` 8.18.0 → 9.x en una rama de prueba y correr toda la suite de integración (~272 archivos) antes de mergear a producción | Media (bump de dependencia + ajustes de breaking changes) | Bajo: resuelve las CVE sin reescribir el acceso a datos | Medio (requiere regresión completa) |
| 3 | Reemplazar Mongoose por el driver nativo de MongoDB (sin ODM) | Alta (reescribir todos los modelos) | Alto, desproporcionado frente al problema puntual de versión | Alto |

**MR-005 — Requerimiento de la organización:** eliminar el punto único de fallo de Redis sin sobredimensionar la infraestructura de una VM única.

| ID Opción | Descripción | Extensión | Impacto | Riesgos |
|---|---|---|---|---|
| 1 | Escalar verticalmente la instancia única de Redis (más memoria) | Baja | Bajo esfuerzo, pero sigue siendo un punto único de fallo | Medio |
| 2 (recomendada) | Redis Cluster de 3 nodos, tal como lo define el propio roadmap de escalabilidad (`docs/​architecture/​SCALABILITY_​ARCHITECTURE.​md`, "Estrategias de Caching") | Media (nuevos servicios en `docker-​compose.​vm.​yml` + cliente con awareness de cluster) | Bajo: reparte caché/sesiones y elimina el punto único de fallo | Bajo |
| 3 | Redis Sentinel (alta disponibilidad sin sharding) | Baja-Media | Medio: más simple de operar, pero no resuelve el cuello de botella de throughput en un solo nodo con alta carga | Medio |

#### Plantilla 5 — Registro de Asignación de Recursos

*(Costo estimado a una tarifa interna referencial de S/ 25/hora-persona; horas proyectadas para 2027, aún no ejecutadas, salvo la porción de Sentry de MR-001/MR-002 ya mergeada el 2026-12-12.)*

| ID MR | ID Opción | N° Personas | N° Horas | Costo | Observación |
|---|---|---|---|---|---|
| MR-001 | 1 | 1 | 0 | S/ 0 | Mantiene la brecha de trazabilidad |
| MR-001 | 2 | 1 | 6 | S/ 150 | Opción recomendada — porción Sentry implementada el 2026-12-12; reintento pendiente |
| MR-001 | 3 | 1 | 12 | S/ 300 | Riesgo de latencia en la API institucional |
| MR-002 | 1 | 1 | 0 | S/ 0 | Riesgo clínico de alertas no notificadas |
| MR-002 | 2 | 1 | 8 | S/ 200 | Opción recomendada — porción Sentry implementada el 2026-12-12; reintento pendiente |
| MR-002 | 3 | 1 | 40 | S/ 1000 | Adelanta trabajo de Fase 6, fuera de la urgencia del MR |
| MR-003 | 1 | 1 | 3 | S/ 75 | Recurrente; la brecha vuelve a crecer |
| MR-003 | 2 | 1 | 60 | S/ 1500 | Opción recomendada |
| MR-003 | 3 | 1 | 120 | S/ 3000 | Replantea todo el ruteo SPA |
| MR-004 | 1 | 1 | 0 | S/ 0 | CVE críticas sin resolver |
| MR-004 | 2 | 1 | 24 | S/ 600 | Opción recomendada |
| MR-004 | 3 | 1 | 200 | S/ 5000 | Reescritura de todos los modelos |
| MR-005 | 1 | 1 | 2 | S/ 50 | Sigue siendo punto único de fallo |
| MR-005 | 2 | 1 | 16 | S/ 400 | Opción recomendada |
| MR-005 | 3 | 1 | 8 | S/ 200 | No resuelve el cuello de botella de throughput |

### 4.7 Selección de la Mejor Opción (Actividad 7)

**Matriz comparativa** (Costo/Riesgo/Tiempo puntuados 1 = más favorable a 5 = menos favorable; menor suma = mejor candidata):

| MR | Opción | Costo | Riesgo | Tiempo | Total |
|---|---|---|---|---|---|
| MR-001 | 1 | 1 | 4 | 1 | 6 |
| MR-001 | **2** | 2 | 1 | 2 | **5** |
| MR-001 | 3 | 4 | 3 | 4 | 11 |
| MR-002 | 1 | 1 | 5 | 1 | 7 |
| MR-002 | **2** | 2 | 1 | 2 | **5** |
| MR-002 | 3 | 5 | 3 | 5 | 13 |
| MR-003 | 1 | 1 | 5 | 2 | 8 |
| MR-003 | **2** | 3 | 1 | 3 | **7** |
| MR-003 | 3 | 5 | 2 | 5 | 12 |
| MR-004 | 1 | 1 | 5 | 1 | 7 |
| MR-004 | **2** | 2 | 1 | 2 | **5** |
| MR-004 | 3 | 5 | 3 | 5 | 13 |
| MR-005 | 1 | 1 | 4 | 1 | 6 |
| MR-005 | **2** | 2 | 1 | 2 | **5** |
| MR-005 | 3 | 2 | 2 | 2 | 6 |

En los cinco MR, la Opción 2 obtiene el total más bajo: en cada caso corrige la causa raíz identificada en la Plantilla 3 con el menor costo y riesgo razonables. Es la opción recomendada por este plan **para ejecutarse en 2027**; a la fecha de esta actualización (14 de diciembre de 2026), solo la mitad de la Opción 2 de MR-001 y MR-002 se implementó (reporte a Sentry, el 2026-12-12) — el resto, incluida esa misma cola de reintento, sigue sin implementarse.

#### Plantilla 6 — Registro del Análisis de la Solicitud de Modificación

| ID MR | Descripción de la solución planificada | Estado del MR | Motivo del rechazo | Responsable del análisis |
|---|---|---|---|---|
| MR-001 | Reporte a Sentry + cola de reintento sobre Redis para el log de auditoría institucional | Implementado parcialmente (reporte a Sentry, 2026-12-12); cola de reintento aprobada para implementación en 2027 | — | Cesar Chávez |
| MR-002 | Reporte a Sentry + cola de reintento sobre Redis/BullMQ para la alerta de wearable no persistida | Implementado parcialmente (reporte a Sentry, 2026-12-12); cola de reintento aprobada para implementación en 2027 | — | Cesar Chávez |
| MR-003 | Migración incremental de `web` de Create React App a Vite + Vitest | Aprobado para implementación en 2027 | — | Cesar Chávez |
| MR-004 | Actualización de `mongoose` 8.x → 9.x con regresión completa de la suite de integración | Aprobado para implementación en 2027 | — | Cesar Chávez |
| MR-005 | Redis Cluster de 3 nodos para caché y sesiones | Aprobado para implementación en 2027 | — | Cesar Chávez |

#### Plantilla 7 — Registro del Equipo de Trabajo

| Detalle del mantenimiento | Nombre y apellido | Rol | Observación |
|---|---|---|---|
| Implementación planificada de las 5 correcciones (MR-001 a MR-005) durante 2027 | Cesar Fabian Chávez Linares | Mantenedor / Desarrollador Full-Stack | MR-001 y MR-002 iniciaron de forma adelantada (reporte a Sentry mergeado el 2026-12-12); MR-003 a MR-005, y la cola de reintento de MR-001/MR-002, siguen sin iniciar; cronograma de ejecución en la Plantilla 8 |
| Documentación del plan de mantenimiento | Piero Alexander Paja de la Cruz (2020067576) | Apoyo documental | No participa en la implementación técnica; su rol en el equipo es exclusivamente documental, por acuerdo registrado en `Documentation/​actas/​Acta_​Reunion_​4.​docx` |

### 4.8 Fase 3 — Implementación de la Modificación (Actividades 8-9)

#### Plantilla 8 — Listado de los Elementos a Modificar (cronograma proyectado 2027)

| N° | Elemento a ser modificado | Capa de la arquitectura | Descripción de la modificación planificada | Responsable | Duración estimada | Trimestre 2027 |
|---|---|---|---|---|---|---|
| 1 | `backend/​src/​middleware/​institutional​Auth.​ts` (MR-004, prioridad 1) | Dependencias / Datos | Actualizar `mongoose` 8.18.0 → 9.x y ajustar sintaxis afectada en los modelos que este middleware consume | Cesar Chávez | — | Q1 (ene-feb) |
| 2 | `backend/​package.​json`, `backend/​src/​models/​**` (MR-004) | Dependencias / Datos | Bump de `mongoose` + ajuste de breaking changes en los esquemas Mongoose | Cesar Chávez | 16 h | Q1 (ene-feb) |
| 3 | `backend/​tests/​**` (MR-004) | Pruebas | Correr y corregir la suite de integración (~272 archivos) tras el bump de `mongoose` | Cesar Chávez | 8 h | Q1 (ene-feb) |
| 4 | `backend/​src/​services/​wearable​Alert​Service.​ts`, nuevo worker de reintento (MR-002, prioridad 2) | Lógica de negocio / Infraestructura | `captureMessage` **ya integrado** el 2026-12-12 (commit `02821b1a`), adelantado a este cronograma; falta integrar la cola de reintento Redis/BullMQ para alertas no persistidas | Cesar Chávez | 8 h (porción Sentry ya ejecutada) | Q1 (feb-mar) |
| 5 | `backend/​tests/​unit/​services/​wearable​Alert​Service.​test.​ts` (MR-002) | Pruebas | Casos de prueba sobre fallo de persistencia y reintento exitoso (pendiente; el commit del 2026-12-12 no agregó pruebas nuevas) | Cesar Chávez | incluida en ítem 4 | Q1 (feb-mar) |
| 6 | `backend/​src/​middleware/​institutional​Auth.​ts`, worker de reintento compartido (MR-001, prioridad 3) | Lógica de negocio / Infraestructura | `captureMessage` **ya integrado** el 2026-12-12 (commit `02821b1a`), adelantado a este cronograma; falta reutilizar la cola de reintento del ítem 4 para el log de auditoría institucional | Cesar Chávez | 6 h (porción Sentry ya ejecutada) | Q2 (abr-may) |
| 7 | `backend/​tests/​unit/​middleware/​institutional​Auth.​test.​ts` (MR-001) | Pruebas | Casos de prueba sobre fallo de escritura del audit log y reintento (pendiente; el commit del 2026-12-12 no agregó pruebas nuevas) | Cesar Chávez | incluida en ítem 6 | Q2 (abr-may) |
| 8 | `docker-​compose.​vm.​yml` (MR-005, prioridad 4) | Infraestructura | Agregar 2 nodos secundarios de Redis y configuración de cluster | Cesar Chávez | 6 h | Q2-Q3 (jun-ago) |
| 9 | `backend/​src/​config/​redis​Client.​ts` (MR-005) | Infraestructura | Cliente Redis con awareness de cluster (hash slots, reconexión) | Cesar Chávez | 6 h | Q2-Q3 (jun-ago) |
| 10 | Pruebas de carga sobre caché/sesiones (MR-005) | Pruebas | Verificar reparto de carga y failover entre nodos | Cesar Chávez | 4 h | Q2-Q3 (jun-ago) |
| 11 | `web/​package.​json`, `web/​vite.​config.​js` (nuevo) (MR-003, prioridad 4) | Build | Configurar Vite + plugin de React, retirar `react-scripts` | Cesar Chávez | 16 h | Q3-Q4 (set-nov) |
| 12 | `web/​src/​**` (MR-003) | Presentación | Ajustar variables de entorno (`process.env` → `import.meta.env`) y referencias estáticas | Cesar Chávez | 24 h | Q3-Q4 (set-nov) |
| 13 | `web/​cypress/​**`, `web/​src/​**/​__tests__` (MR-003) | Pruebas | Migrar la suite de `jest` a `vitest` | Cesar Chávez | 20 h | Q3-Q4 (set-nov) |

#### Plantilla 9 — Plan de Pruebas sobre el Sistema a Modificar (ejecución proyectada en 2027)

| ID MR | Tipo de prueba | Elemento a probar | Precondición | Datos de entrada | Resultados esperados | Resultados obtenidos |
|---|---|---|---|---|---|---|
| MR-001 | Unitaria, Integración | `writeAuditLog()` en `institutionalAuth.ts` | `InstitutionalAuditLog.create()` falla de forma forzada | Request institucional válido con BD de auditoría caída | Se reporta a Sentry y el log se reescribe vía la cola de reintento sin perder el registro | Parcial — verificado en producción el 2026-12-12 que el fallo ya se reporta a Sentry; la reescritura vía cola de reintento no se ha probado porque esa cola aún no se implementa |
| MR-002 | Unitaria, Integración | `checkThresholdsAndAlert()` en `wearableAlertService.ts` | `AlertModel.create()` falla de forma forzada | Lectura de wearable que supera un umbral crítico | Se reporta a Sentry y la alerta se reescribe vía la cola de reintento hasta persistir y notificar | Parcial — verificado en producción el 2026-12-12 que el fallo ya se reporta a Sentry; la reescritura vía cola de reintento no se ha probado porque esa cola aún no se implementa |
| MR-003 | Instalación / compilación, Aceptación (E2E) | Build y suite E2E de `web` sobre Vite | `web` migrado a `vite.config.js`, suites convertidas a `vitest` | `npm run build`, `npx cypress run` | Build e instalación exitosos, 0 vulnerabilidades heredadas de `react-scripts`, suites E2E en verde | Pendiente — se ejecutará junto con la implementación en 2027 |
| MR-004 | Regresión (Integración completa) | Suite de integración de `backend` (~272 archivos) tras bump de `mongoose` | `mongoose` actualizado a 9.x en rama de prueba | `npm run test:integration` | 0 fallas de regresión, `npm audit` sin las 2 CVE críticas previas | Pendiente — se ejecutará junto con la implementación en 2027 |
| MR-005 | Carga / infraestructura | Redis Cluster (3 nodos) en `docker-​compose.​vm.​yml` | Cluster inicializado en entorno de prueba | Tráfico simulado de caché/sesiones con caída de un nodo | Failover automático sin pérdida de sesiones activas | Pendiente — se ejecutará junto con la implementación en 2027 |

### 4.9 Fase 4 — Aceptación y Revisión (Actividad 10)

> **Adaptación metodológica.** La guía de laboratorio pide que dos grupos intercambien proyectos para validar el mantenimiento el uno al otro. El desarrollo técnico de RespiCare es individual (ver nota de autoría, sección I), por lo que no existe un segundo equipo de desarrollo con quien intercambiar el proyecto. Se adapta la actividad a una revisión por rol separado: el mismo mantenedor (Cesar Chávez), actuando explícitamente como "equipo revisor" independiente de su rol como "equipo desarrollador", re-ejecutará la evidencia de prueba de cada MR (Plantilla 9) **una vez implementado cada MR en 2027** y evaluará los cuatro criterios pedidos por la guía. Esta limitación se documenta aquí de forma explícita en vez de simularse como una validación cruzada real.

#### Plantilla 10 — Registro de Pruebas de Aprobación (a ejecutar tras cada implementación en 2027)

| ID MR | Elemento a probar | Resultados esperados | Resultados obtenidos | Estado | Observaciones |
|---|---|---|---|---|---|
| MR-001 | `writeAuditLog()` en `institutionalAuth.ts` | Sentry + reintento evitan la pérdida de trazabilidad | Sentry ya reporta el fallo en producción desde el 2026-12-12; el reintento no aplica aún | Implementado parcialmente | Porción Sentry adelantada respecto a la Q2 2027 proyectada; el reintento se ejecutará junto con su implementación |
| MR-002 | `checkThresholdsAndAlert()` en `wearableAlertService.ts` | Sentry + reintento evitan la pérdida de alertas clínicas | Sentry ya reporta el fallo en producción desde el 2026-12-12; el reintento no aplica aún | Implementado parcialmente | Porción Sentry adelantada respecto a la Q1 2027 proyectada; el reintento se ejecutará junto con su implementación |
| MR-003 | Build y E2E de `web` sobre Vite | Build limpio, 0 vulnerabilidades heredadas de CRA | No aplica aún | Pendiente | Se ejecutará tras la implementación proyectada en Q3-Q4 2027 |
| MR-004 | Suite de integración tras bump de `mongoose` | 0 regresiones, CVE críticas resueltas | No aplica aún | Pendiente | Se ejecutará tras la implementación proyectada en Q1 2027 |
| MR-005 | Redis Cluster (3 nodos) | Failover automático sin pérdida de sesiones | No aplica aún | Pendiente | Se ejecutará tras la implementación proyectada en Q2-Q3 2027 |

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
| Elementos no migrados | Redis (`respicare-redis`, caché/sesiones) | Migración planificada en este mismo plan | La instancia única de Redis se reemplaza por un Redis Cluster de 3 nodos bajo MR-005 (sección 4.6-4.8), con ejecución proyectada para Q2-Q3 2027 | Ver Plantilla 8, ítems 8-10 |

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

- **¿Qué aportó este plan a la mantenibilidad de RespiCare?** Convirtió cinco riesgos reales (dos fugas de trazabilidad, un toolchain en fin de vida, dos vulnerabilidades críticas de dependencias, un punto único de fallo en caché) en un plan de mantenimiento priorizado y con cronograma, en vez de esperar a que se manifiesten como incidentes. De las dos fugas de trazabilidad, la porción de observabilidad (reporte a Sentry) ya se cerró el 2026-12-12, de forma adelantada al cronograma proyectado; las otras tres siguen abiertas, igual que la cola de reintento de las dos primeras.
- **¿Qué dificultades surgieron al aplicar las fases?** La primera versión de este plan documentó mantenimiento ya ejecutado (commits ya mergeados), lo que el docente observó como un informe retrospectivo, no un plan; se corrigió seleccionando cinco problemas reales pero deliberadamente aún no resueltos, sustentados en `npm audit`, revisión de código y el roadmap de escalabilidad. La Fase 4 (validación entre grupos) tampoco pudo ejecutarse como un intercambio real por tratarse de un desarrollo individual, por lo que se adaptó a una revisión por rol separado a futuro (sección 4.9).
- **¿Qué diferencias existieron entre los tipos de mantenimiento?** Los correctivos (MR-001, MR-002) corrigen fugas de trazabilidad ya detectadas en el código actual; el adaptativo (MR-003) responde al fin de vida de una herramienta externa (Create React App) fuera del control del equipo; el preventivo (MR-004) anticipa la explotación de 2 CVE críticas aún no materializadas; el perfectivo (MR-005) no corrige un error sino una limitación de disponibilidad ya anticipada en el roadmap.
- **Mejoras recomendadas para futuras intervenciones:** registrar estos 5 MR en una herramienta de seguimiento de incidencias ANTES de iniciar su implementación en 2027, para que la ejecución quede trazada desde el día uno; y revisar trimestralmente `npm audit` en los 4 proyectos para detectar preventivos como MR-004 antes de que una vulnerabilidad crítica permanezca abierta por meses.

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
| 8 | Componentes afectados por MR (cronograma proyectado 2027) | Plantilla 8 | ✅ |
| 9 | Plan de pruebas por MR | Plantilla 9 | ✅ |
| 10 | Validación del mantenimiento (a ejecutar en 2027) | Plantilla 10 | ✅ |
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
- Evidencia técnica del repositorio RespiCare (rama `fabian`) a la fecha de este plan (2026-12-11): salida de `npm audit` en `backend/` y `web/`; diagnóstico de código en `backend/src/middleware/institutionalAuth.ts` y `backend/src/services/wearableAlertService.ts` (el reporte a Sentry se mergeó a `fabian` el 2026-12-12, commit `02821b1a`; la cola de reintento sigue sin mergear); roadmap de escalabilidad `docs/architecture/SCALABILITY_ARCHITECTURE.md`.
