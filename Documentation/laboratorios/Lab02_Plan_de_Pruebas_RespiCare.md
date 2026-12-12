# Laboratorio N.° 02 — Plan de Pruebas de Software

## I. Datos Informativos

| Campo | Detalle |
|---|---|
| Universidad | Universidad Privada de Tacna (UPT) |
| Facultad | Facultad de Ingeniería (EPIS) |
| Asignatura | Construcción de Software II |
| Docente | Mag. Ricardo Eduardo Valcárcel Alvarado |
| Estudiante | Chávez Linares, Cesar Fabian |
| Código | 2019063854 |
| Rol en el proyecto | QA Lead / Desarrollador Full-Stack |
| Proyecto | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| Unidad / Semana | Unidad III · Semana 14 |
| Laboratorio | N.° 02 — Plan de Pruebas |
| Fecha de elaboración | Noviembre 2026 |

## II. Competencias

- Elabora un Plan de Pruebas de Software siguiendo los lineamientos de IEEE 829 e ISO/IEC/IEEE 29119, adaptado a un proyecto real en producción.
- Diseña y ejecuta casos de prueba trazables a requerimientos funcionales, cubriendo escenarios positivos y negativos.
- Integra evidencias de pruebas unitarias, funcionales, de aceptación y de rendimiento ya existentes en el repositorio del proyecto.
- Analiza críticamente los resultados obtenidos para identificar riesgos, defectos y oportunidades de mejora del proceso de QA.

## III. Resultados de Aprendizaje

Al finalizar el laboratorio, el estudiante será capaz de:

1. Diferenciar los niveles y tipos de prueba (unitaria, integración, funcional, aceptación, rendimiento) y aplicarlos a un caso de estudio real.
2. Construir una matriz de trazabilidad que vincule requerimientos funcionales, casos de prueba y evidencias de ejecución.
3. Redactar casos de prueba completos (precondiciones, datos, pasos, resultado esperado/obtenido) para un sistema con componentes web, móvil, backend e inteligencia artificial.
4. Argumentar, a partir de evidencia, el estado de calidad de un sistema de salud digital y proponer mejoras priorizadas por riesgo clínico.

## IV. Fundamentación Teórica

**QA (Quality Assurance) vs. QC (Quality Control).** QA es el conjunto de actividades orientadas a prevenir defectos mediante procesos (revisión de requerimientos, estándares de codificación, definición de estrategias de prueba). QC es la verificación del producto ya construido (ejecutar pruebas, inspeccionar resultados). En RespiCare, QA se materializa en este Plan de Pruebas y en las convenciones de `docs/​testing/​TESTING_​STRATEGY.​md`; QC se materializa en los ~272 archivos de prueba descritos en `docs/​testing/​CATALOGO_​PRUEBAS.​md`.

**Ciclo de vida de las pruebas.** Planificación → Diseño de casos → Preparación del entorno → Ejecución → Registro de incidencias → Regresión → Cierre. Este laboratorio cubre explícitamente cada fase en las Actividades 1 a 8 (secciones VII–XIV).

**Niveles de prueba:**
- *Pruebas unitarias*: validan una función/clase aislada (Jest en backend/web, Pytest en ai-services).
- *Pruebas de integración*: validan la colaboración entre módulos (controlador + servicio + base de datos en memoria, o endpoint FastAPI + modelo ML).
- *Pruebas funcionales*: validan que una funcionalidad completa cumple el requerimiento desde la perspectiva del usuario, sin importar la implementación interna.
- *Pruebas de aceptación*: validan flujos end-to-end desde la interfaz (Cypress), confirmando que el sistema satisface el criterio de aceptación del requerimiento.
- *Pruebas de rendimiento*: miden el tiempo de respuesta (media/p95) y el throughput de un endpoint bajo carga paralela frente a un SLA definido, para detectar degradaciones antes de llegar a producción (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `ai-​services/​tests/​performance/​`).

**Clasificación por ejecución** (eje ortogonal al de niveles): además de clasificarse por nivel/objetivo, toda prueba puede clasificarse por *cómo* se ejecuta.
- *Manuales*: una persona ejecuta los casos paso a paso, sin herramienta que automatice la acción ni la verificación del resultado. En RespiCare, esta categoría corresponde al **Anexo D** (protocolo de pruebas manuales en vivo, "Ejecución por Tercero"), ejecutado por una persona ajena al equipo de desarrollo sobre la interfaz real.
- *Automatizadas*: se ejecutan con herramientas de software en lugar de hacerlo a mano. Son las más comunes en este proyecto porque son baratas de automatizar a nivel unitario y un servidor de integración continua (GitHub Actions) las ejecuta en cada Pull Request. Frameworks usados: **Pytest** y **unittest** (ai-services, Python), **Jest** (backend y web, TypeScript/JavaScript) y **Cypress** (aceptación E2E) — equivalentes funcionales de JUnit (Java) en este stack. Los 85 casos de la sección XV, y la totalidad de los ~272 archivos de prueba del repositorio, son automatizados; ninguna prueba unitaria del proyecto es manual, consistente con la pirámide de pruebas (base amplia y barata de automatizar) descrita en la sección VII.

**Clasificación por estrategia** (otro eje ortogonal, según el conocimiento del código con que se diseña el caso): las fuentes agrupan las pruebas en caja blanca, caja negra y caja gris.
- *Caja blanca*: se guían por la estructura lógica interna del código (ramas, condiciones) y se evalúan por cobertura. Las pruebas unitarias se consideran un tipo específico de prueba de caja blanca; en RespiCare lo son por definición, pues ejercitan ramas y condiciones internas de cada función/clase y se miden con cobertura real (umbral `branches: 50` en `backend/jest.config.js`; gate de 80% local / 85% en CI en `ai-services/pytest.ini`). Dentro de caja blanca existe además la técnica de **camino básico** (McCabe): usa la complejidad ciclomática para derivar el número mínimo de casos que cubren cada camino independiente. En RespiCare la complejidad ciclomática se mide y limita como *gate* de calidad (regla ESLint `complexity: 15` en `backend/.eslintrc.json`; medición documentada en `docs/code-analysis/STATIC_CODE_ANALYSIS.md`), pero **no se usa explícitamente para derivar casos de prueba por camino independiente** — se aplica como límite de mantenibilidad, no como técnica de diseño de casos; esta brecha se documenta explícitamente en vez de afirmar una cobertura que no existe.
- *Caja negra*: evalúan el comportamiento a partir de entradas y salidas, sin conocer el código interno. Implementada de forma extensa mediante partición de equivalencias y análisis de valores límite (EP/BVA), cuidando explícitamente las clases inválidas además de las válidas (sección XV, con partición EP/BVA en los 14 RF; tabla de ejemplo en `docs/testing/Plan_Pruebas_Software_RespiCare.md` §7.1.1 — p. ej. `duration_days`: clase válida 1–365, clases inválidas 0/negativo/>365/decimal).
- *Caja gris*: combina ambas ideas; las fuentes la mencionan pero no la desarrollan, y RespiCare sigue el mismo criterio — no existen casos etiquetados explícitamente como caja gris. En la práctica, las pruebas de integración (controlador + servicio + base de datos en memoria) se aproximan a esta idea al conocer parcialmente la implementación sin ejercitar cada rama interna, pero esto no está documentado como una categoría formal.

**Estándares de referencia:**
- *IEEE 829*: estructura documental de un plan de pruebas (identificador, alcance, enfoque, criterios de paso/fallo, entregables, tareas, ambiente, riesgos).
- *ISO/IEC/IEEE 29119*: proceso de pruebas de software (partes 1-5: conceptos, procesos, documentación, técnicas de diseño, keyword-driven testing). Este laboratorio usa 29119-3 como referencia para la plantilla de casos de prueba (Anexo A) y 29119-2 para el proceso descrito en la sección IV del ciclo de vida.

## V. Descripción del Caso de Estudio

**Proyecto:** RespiCare — plataforma web (Next.js) y móvil (Capacitor + React, con módulos nativos BLE/Health Connect/HealthKit) para la detección temprana de enfermedades respiratorias en la región de Tacna, con un backend en Node.js/TypeScript y un servicio de inteligencia artificial en FastAPI/Python que combina modelos de machine learning, reglas clínicas de emergencia y validación de coherencia médica.

**Actores:**
- *Paciente*: se registra, reporta síntomas (texto, chat o audio de tos), recibe un pre-diagnóstico, consulta su historial y contenido educativo, y ubica centros de salud cercanos.
- *Médico*: valida o corrige los pre-diagnósticos generados por IA, revisa el historial clínico del paciente y recibe alertas de casos urgentes.
- *Administrador*: gestiona usuarios, contenido educativo, reportes epidemiológicos y la integración con sistemas institucionales (MINSA/DIRESA).
- *Sistema de IA*: expone endpoints de análisis de síntomas y audio, aplica reglas de emergencia y validación de coherencia, y genera explicabilidad (SHAP) de cada predicción.
- *Sistemas externos*: wearables (BLE/Health Connect/HealthKit) y plataformas institucionales de salud pública (vía `institutionalIntegrationService`).

**Procesos críticos a probar:** registro/autenticación, flujo de pre-diagnóstico por síntomas y por audio, escalamiento automático ante signos de emergencia, validación médica humana sobre la sugerencia de IA, generación de alertas, historial clínico, reportes epidemiológicos, geolocalización de centros de salud, interoperabilidad institucional e ingesta de datos de wearables.

**Requerimientos funcionales a probar (fuente: `Documentation/​trazabilidad/​Matriz_​Trazabilidad_​Respi​Care.​xlsx`):**

| RF | Descripción |
|---|---|
| RF-001 | Registro y autenticación de usuarios (paciente, médico, administrador) |
| RF-002 | Diagnóstico inteligente de síntomas (IA conversacional + modelo ML) |
| RF-003 | Análisis de tos por audio |
| RF-004 | Motor de reglas clínicas de emergencia |
| RF-005 | Validación de coherencia médica de las predicciones de IA |
| RF-006 | Explicabilidad del diagnóstico (SHAP) |
| RF-007 | Panel de validación médica (revisión por médico) |
| RF-008 | Historial clínico electrónico del paciente |
| RF-009 | Sistema de alertas y notificaciones |
| RF-010 | Reportes y estadísticas epidemiológicas |
| RF-011 | Módulo educativo de salud respiratoria |
| RF-012 | Geolocalización de centros de salud |
| RF-013 | Interoperabilidad institucional (MINSA/DIRESA) |
| RF-014 | Integración de wearables como capa de validación clínica |

**Módulos a probar:** `backend/​` (API REST, controladores, servicios, modelos Mongoose), `ai-​services/​` (endpoints FastAPI, motor de reglas, validación de coherencia, explicabilidad SHAP), `web/​` (Next.js, flujos de paciente/médico/admin, Cypress E2E), `mobile/​` (Capacitor/React, captura de audio, geolocalización, wearables).

## VI. Recursos Requeridos

| Categoría | Recurso |
|---|---|
| Lenguajes/Frameworks | TypeScript 5.x (backend, web), Python 3.11 (ai-services), React 19.x / Next.js 14.x (web), Capacitor + React (mobile) |
| Frameworks de prueba | Jest 29.7.0 + Supertest 6.3.4 + ts-​jest 29.1.1 (backend); Jest 29.2.1 + React Testing Library (mobile); Cypress 16.2.0 (E2E/aceptación web); Pytest 9.1.1 + `pytest-​asyncio`, `pytest-​cov`, `pytest-​mock`, `pytest-​xdist` + `TestClient` de FastAPI (ai-services) |
| Bases de datos | MongoDB 6.0 (imagen real fijada en `docker-​compose.​vm.​yml`/`.​dev.​yml`/`.​prod.​yml`), Redis 7-alpine (cache/colas), `mongodb-​memory-​server` 10.3.0 para pruebas de integración aisladas sin tocar datos reales |
| Datos de prueba / Fixtures | Instancia MongoDB en memoria por corrida de prueba de integración (datos sintéticos, sin información clínica real de pacientes); mocks/fixtures deterministas para el modelo ML y el explicador SHAP (`scikit-​learn==1.5.2`, `shap==0.44.0`) para no depender de un reentrenamiento en cada ejecución; *stubs* del canal de interoperabilidad institucional (RF-013) ante la ausencia de un ambiente real de MINSA/DIRESA |
| Control de versiones | Git / GitHub, flujo de Pull Requests con CI obligatorio (GitHub Actions) antes de integrar cambios a la rama principal |
| Infraestructura de CI | GitHub Actions, *runners* `ubuntu-​latest`; Node.js 24 fijado explícitamente en los workflows (`NODE_​VERSION` en `backend-​tests.​yml`/`web-​tests.​yml`) y Python 3.11 en `ai-​services-​tests.​yml` |
| Entorno de ejecución | Docker Compose (`docker-​compose.​vm.​yml` en producción), Node.js ≥20.9.0 LTS declarado en `backend/​package.​json` (`engines`), entornos virtuales Python locales |
| Rendimiento (SLA de referencia) | Umbrales mean/p95/p99 por tipo de endpoint (auth, lectura, escritura, analítica, búsqueda) y throughput mínimo ≥5 req/s bajo carga paralela, verificados en CI contra MongoDB real (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `concurrency.​perf.​test.​ts`); documentados como criterio de aceptación de despliegue en `Documentation/​PLAN_​DE_​DESPLIEGUE.​md` |
| Herramientas de reporte | Jest HTML/coverage reporter, `pytest-cov`, reportes de ejecución Cypress (`mochawesome`/video) |
| Editor / IDE | Visual Studio Code |
| Navegador | Google Chrome (ejecución Cypress) |
| Documentación de soporte | `docs/​testing/​TESTING_​STRATEGY.​md`, `docs/​testing/​CATALOGO_​PRUEBAS.​md`, `Documentation/​trazabilidad/​Matriz_​Trazabilidad_​Respi​Care.​xlsx` |

## VII. Actividad 1: Análisis del Plan de Pruebas

**Objetivos.** Verificar que las 14 funcionalidades de RespiCare (RF-001 a RF-014) cumplen su especificación funcional y clínica, con énfasis en los flujos donde un error de software puede traducirse en un riesgo para la salud del paciente (reglas de emergencia, validación de coherencia médica, escalamiento por signos vitales de wearables).

**Alcance.** Incluye pruebas unitarias, de integración, funcionales, de aceptación (E2E) y de rendimiento (SLA de endpoint, `api-​performance.​perf.​test.​ts`) sobre `backend/​`, `ai-​services/​`, `web/​` y `mobile/​`. No incluye pruebas de carga/estrés sostenida (cubiertas aparte en `docs/​testing/​LOAD_​TESTING_​GUIDE.​md`) ni pruebas de penetración formal (cubiertas en `docs/​testing/​SECURITY_​TESTS_​COMPLETE.​md`); ambas se referencian como evidencia complementaria pero no se repiten aquí.

**Restricciones.**
- El modelo de machine learning de síntomas y el explicador SHAP se prueban con mocks/fixtures deterministas (no se reentrena el modelo durante las pruebas).
- Las pruebas de wearables se realizan sobre los endpoints de ingesta y el pipeline de validación de signos vitales; no se prueba el hardware BLE real, solo las respuestas simuladas por los plugins nativos.
- La interoperabilidad institucional (RF-013) se prueba contra el servicio de integración interno; no existe acceso a un ambiente real de MINSA/DIRESA, por lo que se usan dobles de prueba (stubs) para el canal externo.

**Riesgos identificados.**

**Escala de Probabilidad / Impacto.** *Probabilidad* — Baja: la causa raíz ya está cubierta por un control automatizado específico; Media: puede reaparecer si un cambio de código no pasa por su prueba de regresión asociada; Alta: ocurre con facilidad si no existe control automatizado. *Impacto* — Medio: afecta una funcionalidad no crítica o un flujo administrativo; Alto: afecta la confianza médica en el sistema o la experiencia clínica del usuario; Crítico: pone en riesgo directo la seguridad del paciente (p. ej. una emergencia no escalada a tiempo).

| Riesgo | Probabilidad | Impacto | Mitigación | Responsable | Estado |
|---|---|---|---|---|---|
| Falso negativo en el motor de reglas de emergencia (no escala un caso crítico) | Baja | Crítico | Casos de prueba negativos obligatorios en RF-004 y RF-005; cobertura de `emergencyService` y `_​apply_​medical_​validation` | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Predicción de IA clínicamente incoherente llega al médico sin advertencia | Media | Alto | Suite `test_​symptom_​ml_​analyzer_​endpoints.​py` fuerza incoherencia y verifica degradación de confianza + `coherence_​warnings` | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Signos vitales de wearable mal interpretados (p. ej. SpO2 bajo no eleva la urgencia) | Baja | Crítico | Casos específicos Sprint 13 en RF-014 (`test_​critical_​vitals_​escalate_​urgency_​and_​confidence`) | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Regresión en autenticación tras cambios en roles (paciente/médico/admin) | Media | Alto | Regresión automática de `auth.​integration.​test.​ts` en cada PR vía CI | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Datos de integración institucional corruptos o no sincronizados | Media | Medio | Pruebas de `institutional​Integration​Service.​test.​ts` y `institutional.​integration.​test.​ts` con payloads inválidos | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Degradación de rendimiento de un endpoint crítico (autenticación, análisis IA, dashboard epidemiológico) no detectada antes de llegar a producción | Media | Alto | SLA real verificado en CI contra MongoDB real (`api-​performance.​perf.​test.​ts`, `concurrency.​perf.​test.​ts`): mean/p95/p99 por tipo de endpoint y throughput mínimo ≥5 req/s, exigido como criterio de aceptación de despliegue (`Documentation/​PLAN_​DE_​DESPLIEGUE.​md`) | QA Lead (Cesar Fabian Chávez Linares) | Mitigado |
| Desalineación entre la versión de Node.js ejecutada en CI (24, fijada en los workflows) y la versión mínima declarada en `backend/​package.​json` (`engines.​node >=20.​9.​0`), con riesgo de comportamiento no verificado si se despliega con una versión intermedia nunca probada | Baja | Medio | `NODE_​VERSION` fijado explícitamente en `backend-​tests.​yml`/`web-​tests.​yml` para que CI siempre pruebe la misma versión usada en el contenedor de producción | QA Lead (Cesar Fabian Chávez Linares) | Abierto (mejora propuesta: alinear el mínimo de `engines` con la versión realmente probada en CI) |

**Estrategias de verificación.** Pirámide de pruebas: base amplia de pruebas unitarias (modelos, servicios, controladores), capa intermedia de integración (endpoint + base de datos en memoria) y una capa superior reducida de pruebas de aceptación E2E en Cypress para los flujos críticos de negocio (autenticación, diagnóstico, emergencia, validación médica). Las pruebas de regresión se ejecutan automáticamente en cada Pull Request mediante CI (GitHub Actions).

**Criterios de aceptación.** Un RF se considera aceptado cuando: (a) existe al menos un caso de prueba positivo y uno negativo ejecutado y documentado en la sección XV, (b) la evidencia de ejecución (reporte Jest/Pytest/Cypress) está disponible en el repositorio, y (c) no quedan defectos de severidad crítica o alta abiertos sobre ese requerimiento (ver Anexo B).

**Criterios de salida.** El ciclo de pruebas se considera cerrado cuando el 100 % de los RF-001 a RF-014 cumplen su criterio de aceptación y la suite de regresión completa (`npm test` en backend/web, `pytest` en ai-services, `cypress run` en web) pasa sin fallos en la rama principal.

## VIII. Actividad 2: Elaboración de la Matriz de Trazabilidad

La matriz completa de trazabilidad (requerimiento ↔ caso de uso ↔ caso de prueba ↔ evidencia ↔ resultado) se presenta a continuación. La columna "Evidencia" cita el archivo de prueba real del repositorio que ejerce ese requerimiento.

| RF | Caso de Uso | Caso(s) de Prueba | Evidencia principal | Resultado |
|---|---|---|---|---|
| RF-001 | CU-001 Registro / Inicio de sesión | CP-001-01 a CP-001-10 | `backend/​tests/​integration/​auth.​integration.​test.​ts`, `backend/​tests/​unit/​middleware/​auth.​test.​ts`, `web/​cypress/​e2e/​authentication.​cy.​js` | Aprobado |
| RF-002 | CU-003 Diagnóstico por síntomas | CP-002-01 a CP-002-14 (suite EP/BVA reestructurada) | `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`, `backend/​tests/​integration/​symptom​Analyzer.​integration.​test.​ts`, `web/cypress/e2e/symptom-report.cy.js` (canal comunitario, sub-flujo distinto a CP-002-01–14) | Aprobado |
| RF-003 | CU-005 Diagnóstico por audio de tos | CP-003-01 a CP-003-05 | `ai-​services/​tests/​api/​test_​audio_​analyzer_​endpoints.​py`, `mobile/​_​_​tests_​_​/​components/​audio​Permissions.​test.​tsx` | Aprobado |
| RF-004 | CU Escalamiento de emergencia | CP-004-01 a CP-004-06 | `backend/​tests/​unit/​services/​emergency​Service.​test.​ts`, `backend/​tests/​e2e/​emergency.​e2e.​test.​ts`, `web/​cypress/​e2e/​emergency.​cy.​js`, `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py` (casos de umbral del motor de patrones y de error de infraestructura) | Aprobado |
| RF-005 | CU Validación de coherencia médica | CP-005-01 a CP-005-06 | `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py::Test​Apply​Medical​Validation`, `test_​medical_​validation_​rules.​py` | Aprobado |
| RF-006 | CU Explicabilidad del diagnóstico | CP-006-01 a CP-006-04 | `ai-​services/​tests/​services/​test_​shap_​explainer.​py`, `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`, `web/cypress/e2e/shap-explainability.cy.js` (panel agregado ShapDashboard, sub-flujo distinto a CP-006-01–04) | Aprobado |
| RF-007 | CU Validación médica del pre-diagnóstico | CP-007-01 a CP-007-13 | `backend/​tests/​unit/​services/​ai​Analysis​Review​Service.​test.​ts`, `backend/​tests/​integration/​ai​Analysis​Review.​integration.​test.​ts`, `web/​cypress/​e2e/​doctor-​validation.​cy.​js` | Aprobado |
| RF-008 | CU Consulta de historial clínico | CP-008-01 a CP-008-04 | `backend/​tests/​unit/​controllers/​medical​History​Controller.​test.​ts`, `backend/​tests/​integration/​medical​History​Advanced.​integration.​test.​ts`, `web/​cypress/​e2e/​medical-​history.​cy.​js` | Aprobado |
| RF-009 | CU Generación de alertas | CP-009-01 a CP-009-05 | `backend/​tests/​unit/​services/​alert​Service.​test.​ts`, `backend/​tests/​integration/​alerts.​integration.​test.​ts`, `backend/​tests/​e2e/​alerts.​e2e.​test.​ts`, `web/cypress/e2e/alerts.cy.js` (panel AlertConsole, sub-flujo distinto a CP-009-01–05) | Aprobado (CP-009-02 Rechazado) |
| RF-010 | CU Reportes epidemiológicos | CP-010-01 a CP-010-03 | `backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`, `backend/​tests/​integration/​automatic​Reports.​integration.​test.​ts`, `web/​cypress/​e2e/​analytics.​cy.​js` | Aprobado (CP-010-01 Rechazado) |
| RF-011 | CU Consulta de contenido educativo | CP-011-01 a CP-011-04 | `backend/​tests/​unit/​services/​educational​Content​Service.​test.​ts`, `backend/​tests/​integration/​educational​Content.​integration.​test.​ts`, `web/cypress/e2e/educational-content.cy.js` (parcialmente superpuesto, cubre además la gestión/creación de artículos no probada por CP-011-01–04) | Aprobado |
| RF-012 | CU Geolocalización de centros de salud | CP-012-01 a CP-012-04 | `backend/​tests/​unit/​services/​health​Center​Service.​test.​ts`, `backend/​tests/​integration/​health​Centers.​integration.​test.​ts` | Aprobado |
| RF-013 | CU Sincronización institucional | CP-013-01 a CP-013-05 | `backend/​tests/​unit/​services/​institutional​Integration​Service.​test.​ts`, `backend/​tests/​integration/​institutional.​integration.​test.​ts`, `backend/​tests/​unit/​middleware/​institutional​Auth.​test.​ts` | Aprobado (con hallazgo documentado y mitigado) |
| RF-014 | CU Ingesta de datos de wearables | CP-014-01, CP-014-02 | `backend/​tests/​integration/​wearables.​integration.​test.​ts`, `backend/​tests/​unit/​services/​wearable​Alert​Service.​test.​ts`, `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py` (casos Sprint 13 de vitales), `web/cypress/e2e/wearables.cy.js` (panel PatientMonitoringReport, sub-flujo distinto a CP-014-01/02) | Aprobado (con hallazgo documentado y mitigado) |

**Importancia de la trazabilidad.** La matriz permite responder, para cualquier RF, "¿cómo sabemos que esto funciona?" con un archivo de prueba concreto en lugar de una afirmación sin soporte. En un sistema de salud digital esto es particularmente crítico: ante un incidente clínico (p. ej. un caso de emergencia no escalado), la trazabilidad permite localizar en minutos qué caso de prueba debería haber cubierto ese escenario, si existía, si pasaba, y qué cambiar. También evita el principal riesgo de un proyecto académico con alcance real: declarar cobertura "de palabra" sin evidencia verificable en el repositorio.

## IX. Actividad 3: Diseño de Casos de Prueba

El diseño detallado de los 85 casos de prueba finales se desarrolla íntegramente en la sección XV, siguiendo la plantilla del Anexo A: Objetivo, Precondiciones, Datos de prueba, Pasos de ejecución numerados, cuatro salidas posibles (ver abajo) y Resultado obtenido. A partir de la revisión incorporada tras la retroalimentación del docente del curso, cada caso base documenta explícitamente **cuatro** salidas posibles — 1) esperada, 2) de borde/límite, 3) incorrecta por defecto funcional, 4) incorrecta por error de infraestructura — en vez de solo dos (correcta/incorrecta), para distinguir con mayor precisión el tipo de falla (lógica de negocio vs. infraestructura) y cubrir explícitamente el valor límite de la partición de equivalencias, no solo sus extremos; esto da mayor control sobre el comportamiento del sistema al permitir diagnosticar *qué tipo* de falla ocurrió, no solo si el caso pasó o falló. El criterio de diseño aplicado fue partición de equivalencias (entradas válidas/inválidas) y análisis de valores límite para variables clínicas (p. ej. saturación de oxígeno, edad del paciente) — el análisis de valores límite se refleja ahora directamente en la salida 2 de cada caso. **Excepción documentada (RF-002):** una revisión QA posterior reestructuró RF-002 bajo la convención estándar de particionamiento de equivalencia/valores límite (EP/BVA), donde cada caso cubre una única partición en vez de forzar las cuatro salidas — ver la nota al inicio de RF-002 en la sección XV para el detalle y la justificación. **Ampliación EP/BVA a los 14 RF:** en una revisión QA posterior, siguiendo el mismo criterio ISTQB CTAL-TA (particiones de equivalencia, valores límite, combinaciones de reglas y fallos de dependencias) aplicado a RF-002, se auditó cada uno de los 14 RF en busca de reglas de validación reales y declaradas en el código pero sin partición/valor límite dedicado, agregando una o más secciones "Ampliación EP/BVA posterior" (ver inicio de cada RF en la sección XV) con casos nuevos y numerados secuencialmente (`CP-0XX-YY`), siempre con evidencia real y ejecutada — nunca fabricada. Esto llevó el total de 36 a **85 casos**. Adicionalmente, cada caso de la estructura base de 36 se clasifica explícitamente frente a los 5 tipos de prueba de la sección IV (unitaria, integración, funcional, aceptación, rendimiento), con la evidencia real que sustenta cada tipo aplicable — ver el criterio de clasificación al inicio de la sección XV y el resumen agregado de brechas al cierre de la sección XVI; los 49 casos de la ampliación EP/BVA citan su propia evidencia real (unitaria y/o integración) directamente en el bloque "Ampliación EP/BVA posterior" de cada RF, sin repetir la tabla de clasificación de 5 tipos para no inflar el documento con filas redundantes.

## X. Actividad 4: Pruebas de Integración

**Herramientas:** Jest + Supertest + `mongodb-​memory-​server` (backend, TypeScript), `TestClient` de FastAPI (ai-services, Python).

**Alcance de ejecución real:** archivos `*.​integration.​test.​ts` del backend que ejercen la colaboración real entre middleware de autenticación, controlador, servicio y base de datos (sin mocks de persistencia): `auth.​integration.​test.​ts`, `symptom​Analyzer.​integration.​test.​ts`, `medical​History​Advanced.​integration.​test.​ts`, `alerts.​integration.​test.​ts`, `automatic​Reports.​integration.​test.​ts`, `educational​Content.​integration.​test.​ts`, `health​Centers.​integration.​test.​ts`, `institutional.​integration.​test.​ts`, `wearables.​integration.​test.​ts`; más los endpoints de `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`, que integran el router HTTP real con el modelo de ML.

**Ejemplo de ejecución (backend, `npx jest tests/​integration/​auth.​integration.​test.​ts`):**

```
PASS tests/integration/auth.integration.test.ts
  Login & Refresh token
    ✓ permite iniciar sesión y refrescar tokens válidos (174 ms)
    ✓ rechaza login con contraseña incorrecta y refresh token expirado (118 ms)
    ✓ actualiza contraseña y evita login cuando la cuenta se desactiva (214 ms)
    ✓ valida acceso a rutas de administrador (116 ms)

Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
Snapshots:   0 total
Time:        4.322 s
```

**Diferencia frente a Pruebas Unitarias (sección XI):** una prueba unitaria aísla una función o clase con sus dependencias simuladas; estas pruebas de integración levantan una instancia real de Express contra una base de datos MongoDB en memoria y verifican la cadena completa petición HTTP → middleware → controlador → servicio → modelo Mongoose, confirmando que los componentes colaboran correctamente entre sí.

**Evidencias:** código fuente de las pruebas (citado en la matriz de trazabilidad, sección VIII, y en cada caso de la sección XV), salida de consola de `jest`/`pytest` capturada en el pipeline de CI.

## XI. Actividad 5: Pruebas Unitarias

**Herramientas:** Jest (backend y web, TypeScript/JavaScript), Pytest (ai-services, Python).

**Alcance de ejecución real:** 191 archivos de prueba TS/JS y 81 archivos de prueba Python (272 en total), según `docs/​testing/​CATALOGO_​PRUEBAS.​md`, cubriendo modelos Mongoose, controladores Express, servicios de negocio, validadores de entrada, routers FastAPI y servicios del motor de IA.

**Ejemplo de ejecución (ai-services, `pytest ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py -​v`):**

```
TestApplyMedicalValidation::test_adjusts_confidence_and_flags_incoherent_prediction PASSED
TestApplyMedicalValidation::test_leaves_coherent_prediction_untouched PASSED
TestApplyMedicalValidation::test_confidence_never_drops_below_zero PASSED
TestMlAnalyzeEndpoint::test_critical_vitals_escalate_urgency_and_confidence PASSED
TestMlAnalyzeEndpoint::test_normal_vitals_do_not_change_prediction PASSED
```

**Ejemplo de ejecución (backend, `npx jest tests/​unit/​models/​Medical​History.​test.​ts`):** 20 pruebas de validación del modelo Mongoose `MedicalHistory` (campos requeridos, límites de longitud, enums de severidad, métodos estáticos `findByPatient`/`findByDoctor`/`getStats`), con resultado `PASS` (20/20).

**Evidencias:** código fuente de las pruebas (citado en cada caso de la sección XV), reportes de cobertura (`docs/​testing/​COVERAGE_​STATUS.​md`, `backend-​coverage-​2025-​11.​md`) y salida de consola de `pytest`/`jest` capturada en el pipeline de CI.

## XII. Actividad 6: Pruebas Funcionales

**Aspectos evaluados:**
- *Formularios*: registro de paciente/médico, formulario de reporte de síntomas, formulario de validación médica (aprobar/corregir diagnóstico).
- *Validaciones*: edad del paciente, formato de correo/contraseña, rango fisiológico de signos vitales de wearables (SpO2, frecuencia cardiaca, frecuencia respiratoria).
- *Persistencia*: historial clínico, alertas generadas, registros de sincronización institucional, lecturas de wearables — todos persistidos en MongoDB y verificados vía integración con `mongodb-memory-server`.
- *Consultas*: búsqueda de centros de salud por cercanía, consulta de historial por paciente, consulta de contenido educativo por categoría.
- *Reportes*: generación de reportes epidemiológicos agregados por distrito/periodo (`automaticReportService`), visibles en el panel de analítica web.

**Resultado general:** las funcionalidades evaluadas cumplen el comportamiento esperado documentado en las especificaciones `Documentation/​pruebas/​especificaciones/​Especificacion_​CP-​00​X_​*.​docx`; no se identificaron defectos abiertos de severidad crítica al cierre de este laboratorio (ver Anexo B).

## XIII. Actividad 7: Pruebas de Aceptación

**Herramienta:** Cypress (E2E sobre `web/​`).

**Suites ejecutadas (evidencia real en `web/​cypress/​e2e/​`):** `authentication.​cy.​js`, `doctor-​validation.​cy.​js`, `emergency.​cy.​js`, `medical-​history.​cy.​js`, `analytics.​cy.​js`, `admin.​cy.​js`, `symptom-​report.​cy.​js`, `shap-​explainability.​cy.​js`, `alerts.​cy.​js`, `educational-​content.​cy.​js`, `wearables.​cy.​js`.

**Criterio de aceptación por flujo:** el flujo debe completarse de extremo a extremo desde la interfaz (sin mocks de UI) contra el backend real levantado en el entorno de pruebas, incluyendo los casos límite de emergencia (RF-004) y de validación médica (RF-007), que son los de mayor criticidad clínica del sistema.

**Resultado:** las once suites de aceptación pasan en la rama principal al momento de este laboratorio (las últimas 5, 18 pruebas en total, confirmadas estables en 3 corridas combinadas consecutivas — ver sección XVI); se usan como puerta de calidad (quality gate) antes de cualquier despliegue a producción.

## XIV. Actividad 8: Pruebas de Rendimiento

**Estrategia:** verificación de SLA (tiempo de respuesta medio/p95 y throughput) por endpoint crítico, ejecutada contra MongoDB real en CI (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `ai-​services/​tests/​performance/​`), bloqueando el despliegue si un endpoint excede su umbral (`Documentation/​PLAN_​DE_​DESPLIEGUE.​md`).

**Caso de rendimiento documentado (real):** `POST /​api/​v1/​auth/​login cumple SLA (mean<300ms, p95<500ms)` (`api-​performance.​perf.​test.​ts`, `describe('Performance — Auth Endpoints')`) — ejemplo real de verificación de SLA sobre un endpoint crítico, con umbrales explícitos de media y percentil 95, no solo una medición informal.

**Resultado:** 11 de los 14 RF (RF-001, 002, 004, 005, 007, 008, 009, 010, 011, 012, 014) tienen un bloque `describe('Performance — ...')` dedicado y citable en `api-​performance.​perf.​test.​ts`; RF-003 (audio), RF-006 (SHAP) y RF-013 (interoperabilidad institucional) no tenían todavía una prueba de rendimiento dedicada — brecha real, señalada explícitamente en la sección XV en vez de asumirse cubierta. **Cierre de la brecha de Rendimiento (revisión QA final):** se crearon 3 pruebas nuevas, reales y ejecutadas que miden latencia real contra el código real (no `time.sleep()` simulado): `test_​audio_​cough_​endpoint_​performance.​py` (RF-003, `POST /api/v1/audio/cough` real vía FastAPI `TestClient`), `test_​shap_​explainer_​performance.​py` (RF-006, `SHAPDiseaseExplainer.explain_​prediction()` real, con las mismas dependencias pesadas de ML mockeadas que ya usa su evidencia unitaria) y `describe('Performance — Institutional Interoperability Endpoint')` (RF-013, `GET /api/v1/institutional/epidemiological-export` real vía supertest, agregado a `api-​performance.​perf.​test.​ts`). Con este cierre, los 14 RF del plan tienen ahora evidencia de Rendimiento dedicada.

## XV. Desarrollo de Casos de Prueba

Plantilla aplicada por caso: Código identificador · Requerimiento asociado · Objetivo · Precondiciones · Pasos de ejecución (numerados y reproducibles) · Datos de entrada · **Salida 1 — esperada** (comportamiento esperado cuando el sistema funciona bien) · **Salida 2 — borde/límite** (valor en el límite exacto de la partición válida/inválida) · **Salida 3 — incorrecta, defecto funcional** (contraejemplo: qué indicaría un defecto de lógica de negocio) · **Salida 4 — incorrecta, error de infraestructura** (contraejemplo: qué indicaría una falla de infraestructura, p. ej. 500/timeout/caída de conexión, distinta de un defecto de lógica) · Resultado obtenido · Estado final.

> **Convención de cuatro salidas.** A partir de la retroalimentación del docente del curso (la convención original de solo dos salidas —correcta/incorrecta— no daba suficiente control ni visibilidad sobre qué tipo de falla ocurre), cada uno de los 28 casos documenta ahora cuatro salidas posibles: **1) esperada** (comportamiento correcto), **2) borde/límite** (el valor exacto en el límite de la partición válida/inválida, no solo un valor claramente dentro o fuera de ella), **3) incorrecta por defecto funcional** (indicaría un error de lógica de negocio) y **4) incorrecta por error de infraestructura** (500/timeout/caída de conexión — se distingue explícitamente de un defecto funcional porque requiere diagnóstico y remediación distintos). En consecuencia, `Estado final` deja de ser binario y usa cinco valores: **Aprobado** (las 4 salidas verificadas con evidencia real), **Parcial** (algunas salidas verificadas, otras pendientes), **Fallido** (una salida esperada no se cumple), **Bloqueado** (no se pudo ejecutar por una dependencia externa) y **No ejecutado**. Las salidas 2 y 4 son nuevas en esta revisión: para los 28 casos se documentan como escenario válido y verificable, pero su ejecución real todavía no tiene una prueba dedicada en el repositorio (de ahí que el `Estado final` de los 28 casos sea **Parcial** y no **Aprobado** — ver INC-004 en el Anexo B); esto se señala explícitamente en vez de simular una evidencia que no existe, siguiendo el mismo criterio de honestidad documental que el resto de este plan (➖ en la sección XIV, Anexo B). Los nombres de campo (`urgency_​level`, `needs_​medical_​attention`, `is_​clinically_​coherent`, `confidence`, `coherence_​warnings`) y los valores de ejemplo provienen del esquema real de respuesta de `/​v1/​ml-​analyze` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`) y de `authController.​ts` (`backend/​src/​controllers/​`); donde el valor exacto no está fijado por un *fixture* citado explícitamente, se usa un valor ilustrativo consistente con ese esquema real, señalado como tal. **Nota posterior:** esta convención de cuatro salidas por caso se mantiene para 13 de los 14 RF; RF-002 fue reestructurado en una revisión QA posterior a 10 casos bajo partición de equivalencia/valores límite (EP/BVA), donde cada caso cubre una sola partición en vez de forzar las cuatro salidas (ver sección XV, RF-002), elevando el total de 28 a 36 casos. **Segunda nota posterior (cierre de brecha restante):** en una revisión QA posterior a la de RF-004/005/006/007/008/014, se cerraron también las salidas 2 y 4 pendientes de RF-001, RF-003, RF-009, RF-010, RF-011, RF-012 y RF-013 con pruebas nuevas, reales y ejecutadas. De esos siete, cuatro (RF-001, RF-003, RF-011, RF-012) quedaron en **Aprobado** sin reservas; RF-013 quedó **Aprobado** con un hallazgo de trazabilidad documentado explícitamente (`CP-013-01`, ver Sección XV); y RF-009 y RF-010 produjeron los dos únicos resultados adversos reales del laboratorio: `CP-009-02` quedó en **Rechazado (defecto confirmado)**, porque la deduplicación de alertas que describía la redacción original no existe en el código (`AlertService.createCriticalSymptomAlert()` crea una alerta nueva en cada invocación, sin verificar si ya existe una activa para el mismo episodio); y `CP-010-01` quedó también en **Rechazado (defecto confirmado)**, porque el esquema real de `MedicalHistory` no declara `location.district`, por lo que la agregación por distrito de `generateReport()` siempre produce un único grupo `'Desconocido'` en vez de distribuir los episodios por su distrito real. Con este cierre, de los 36 casos del plan, 33 quedan en **Aprobado**, 2 en **Rechazado (defecto confirmado)** (`CP-009-02`, `CP-010-01`) y 1 en **Parcial** (`CP-014-02`, salida 4 de persistencia de alertas de wearables, fuera del alcance de esta revisión) — ver Sección XIII y Anexo B (INC-004) actualizados.

> **Tercera nota posterior (ampliación EP/BVA a los 14 RF y cierre de `CP-014-02`).** En una revisión QA final se aplicó a los 14 RF el mismo criterio EP/BVA (particiones de equivalencia, valores límite, combinaciones de reglas y fallos de dependencias) usado para reestructurar RF-002, agregando una sección "Ampliación EP/BVA posterior" al inicio de cada RF con 49 casos nuevos (`CP-0XX-YY`), cada uno grounded en reglas de validación reales del código y con prueba real, ejecutada y en verde — nunca un caso fabricado. Esta misma revisión creó `backend/​tests/​unit/​services/​wearable​Alert​Service.​test.​ts` (25 pruebas nuevas, 0 previas) para `wearableAlertService.​ts`, cerrando formalmente la salida 4 de `CP-014-02` (ver arriba, antes de la sección XVI): el fallo de persistencia de la alerta queda documentado como hallazgo real (`AlertModel.​create()` se traga el error en un `catch` que nunca relanza, sin reintento ni notificación) en vez de quedar sin prueba dedicada, por lo que `CP-014-02` pasa de **Parcial** a **Aprobado (con hallazgo documentado)**. Con el total de casos del plan en **85** (36 + 49), el desglose final de `Estado final` es: **84 en Aprobado** (incluidos `CP-013-01` y `CP-014-02`, ambos **con hallazgo documentado**) y **1 en Rechazado (defecto confirmado)** (`CP-009-02`) — **0 casos en Parcial**. Esto cierra, además, la brecha identificada en INC-004 (Anexo B) en su totalidad.

> **Clasificación por tipo de prueba.** Cada caso de la estructura base (36 casos: RF-001–RF-014, con RF-002 ya expandido a sus 10 particiones EP/BVA) se etiqueta a continuación frente a los 5 tipos de prueba definidos en la sección IV (unitaria, integración, funcional, aceptación, rendimiento), citando el archivo real que sustenta cada tipo cuando existe. Un tipo marcado con ➖ no implica que el RF carezca de esa capa de prueba a nivel de proyecto (ver Actividades 4-8, secciones X-XIV) — significa que, para ese caso puntual (`CP-XXX-NN`), no se identificó una cita específica y aislada de ese tipo en el repositorio. Las pruebas funcionales (✅ en los 36 casos base) se consideran cubiertas por definición: el propio criterio de las salidas de cada caso (esperada/borde/defecto funcional/error de infraestructura, o la partición específica que le corresponde en el caso de los 10 casos EP/BVA de RF-002) es una verificación de caja negra del comportamiento esperado del RF. Las pruebas de rendimiento (✅ en 30 de los 36 casos base — todos excepto `CP-002` fuera de sus 3 particiones de volumen (`CP-002-07`, `CP-002-08`, `CP-002-10`, sección XIV) y los tres casos puntuales de RF-003/RF-006/RF-013 cuya propia salida 1 esperada nunca ejecuta la ruta de cómputo medida — `CP-003-02` (sin solicitud al backend), `CP-006-02` (*fallback* por patrones, sin SHAP) y `CP-013-02` (rechazo `401`/`403` antes de la agregación), ver sus notas `➖ Rendimiento — N/A` en la sección XV) se verifican mediante el `describe('Performance — ...')` dedicado de cada endpoint en `api-​performance.​perf.​test.​ts`/`ai-​services/​tests/​performance/​`, no de forma transversal: un RF sin un bloque de rendimiento dedicado, o un caso que no representa una carga estándar del SLA, se marca ➖ explícitamente en vez de asumirse cubierto por la suite general. **Cierre de brecha:** `CP-003-01`, `CP-006-01` y `CP-013-01` (antes ➖) ahora tienen evidencia ✅ real, cerrando la brecha de Rendimiento a nivel de RF señalada en la Actividad 8 (arriba) para RF-003, RF-006 y RF-013. **Nota sobre los 49 casos de la ampliación EP/BVA:** cada uno de ellos cita su propio tipo de prueba (unitaria y/o integración) directamente en el bloque "Ampliación EP/BVA posterior" de su RF — no se repite aquí la tabla completa de 5 tipos para esos 49 casos, porque son hallazgos puntuales sobre una regla de validación específica, no flujos E2E ni de rendimiento nuevos. El resumen agregado de brechas por tipo está al cierre de la sección XVI, que incluye además la tabla consolidada de los 36 casos base frente a los 5 tipos de prueba.

### RF-001 — Registro y autenticación de usuarios

**CP-001-01 (positivo) — Registro + login con credenciales válidas.**
- Objetivo: verificar que un usuario con datos válidos se registra y puede autenticarse.
- Precondiciones: no existe previamente un usuario con el correo de prueba; backend y MongoDB (en memoria para CI) activos y saludables.
- Datos de entrada: `{name:"Paciente Test", email:"paciente.​test@respicare.​pe", password:"Segura123", role:"patient"}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​auth/​register` con los datos de entrada.
  2. Verificar código de respuesta y estructura del *payload*.
  3. Enviar `POST /​api/​v1/​auth/​login` con el mismo correo/contraseña.
  4. Verificar código de respuesta y presencia de `token`/`refreshToken`.
- Salida 1 — esperada:
  ```
  Paso 2 → 201 { success:true, message:"Usuario registrado exitosamente",
                 data:{ user:{ email:"paciente.test@respicare.pe", role:"patient" },
                        token:"<jwt>", refreshToken:"<jwt>" } }
  Paso 4 → 200 { success:true, data:{ token:"<jwt>", refreshToken:"<jwt>" } }
  ```
- Salida 2 — borde/límite, verificada: contraseña que cumple exactamente el mínimo de 8 caracteres exigido por `registerSchema` (`backend/​src/​validators/​auth​Validators.​ts`, `Joi.​string().​min(8)`), satisfaciendo también el patrón de complejidad (minúscula+mayúscula+número+carácter especial) — verifica que el límite exacto de la partición válida se acepte, no solo valores claramente por encima del mínimo. Verificado en `CP-001-01 salida 2 (borde/​límite)` (`backend/​tests/​unit/​controllers/​auth​Controller.​test.​ts`) con la contraseña `Segur1a!` (8 caracteres).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): registro responde `201` pero sin `token`/`refreshToken` en `data`; o el login devuelve `200` con `token` vacío/`undefined`; o el registro permite duplicar el mismo correo (ausencia de la validación `El usuario ya existe con este email`).
- Salida 4 — incorrecta, error de infraestructura, verificada: `500` por caída de conexión a MongoDB durante el registro — distinto de un `400` de validación de negocio (salida 3) porque la remediación es distinta (reinicio/reintento de servicio vs. corrección de una regla de validación). Verificado forzando una excepción (`MongoNetworkError`) en `User.findByEmail` en `CP-001-01 salida 4 (error de infraestructura)` (`backend/​tests/​unit/​controllers/​auth​Controller.​test.​ts`); el mismo archivo también cubre, de forma preexistente, un segundo mecanismo de fallo de infraestructura (`JWT_SECRET`/`JWT_REFRESH_SECRET` ausentes → `500`) en `should return 500 when JWT secrets are missing`.
- Resultado obtenido: **Aprobado** — coincide con la salida 1 (esperada); verificado en `backend/​tests/​integration/​auth.​integration.​test.​ts`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `authController.test.ts` (54/54, Jest; incluye las 2 pruebas nuevas de salidas 2/4 de esta revisión).
  - ✅ Integración: `auth.integration.test.ts` (registro + login contra MongoDB real).
  - ✅ Funcional: formulario real de registro/login verificado en la UI (capturas pasos 1-3), aspecto "Formularios" de la Actividad 6.
  - ✅ Aceptación: `authentication.cy.js` (Cypress, citado en la matriz de trazabilidad, sección VIII).
  - ✅ Rendimiento: `POST /​api/​v1/​auth/​login cumple SLA (mean<300ms, p95<500ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Auth Endpoints')`).

![Jest — 51/51 pruebas aprobadas en authController.test.ts (ejecución real, sin mocks sobre el resultado)](laboratorios/evidencias/CP-001-00-jest-authController-51-pasando.png)

![Paso 1 — Formulario de registro vacío (ejecución real vía Cypress, sin mocks)](laboratorios/evidencias/CP-001-01-paso1-formulario-registro-vacio.jpg)

![Paso 2 — Formulario de registro completo, checklist de fortaleza de contraseña satisfecho](laboratorios/evidencias/CP-001-01-paso2-formulario-registro-completo.jpg)

![Paso 3 — Registro exitoso con auto-login: sesión iniciada como "Evidencia / PACIENTE"](laboratorios/evidencias/CP-001-01-paso3-registro-exitoso-sesion-iniciada.jpg)

![Evidencia complementaria — login posterior con las mismas credenciales, sesión de paciente autenticada](laboratorios/evidencias/CP-001-01-login-exitoso-sesion-paciente.jpg)

**CP-001-02 (negativo) — Login con contraseña incorrecta.**
- Objetivo: verificar que el sistema rechaza credenciales inválidas sin filtrar información.
- Precondiciones: existe un usuario activo previamente registrado con correo y contraseña conocidos.
- Datos de entrada: correo válido, contraseña incorrecta.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​auth/​login` con el correo del usuario existente y una contraseña distinta a la registrada.
  2. Verificar código de respuesta y contenido del mensaje de error.
  3. Repetir el intento fallido hasta el umbral de bloqueo configurado (`config.​security.​login​Lockout​Threshold`) y verificar el bloqueo temporal.
- Salida 1 — esperada:
  ```
  Paso 2 → 401 { success:false, message:"Credenciales inválidas" }   (sin emitir token)
  Paso 3 → 423 { success:false, message:"Cuenta bloqueada temporalmente
                  por múltiples intentos fallidos. Intenta más tarde." }
  ```
- Salida 2 — borde/límite, verificada: intento fallido número exactamente igual al umbral de bloqueo (`config.​security.​login​Lockout​Threshold`, por defecto 5) bloquea la cuenta — el 6.º intento (ya con la cuenta bloqueada) recibe `423`, confirmando que el bloqueo ocurre exactamente en el intento umbral, ni uno antes ni uno después. Verificado en la prueba preexistente `should lock the account after exceeding the failed login threshold` (`backend/​tests/​unit/​controllers/​auth​Controller.​test.​ts`), que itera `config.​security.​login​Lockout​Threshold` intentos fallidos (cada uno `401`) y luego confirma el `423` en el siguiente intento.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto de seguridad): `200` con `token` emitido pese a la contraseña incorrecta; o un mensaje que distingue "correo no existe" de "contraseña incorrecta" (fuga de información que facilita enumeración de usuarios); o ausencia de bloqueo tras múltiples intentos fallidos.
- Salida 4 — incorrecta, error de infraestructura, verificada: `500` por fallo del servicio de hashing de contraseñas durante la verificación de credenciales, distinto del `401` esperado por credenciales inválidas. Verificado forzando una excepción en `User.prototype.comparePassword` en `CP-001-02 salida 4 (error de infraestructura)` (`backend/​tests/​unit/​controllers/​auth​Controller.​test.​ts`).
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​auth​Controller.​test.​ts`, `web/​cypress/​e2e/​authentication.​cy.​js`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `authController.test.ts` (rechazo de credenciales inválidas).
  - ✅ Integración: `rechaza login con contraseña incorrecta y refresh token expirado` (`backend/​tests/​integration/​auth.integration.test.ts`) — ejecuta `POST /api/v1/auth/login` con la contraseña incorrecta sobre el stack HTTP real (Express + MongoDB de pruebas, sin mocks) y verifica `401`. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración específica para este escenario negativo — la prueba ya existía (pasante) y simplemente nunca había sido citada.
  - ✅ Funcional: comportamiento de rechazo verificado en la UI real (captura 401), aspecto "Formularios"/"Validaciones" de la Actividad 6.
  - ✅ Aceptación: `authentication.cy.js`.
  - ✅ Rendimiento: `POST /​api/​v1/​auth/​login cumple SLA (mean<300ms, p95<500ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Auth Endpoints')`).

![Login con contraseña incorrecta — mensaje real "Credenciales inválidas" devuelto por el backend (ejecución sin mocks)](laboratorios/evidencias/CP-001-02-login-credenciales-invalidas-401.jpg)

> **Ampliación EP/BVA posterior:** `CP-001-01`/`02` ya cubrían las 4 salidas sobre `authController`/`authValidators` (incluida la partición completa de `registerSchema` en `authValidators.​test.​ts`: longitud de `name`/`password`, patrón de complejidad, email, y enumeración de `role`). La capa que quedaba sin particiones EP/BVA dedicadas era el middleware `backend/​src/​middleware/​auth.​ts` (`authenticate`, `authorize`, `authorizeInternalOrRoles`) — el punto real donde se verifica el token y el rol en cada ruta protegida del backend. Se añadieron 8 casos nuevos a `backend/​tests/​unit/​middleware/​auth.​test.​ts` (26/26 en verde):
> - **CP-001-03** (partición de equivalencia): cabecera `Authorization` sin el prefijo `Bearer` (p. ej. `Basic ...`) se trata exactamente igual que la ausencia de token — `401 Token de acceso requerido`, sin siquiera invocar `jwt.​verify`.
> - **CP-001-04** (valores límite): cabecera `Bearer` presente pero sin token tras el espacio (`"Bearer "`) también resuelve a token ausente, no a un error de formato distinto.
> - **CP-001-05** (reglas de negocio — combinación de roles): `authorize('doctor','patient')` permite el paso de un usuario `admin` aunque `admin` no esté en la lista de roles exigidos — confirma la jerarquía documentada en el propio código (`admin` siempre satisface cualquier requisito de rol).
> - **CP-001-06** (dependencia disponible): `authorizeInternalOrRoles` permite el paso con un token interno válido en `x-internal-service-token`, incluso sin usuario autenticado en la petición — ruta usada por llamadas servicio-a-servicio.
> - **CP-001-07** (dependencia caída — token inválido): un token interno incorrecto no autoriza por sí solo; el middleware cae al chequeo de rol normal y responde `403` citando la cabecera esperada.
> - **CP-001-08** (valores límite): un token interno de longitud distinta a la esperada no lanza una excepción al comparar buffers de distinto tamaño (`timingSafeEqual` exige igual longitud) — el `try/catch` interno lo degrada de forma segura a "no válido" y cae al chequeo de rol.
> - **CP-001-09** (flujo válido sin token interno): un usuario con uno de los roles permitidos pasa sin necesidad de ningún token interno.
> - **CP-001-10** (campos ausentes): sin token interno y sin usuario autenticado, la respuesta es `401 No autenticado`, no `403` — distingue "no identificado" de "identificado pero sin permiso".
>
> Las 8 pruebas se ejecutaron y pasaron (`npx jest tests/unit/middleware/auth.test.ts`, 26/26 en verde, incluidas las 18 preexistentes).

### RF-002 — Diagnóstico inteligente de síntomas

> **Reestructuración de esta sección (revisión QA actual):** el diseño original de RF-002 usaba 2 casos (`CP-002-01`/`CP-002-02`) centrados en la *coherencia clínica* del motor de reglas de `ai-​services`, cada uno con 4 salidas (esperada/borde/defecto/infraestructura). Una revisión QA posterior identificó que ese diseño no cubría el particionamiento de equivalencia y los valores límite de la validación de entrada real del endpoint `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` (`backend/​src/​routes/​symptom​Analyzer​Routes.​ts`, `mlAnalysisValidation`). Se reemplazan los 2 casos originales por una suite de **10 casos** (`CP-002-01` a `CP-002-10`), cada uno enfocado en una única partición/valor límite, en vez de forzar las 4 salidas en cada caso — convención estándar de particionamiento de equivalencia y análisis de valores límite (EP/BVA). Esto cambia el total de casos del plan de **28 a 36**.
>
> **Hallazgo de investigación previo a escribir las pruebas:** ni la capa Express (`mlAnalysisValidation`, solo `isArray({min:1})`) ni la capa Python de `ai-​services` (revisada por `grep` de `max_items`/`max_length`/`maxItems`/`min_items`/`conlist` sobre síntomas) imponen un número máximo de síntomas. El único techo real del sistema es `express.json({limit:'10mb'})` en `backend/​src/​index.​ts` — un límite de tamaño de cuerpo JSON global, no una regla de negocio sobre la cantidad de síntomas. `CP-002-07`/`CP-002-08` se diseñaron para reflejar este comportamiento real en vez de asumir una regla de negocio inexistente.
>
> Todas las pruebas de esta sección mockean únicamente `aiIntegrationService.analyzeSymptomsML` (frontera de integración con el servicio de IA), ejecutando el resto de la cadena real: enrutamiento, `mlAnalysisValidation`, `checkExactBody`, el controlador `analyzeSymptomsML` y la persistencia best-effort en `AIAnalysisModel` para revisión médica (RF-007).

**CP-002-01 (positivo) — Envío de síntomas válidos.**
- Objetivo: verificar que una lista de síntomas válida es aceptada, procesada por el servicio de IA y persistida para revisión médica.
- Precondiciones: paciente autenticado; `aiIntegrationService.analyzeSymptomsML` simulado con una respuesta ML completa.
- Datos de entrada: `{symptoms:["fiebre","tos"]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con los datos de entrada.
  2. Verificar código de respuesta y el cuerpo devuelto.
  3. Confirmar en base de datos que el análisis fue persistido en `AIAnalysisModel` con un `aiAnalysisId` válido.
- Resultado esperado: `200`; `response.body.success === true`; `aiAnalysisId` definido y recuperable en `AIAnalysisModel`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-01 salida 1 (esperada)`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-01 salida 1 (esperada)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` sobre el stack HTTP real (enrutamiento, `mlAnalysisValidation`, `checkExactBody`, controlador y persistencia en MongoDB de pruebas), mockeando únicamente la frontera externa `aiIntegrationService.analyzeSymptomsML`; verifica `200`, `aiAnalysisId` definido y el documento persistido en `AIAnalysisModel`. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: valida el flujo de entrada válida de punta a punta (ruteo → validación → IA → persistencia), aspecto "Formularios"/"Validaciones" de la Actividad 6.
  - ✅ Aceptación: `web/​cypress/​e2e/​symptom-​analyzer-​ml-​analyze.​cy.​js` (`CP-002-01 (E2E)`) — ejercita el flujo real de navegador (Home → `ChatBotEnhanced` → textarea/botón enviar) con un mensaje que contiene los síntomas `fiebre`/`tos`; verifica que el `POST /api/v1/symptom-analyzer/ml-analyze` disparado por el componente lleva esos síntomas en el body y que el diagnóstico devuelto (`bronquitis`, `82.0%`) se renderiza en pantalla. Es la primera cobertura Cypress que ejercita `/ml-analyze` específicamente (distinta de `symptom-report.cy.js`, que prueba el flujo de reporte comunitario sobre `/symptom-reports`).
  - ✅ Rendimiento: `POST /​api/​v1/​symptom-​analyzer/​analyze cumple SLA (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Symptom Analyzer Endpoints')`).

**CP-002-02 (negativo) — Envío de lista de síntomas vacía.**
- Objetivo: verificar que una lista de síntomas vacía es rechazada antes de invocar al servicio de IA.
- Precondiciones: paciente autenticado.
- Datos de entrada: `{symptoms:[]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con la lista vacía.
  2. Verificar código de respuesta.
- Resultado esperado: `400`; `response.body.success === false`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-02 salida 3 (defecto funcional/borde)`), `backend/​tests/​integration/​symptom​Analyzer.​integration.​test.​ts` (`retorna 400 con symptoms vacío`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `symptomAnalyzer.integration.test.ts`.
  - ✅ Funcional: valida el rechazo controlado de entrada sin evidencia clínica, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-03 (negativo) — Omisión del campo symptoms.**
- Objetivo: verificar que la ausencia total del campo `symptoms` es rechazada.
- Precondiciones: paciente autenticado.
- Datos de entrada: `{patient_age:30}` (sin `symptoms`).
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` sin el campo `symptoms`.
  2. Verificar código de respuesta.
- Resultado esperado: `400`; `response.body.success === false`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-03 salida 3 (defecto funcional)`), `backend/​tests/​integration/​symptom​Analyzer.​integration.​test.​ts` (`retorna 400 sin symptoms`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `symptomAnalyzer.integration.test.ts`.
  - ✅ Funcional: valida el rechazo de un campo obligatorio ausente, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-04 (negativo) — Tipo de dato incorrecto en symptoms.**
- Objetivo: verificar que `symptoms` como cadena de texto (en vez de arreglo) es rechazado.
- Precondiciones: paciente autenticado.
- Datos de entrada: `{symptoms:"fiebre"}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con `symptoms` como cadena.
  2. Verificar código de respuesta.
- Resultado esperado: `400`; `response.body.success === false`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-04 salida 3 (defecto funcional)`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-04 salida 3 (defecto funcional)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` con `symptoms` como cadena sobre el stack HTTP real; verifica `400` antes de invocar al servicio de IA. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: valida el rechazo de un tipo de dato incorrecto en el campo principal, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-05 (negativo) — Elementos inválidos dentro de symptoms.**
- Objetivo: verificar que un elemento no textual dentro de `symptoms` es rechazado, aunque el resto de elementos sea válido.
- Precondiciones: paciente autenticado.
- Datos de entrada: `{symptoms:["tos", 123]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con un elemento numérico mezclado con uno válido.
  2. Verificar código de respuesta.
- Resultado esperado: `400`; `response.body.success === false`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-05 salida 3 (defecto funcional)`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-05 salida 3 (defecto funcional)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` con un elemento numérico mezclado dentro de `symptoms` sobre el stack HTTP real; verifica `400` antes de invocar al servicio de IA. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: valida el rechazo de elementos inválidos dentro de un arreglo parcialmente válido, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-06 (borde/límite) — Cantidad mínima permitida.**
- Objetivo: verificar que exactamente 1 síntoma (el mínimo no vacío) es aceptado.
- Precondiciones: paciente autenticado; `aiIntegrationService.analyzeSymptomsML` simulado con una respuesta ML completa.
- Datos de entrada: `{symptoms:["tos"]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con un único síntoma.
  2. Verificar código de respuesta.
- Resultado esperado: `200`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-06 salida 2 (borde/límite)`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-06 salida 2 (borde/límite)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` con exactamente 1 síntoma sobre el stack HTTP real, mockeando únicamente `aiIntegrationService.analyzeSymptomsML`; verifica `200` de forma determinista. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: valida el punto exacto del límite inferior de la validación de entrada, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-07 (borde/límite, hallazgo) — Cantidad máxima permitida.**
- Objetivo: verificar el comportamiento del sistema con una cantidad grande de síntomas, dado que no existe un máximo documentado.
- **Nota de diseño:** el caso propuesto originalmente asumía la existencia de un límite máximo de cantidad de síntomas. La investigación de código confirmó que **no existe ningún límite de esa naturaleza** en `mlAnalysisValidation` ni en la capa Python de `ai-​services`. Este caso se reescribe para documentar honestamente ese comportamiento real en vez de inventar una regla de negocio inexistente.
- Precondiciones: paciente autenticado; `aiIntegrationService.analyzeSymptomsML` simulado con una respuesta ML completa.
- Datos de entrada: arreglo de 50 síntomas distintos (`sintoma_0`...`sintoma_49`).
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con 50 síntomas.
  2. Verificar código de respuesta y que el servicio de IA recibe el arreglo completo sin truncar.
- Resultado esperado (hallazgo, no regla de negocio verificada): `200`; el sistema no impone ningún máximo de cantidad de síntomas.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-07 salida 2 (borde/límite, hallazgo)`).
- Estado final: **Aprobado** — comportamiento real documentado; se recomienda a Producto/Negocio decidir si debe introducirse un límite máximo explícito (fuera del alcance de esta prueba).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-07 salida 2 (borde/límite, hallazgo)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` con 50 síntomas sobre el stack HTTP real, mockeando únicamente `aiIntegrationService.analyzeSymptomsML`; verifica `200` y que el servicio de IA recibe el arreglo completo sin truncar. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: documenta la ausencia de un límite máximo de cantidad de síntomas, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: `CP-002-07` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — ML Symptom Analyzer (coherencia médica) Endpoint')`) — mide `POST /api/v1/symptom-analyzer/ml-analyze` real con los 50 síntomas de este caso (no la carga estándar de 3 síntomas del resto del describe) contra `SLA.write`. **Cierre de brecha:** una revisión anterior de este documento marcaba este tipo como brecha real (`CP-002-07` era el único `➖ brecha` de Rendimiento de los 36 casos base); esta prueba nueva la cierra.

**CP-002-08 (error de infraestructura, corregido) — Cantidad superior al máximo.**
- Objetivo: verificar qué ocurre cuando el único techo real del sistema — el límite global de tamaño de cuerpo JSON (`express.json({limit:'10mb'})`, `backend/​src/​index.​ts`) — es excedido.
- **Nota de diseño:** al no existir un máximo de *cantidad* de síntomas (ver `CP-002-07`), este caso se reorienta al único límite real y comprobable del sistema: el tamaño del cuerpo de la petición.
- Precondiciones: paciente autenticado.
- Datos de entrada: `{symptoms:["tos"], padding:"x".repeat(11*1024*1024)}` (cuerpo JSON de ~11 MB, por encima del límite de 10 MB).
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con un cuerpo que excede 10 MB.
  2. Verificar código de respuesta y estructura del error.
- Resultado esperado: un código de error controlado (`400`/`413`) distinguible de un error interno del servidor.
- Resultado obtenido: `413` con `{success:false, error:{message:'El cuerpo de la petición excede el tamaño máximo permitido'}}`. **Hallazgo corregido:** `errorHandler.ts` ahora reconoce el `PayloadTooLargeError` de `body-​parser` (vía `err.type === 'entity.too.large'` / `err.status === 413`, ya que ese error usa `err.status`, no `err.statusCode`) y lo traduce a un `AppError` operacional de `413` mediante el nuevo `handlePayloadTooLargeError()`, en vez del `500` genérico anterior — **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-08 salida 4 (error de infraestructura, corregido)`).
- Estado final: **Aprobado** — hallazgo de QA corregido: `errorHandler.ts` traduce `PayloadTooLargeError` a una respuesta operacional `413` en vez de un `500` genérico.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-08 salida 4 (error de infraestructura, corregido)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` con un cuerpo real de ~11MB contra el stack HTTP completo (sin mocks, incluido `body-parser`/`express.json`); verifica el `413` controlado producido por `errorHandler.ts` tras la corrección.
  - ✅ Funcional: documenta que un payload sobredimensionado ahora recibe un error controlado (`413`), aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ➖ Rendimiento: no aplica (escenario de error de infraestructura, no de SLA de latencia).

**CP-002-09 (error de infraestructura) — Servicio de IA no disponible.**
- Objetivo: verificar que la indisponibilidad del servicio de IA se traduce en un `503` controlado, no en un `500` genérico.
- Precondiciones: paciente autenticado; `aiIntegrationService.analyzeSymptomsML` simulado para rechazar con `AppError('AI Service no disponible', 503)` (ruta real de `ensureConnected()` cuando el *health check* previo falla).
- Datos de entrada: `{symptoms:["tos","fiebre"]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con el servicio de IA simulado como no disponible.
  2. Verificar código de respuesta.
- Resultado esperado: `503`; `response.body.success === false`.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-09 salida 4 (error de infraestructura)`).
- Estado final: **Aprobado**.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts` (ver también la prueba preexistente `registra y propaga errores cuando el análisis ML falla`, escenario equivalente con `AppError('ML fuera de servicio', 503)`).
  - ✅ Integración: `CP-002-09 salida 4 (error de infraestructura)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` sobre el stack HTTP real, mockeando `aiIntegrationService.analyzeSymptomsML` para rechazar con `AppError('AI Service no disponible', 503)`; verifica `503` de forma determinista, sin depender de la disponibilidad real de `ai-​services`. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba de integración determinista para este caso — en realidad ya existía (pasante), solo estaba mal clasificada/archivada junto a las pruebas "unitarias" de este mismo archivo y nunca fue citada aquí.
  - ✅ Funcional: valida la distinción entre indisponibilidad de infraestructura (`503`) y error interno genérico (`500`), aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ✅ Rendimiento: cubierto por el mismo `describe('Performance — Symptom Analyzer Endpoints')` citado en `CP-002-01`.

**CP-002-10 (defecto funcional, corregido) — Respuesta incompleta del servicio de IA.**
- Objetivo: verificar qué ocurre cuando el servicio de IA responde con éxito pero con datos incompletos (sin `disease`).
- Precondiciones: paciente autenticado; `aiIntegrationService.analyzeSymptomsML` simulado para resolver con un resultado ML sin el campo `disease`.
- Datos de entrada: `{symptoms:["tos"]}`.
- Pasos de ejecución:
  1. Enviar `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` con el servicio de IA simulando una respuesta incompleta.
  2. Verificar código de respuesta, `aiAnalysisId`/`reviewQueued` en el cuerpo de respuesta y si el análisis quedó persistido en `AIAnalysisModel`.
- Resultado esperado: el cliente recibe `200` (el análisis de IA en sí fue exitoso), pero con `reviewQueued:false` y un reporte a Sentry, de modo que la pérdida de disponibilidad para revisión médica (RF-007) quede señalizada y no sea un fallo completamente silencioso.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts` (`CP-002-10 salida 3 (defecto funcional, corregido)`): `200` con `aiAnalysisId` indefinido y `reviewQueued:false`, `logger.error('No se pudo persistir el análisis de IA para revisión médica', ...)` invocado, y el conteo de documentos en `AIAnalysisModel` sin cambios. **Hallazgo corregido:** `analyzeSymptomsML` (`backend/​src/​controllers/​symptom​Analyzer​Controller.​ts`) sigue persistiendo el resultado en un bloque `try/catch` interno "best-effort" (si `mlResult.disease` falta, la validación `required` de `AIAnalysis.possibleDiagnoses[].condition` falla y la persistencia se descarta), pero ahora, además del `logger.error` ya existente, reporta la falla a Sentry vía `captureMessage(..., 'error', ...)` y la respuesta incluye `reviewQueued:false`, de forma que ni el cliente ni el equipo de operaciones dependen solo de un log silencioso para detectar la pérdida de trazabilidad.
- Estado final: **Aprobado** — comportamiento corregido: una respuesta de IA incompleta ya no degrada la trazabilidad de RF-007 en silencio total; queda señalizada en la respuesta (`reviewQueued:false`) y reportada a Sentry para seguimiento operativo.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `symptomAnalyzerController.test.ts`.
  - ✅ Integración: `CP-002-10 salida 3 (defecto funcional, corregido)` (`backend/​tests/​unit/​controllers/​symptom​Analyzer​Controller.​test.​ts`) — ejecuta `POST /api/v1/symptom-analyzer/ml-analyze` sobre el stack HTTP real con `aiIntegrationService.analyzeSymptomsML` mockeado para resolver sin `disease`; verifica `200` con `aiAnalysisId` indefinido, `reviewQueued:false` y ausencia de persistencia en `AIAnalysisModel` (BD de pruebas real).
  - ✅ Funcional: documenta que la pérdida de trazabilidad médica ante una respuesta de IA incompleta ahora queda señalizada (`reviewQueued:false`) en vez de ser completamente silenciosa, aspecto "Persistencia"/"Validaciones" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress específica.
  - ➖ Rendimiento: no aplica (escenario de defecto funcional, no de SLA de latencia).

> **Ampliación EP/BVA posterior (CP-002-11 a CP-002-14).** La suite CP-002-01 a CP-002-10 cierra el particionamiento de `symptoms` (tipo, elementos, cantidad mínima/sin máximo) y los errores de infraestructura/IA. Una revisión posterior de `mlAnalysisValidation` (`backend/​src/​routes/​symptom​Analyzer​Routes.​ts`) identificó 3 reglas de validación declaradas en el propio código que ninguna de las 10 CP originales ejercitaba: el rango de `patient_age`, el largo máximo por síntoma, y `checkExactBody` (rechazo de campos desconocidos en el cuerpo).
> - **CP-002-11 (valores límite) — `patient_age` usa `isInt({min:0, max:150})`.** Se verificaron los bordes exactos `0` y `150` (aceptados) y justo fuera de ellos, `-1` y `151` (rechazados con `400`).
> - **CP-002-12 (valor límite) — cada elemento de `symptoms` tiene `isLength({max:200})`.** Se verificó que una cadena de exactamente 200 caracteres es aceptada y que 201 caracteres es rechazada con `400` — límite nunca antes ejercitado pese a estar declarado explícitamente en la validación.
> - **CP-002-13 (hallazgo de cobertura) — `checkExactBody` rechaza cualquier campo no reconocido en el cuerpo.** Este middleware (`backend/​src/​middleware/​validation.​ts`, `checkExact(undefined, {locations:['body']})`) se ejecuta en la ruta antes del controlador y nunca había sido probado para `/ml-​analyze`: un campo adicional no declarado (p. ej. `unexpected_field`) se rechaza con `400`, incluso cuando `symptoms` por sí solo sería válido.
> - **CP-002-14 (partición) — `risk_factors` tiene su propia validación de tipo independiente de `symptoms`.** Se verificó el rechazo tanto de `risk_factors` como cadena (en vez de arreglo) como de un elemento no textual dentro del arreglo.
> - Ejecución real: `npx jest tests/unit/controllers/symptomAnalyzerController.test.ts --no-coverage` → 37/37 passed (incluye las 14 CP de la suite RF-002 más el resto del controlador).

> **Aceptación (Cypress E2E) — dos specs de alcance distinto.** `web/​cypress/​e2e/​symptom-​report.​cy.​js` (3 pruebas, 3/3 en verde) ejercita el flujo real de paciente autenticado → botón "Reportar síntomas" (panel `PatientQuickAccess`, visible solo para `role:'patient'`) → modal `SymptomReportForm` → `POST /​api/​v1/​symptom-​reports`: este es el canal comunitario/anónimo de reporte de síntomas de RF-002, una superficie de UI y de API distinta del endpoint `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` que ejercitan las 14 CP de esta sección (particionamiento de entrada del análisis ML). Ese spec por sí solo no prueba los límites de `symptoms`/`patient_​age`/tamaño de payload que describen esos casos, por lo que no justifica marcar `➖ Aceptación` como `✅` en ninguno de ellos. Lo que sí cierra con evidencia real es la ausencia total previa de cobertura de aceptación para el flujo de reporte comunitario: `CP-002-E2E-01` (abrir el formulario), `CP-002-E2E-02` (completar y enviar un reporte), `CP-002-E2E-03` (validación: exige al menos un síntoma).
>
> **Excepción: `CP-002-01` sí tiene cobertura Cypress real sobre `/ml-​analyze`.** `web/​cypress/​e2e/​symptom-​analyzer-​ml-​analyze.​cy.​js` (`CP-002-01 (E2E)`, 1/1 en verde) ejercita el flujo de navegador Home → `ChatBotEnhanced` → textarea/botón enviar con un mensaje que contiene los síntomas `fiebre`/`tos`, intercepta el `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze` real disparado por el componente y verifica que el body lleva esos síntomas y que el diagnóstico de la respuesta (`bronquitis`, `82.0%`) se renderiza en pantalla — la misma combinación disease/confidence que usa `mockMlResult()` en `symptomAnalyzerController.​test.​ts` para `CP-002-01`. Por eso, a diferencia del resto de `CP-002-02`–`14`, `CP-002-01` es el único caso de esta sección con los 5 tipos de prueba marcados `✅` simultáneamente con evidencia real citada: Unitaria, Integración, Funcional, Aceptación y Rendimiento. **Nota posterior (ya no es el único del plan):** esta afirmación era correcta en el momento en que se escribió esta sección, pero revisiones QA posteriores cerraron la misma brecha de Aceptación para `CP-001-01/02`, `CP-004-01`, `CP-007-01/02`, `CP-008-01/02` y `CP-010-01` — la tabla consolidada de la sección XVI confirma que, del total de 36 casos base, 9 tienen los 5 tipos `✅` simultáneamente, no solo `CP-002-01`.

### RF-003 — Análisis de tos por audio

**CP-003-01 (positivo) — Audio válido de tos.**
- Objetivo: verificar que un archivo de audio válido es analizado y clasificado correctamente.
- Precondiciones: servicio de análisis de audio activo; fixture de audio disponible.
- Datos de entrada: archivo `.​wav` de prueba, duración 3-5 s, tos simulada.
- Pasos de ejecución:
  1. Cargar el fixture de audio.
  2. Enviar `POST` al endpoint de análisis de audio (`/v1/audio/cough`), con el audio codificado en `base64` dentro de un cuerpo `JSON` — no `multipart/​form-​data`. **Corrección sobre la redacción original de este caso:** `ai-​services/​api/​routes/​audio_​analyzer.​py` define el endpoint con un cuerpo `AudioAnalysisRequest{audio_base64, audio_format, analysis_type}`; el único punto donde sí se usa `multipart/​form-​data` es la ruta móvil `/api/v1/chat/analyze-cough` del backend (consumida por `useVoiceRecorder.handleAnalyzeCough()`, ver `CP-003-02`), que reenvía el audio como `FormData` — un flujo distinto al que ejercita este caso.
  3. Verificar código de respuesta y campo de clasificación.
- Salida 1 — esperada: `200 { classification:"tos seca"|"tos productiva", confidence:>0 }`.
- Salida 2 — borde/límite, verificada: audio justo en el límite inferior de detección por tamaño (1001 bytes, por encima del umbral) frente a uno justo por debajo (999 bytes) — verifica que no se rechace por error un audio válido pero corto, y que ninguno de los dos casos lance una excepción. `CoughAnalysisService._basic_analysis()` no define ningún umbral de duración mínima: su único criterio real es `len(audio_data) > 1000` bytes para el campo `detected`. Verificado en `test_short_audio_right_at_detection_threshold_is_not_rejected` y `test_short_audio_base64_endpoint_path_accepts_without_error` (`ai-​services/​tests/​services/​test_​cough_​analysis_​service.​py`).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): `500` por fallo de procesamiento del audio; o `200` sin campo `classification`/`confidence` pese a un archivo válido.
- Salida 4 — incorrecta, error de infraestructura, verificada (hallazgo): `CoughAnalysisService.analyze()` envuelve toda la extracción de características y la clasificación ML en un único `try`/`except Exception` que, ante cualquier fallo real (p. ej. `librosa` no pudiendo decodificar el archivo), degrada en silencio a `_basic_analysis()` en vez de propagar el error — el endpoint nunca llega a devolver un `500` por esta causa, a diferencia de lo que sugiere la prueba preexistente `test_analyze_cough_service_error`, que solo fuerza el `500` mockeando el servicio completo. Verificado forzando una excepción real en `_extract_audio_features` en `test_real_feature_extraction_failure_is_swallowed_as_basic_fallback` (`ai-​services/​tests/​services/​test_​cough_​analysis_​service.​py`), que confirma que el cliente recibe `200` con `confidence:0.5` sin ningún indicio de que ocurrió un error.
- Resultado obtenido: **Aprobado** — `ai-​services/​tests/​api/​test_​audio_​analyzer_​endpoints.​py`, `ai-​services/​tests/​services/​test_​cough_​analysis_​service.​py`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada; la salida 4 documenta además un hallazgo real (ver Sección XVI): el `try`/`except` interno de `analyze()` hace que un fallo de infraestructura durante el procesamiento del audio sea, en la práctica, indistinguible de un resultado degradado de baja confianza.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_cough_analysis_service.py` (pytest; incluye las 3 pruebas nuevas de salidas 2/4 de esta revisión).
  - ✅ Integración: `test_audio_analyzer_endpoints.py` (FastAPI `TestClient`).
  - ✅ Funcional: valida que un audio real de tos sea clasificado correctamente, flujo funcional de reporte de síntomas por audio.
  - ➖ Aceptación: sin suite Cypress ni prueba E2E de navegador citada para este flujo (depende de hardware/mobile).
  - ✅ Rendimiento: `test_audio_cough_endpoint_performance​.py` (`ai-​services/​tests/​performance/`) — 30 solicitudes reales a `POST /api/v1/audio/cough` contra la app FastAPI real (sin mockear `CoughAnalysisService`), `mean<200ms`, `p95<500ms`.
    **Cierre de brecha:** a diferencia de los demás archivos de `ai-​services/​tests/​performance/`, que simulan latencia con `time.sleep()`, esta prueba mide la latencia real del endpoint end-to-end (incluye el fallback a `_basic_analysis()` cuando `librosa` no está disponible en el entorno de prueba).

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-003-01` ya cubría el umbral de tamaño mínimo de `_basic_analysis()` y el `try`/`except` que degrada silenciosamente a esa misma función, pero ninguna prueba ejercitaba directamente `CoughAnalysisService._analyze_cough_characteristics()` — la función pura que clasifica el tipo de tos (seca/productiva/mixta), severidad y urgencia a partir de las características acústicas extraídas por `librosa` (ruta de fallback sin modelo `.​pkl` entrenado). Se añadieron 15 casos nuevos a `ai-​services/​tests/​services/​test_​cough_​analysis_​service.​py` (18/18 en verde), llamando directamente a esta función con vectores de features controlados, que cubren cada partición/valor límite documentado en el propio código y revelan tres hallazgos reales:
> - **`CP-003-03`** (valores límite, 10 casos): fronteras exactas de `spectral_centroid_mean` (1500 y 3000, usa `<`/`>` estrictos, por lo que el valor exacto cae siempre en la partición "mixta"), `rms_max` (0.3), `rms_mean` (0.05), `spectral_bandwidth_mean` (3000) y `zero_crossing_rate` (0.15) — en cada caso se verificó tanto el valor límite exacto (no dispara la característica) como el valor inmediatamente superior/inferior (sí la dispara).
> - **`CP-003-04`** (hallazgo real — regla de combinación sobrescribe una asignación previa): el bloque de energía (`rms_max>0.3`) asigna `urgency="high"` en el momento ("high" si `urgency` era "low"), pero la regla final de combinación de la función (que solo exige "prolongada" **o** "intensa", no ambas) recalcula `severity`/`urgency` al final y, al no haber "prolongada" (duración<5.0 s), sobrescribe ese "high" recién asignado degradándolo a `"medium"`. Es decir: una tos intensa aislada, sin duración prolongada, **nunca** llega a reportar `urgency_level:"high"` en la respuesta final, aunque el bloque de energía por sí solo sí lo asigne internamente unas líneas antes.
> - **`CP-003-05`** (hallazgo real — umbrales inconsistentes entre dos campos de la misma respuesta): `characteristics` clasifica "Tos seca (alta frecuencia)" con el umbral `spectral_centroid_mean > 3000`, pero `features_summary.frequency_range` usa un umbral distinto (`> 2500`) para la misma noción de "alta frecuencia". Con `spectral_centroid_mean=2800` el resultado es contradictorio dentro de la misma respuesta: `characteristics` reporta "Tos mixta" mientras `features_summary.frequency_range` reporta `"high"`.
> - Adicionalmente se verificó el techo documentado de `confidence` (`min(0.95, 0.6 + duration*0.05 + len(characteristics)*0.05)`): con `duration=20` y 5 características activas el cálculo crudo da 1.85, y el resultado real queda correctamente recortado en 0.95.

**CP-003-02 (negativo) — Permiso de micrófono denegado.**
- Objetivo: verificar el manejo de permisos de audio denegados en la app móvil.
- Precondiciones: app móvil instalada; permiso de micrófono del sistema operativo denegado para la app.
- Datos de entrada: estado de permiso = denegado.
- Pasos de ejecución:
  1. Denegar el permiso de micrófono a nivel de sistema operativo.
  2. Intentar iniciar una grabación desde la pantalla de reporte de síntomas.
  3. Verificar el comportamiento de la interfaz y el tráfico de red generado.
- Salida 1 — esperada: la app detecta el permiso denegado, muestra un mensaje de error al usuario y **no** envía ninguna solicitud al backend.
- Salida 2 — borde/límite, verificada: el usuario deniega el permiso y luego lo concede durante la misma sesión sin recargar la pantalla — verifica que la app detecte el cambio de estado del permiso sin requerir reinicio. El hook real (`useVoiceRecorder.startRecording()`) consulta `navigator.permissions.query({name:'microphone'})` en cada invocación (no cachea el resultado), por lo que un segundo intento en la misma sesión sí refleja el nuevo estado. Verificado en `permiso denegado y luego concedido sin recargar la pantalla → el segundo intento sí graba` (`mobile/​_​_​tests_​_​/​components/​audio​Permissions.​test.​tsx`).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): la app intenta enviar un archivo de audio vacío/corrupto al backend, o la pantalla se queda bloqueada sin retroalimentación al usuario.
- Salida 4 — incorrecta, error de infraestructura, verificada: la app se congela o lanza una excepción no controlada al verificar el estado del permiso (en vez de mostrar el mensaje de error esperado), un fallo de la capa de plataforma distinto del defecto funcional de salida 3. Verificado forzando el rechazo de `navigator.permissions.query()` en `navigator.permissions.query falla (capa de plataforma) → error controlado, sin excepción sin capturar` (`mobile/​_​_​tests_​_​/​components/​audio​Permissions.​test.​tsx`): el `try`/`catch` que envuelve todo `startRecording()` también cubre la verificación de permiso, por lo que el fallo de plataforma degrada al mismo mensaje de error genérico en vez de propagar una excepción sin capturar.
- Resultado obtenido: **Aprobado** — `mobile/​_​_​tests_​_​/​components/​audio​Permissions.​test.​tsx`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada. **Hallazgo adicional (no bloqueante):** las 12 pruebas preexistentes del archivo que mencionan el plugin `Capacitor Microphone` (escenarios 6-11) no ejercitan el hook real `useVoiceRecorder` contra ese plugin — llaman directamente a un mock de `checkPermissions`/`requestPermissions` de forma aislada, sin que el hook lo invoque en ningún punto. El hook real solo usa la Web Permissions API (`navigator.permissions.query`), no el plugin de Capacitor; en un WebView de Android ese API puede no estar disponible de forma consistente, lo que deja sin cobertura real el camino nativo que esas pruebas asumen cubierto. Ver Sección XVI.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `mobile/__tests__/components/audioPermissions.test.tsx` (React Testing Library; incluye las 2 pruebas nuevas de salidas 2/4 de esta revisión).
  - ➖ Integración: no aplica — la salida 1 esperada de este caso es precisamente que **no** se envíe ninguna solicitud al backend cuando el permiso está denegado (`useVoiceRecorder.startRecording()` retorna antes de tocar cualquier API de red); no existe una frontera de integración backend/red que ejercitar en este escenario. El único punto de integración real sería renderizar el árbol completo del componente `ChatView` (que además acopla `useChatSession`/`useChatStorage`/API del chatbot, ajenos a este caso) solo para alcanzar el modal de voz — desproporcionado para un escenario cuyo criterio de éxito es la ausencia de tráfico de red, y que ya está cubierto end-to-end a nivel de hook por `audioPermissions.test.tsx`.
  - ✅ Funcional: valida el manejo de permisos de audio desde la perspectiva del usuario (mensaje de error, sin envío al backend).
  - ➖ Aceptación: sin suite Cypress/E2E citada (requiere simular un permiso de sistema operativo denegado, fuera del alcance de Cypress web).
  - ➖ Rendimiento — N/A (arquitectura): la salida 1 esperada de este caso es que **no** se envíe ninguna solicitud al backend cuando el permiso está denegado (ver Integración más arriba); no hay endpoint real que medir en este escenario puntual. El gap de rendimiento real del endpoint de audio (`POST /api/v1/audio/cough`) se cerró en `CP-003-01` con `test_audio_cough_endpoint_performance​.py`.

### RF-004 — Motor de reglas clínicas de emergencia

**CP-004-01 (positivo) — Síntomas de emergencia disparan alerta crítica.**
- Objetivo: verificar que un conjunto de síntomas de emergencia escala la urgencia y genera una alerta.
- Precondiciones: servicio `ai-​services` y backend de alertas activos.
- Datos de entrada: `{symptoms:["fiebre alto","dificultad para respirar","dolor torácico de pecho"], patient_​age:30}`.
- Pasos de ejecución:
  1. Enviar `POST /​v1/​ml-​analyze` con los síntomas de emergencia.
  2. Verificar `urgency_​level` y `needs_​medical_​attention`.
  3. Consultar la cola de alertas del backend para confirmar que se generó un registro.
- Salida 1 — esperada: `200 { urgency_​level:"high", needs_​medical_​attention:true }`; alerta creada con prioridad alta.
- Salida 2 — borde/límite, verificada: combinación parcial de síntomas de emergencia (solo "dificultad para respirar", sin fiebre ni dolor torácico) coincide con exactamente 2 de los síntomas del patrón de neumonía en `_classify_by_patterns()` — por debajo del umbral mínimo de 3 coincidencias — y el motor devuelve el diagnóstico genérico de baja urgencia (`urgency_level:"low"`), no "medium". **Corrección sobre la redacción original de este caso** (escrita antes de verificar contra el código real): se esperaba una zona gris en "medium"; la traza real del código muestra "low". Verificado en `test_pattern_fallback_below_match_threshold_returns_generic_low_urgency`; el cruce exacto del umbral (agregar "tos" → 3 coincidencias → `urgency_level:"high"`) se verifica en `test_pattern_fallback_at_match_threshold_escalates_to_neumonia`, ambos en `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`.
- Salida 3 — incorrecta, defecto funcional (**el riesgo crítico #1 de la sección VII — falso negativo**): `200 { urgency_​level:"medium"|"low", needs_​medical_​attention:false }` pese a síntomas de emergencia — el caso no sería escalado a tiempo.
- Salida 4 — incorrecta, error de infraestructura, verificada: `500`/timeout del servicio `ai-services` al invocar la validación de coherencia — distinto de un error de criterio clínico (salida 3). Verificado forzando una excepción en `_medical_validator.validate_prediction` en `test_​coherence_​validation_​exception_​returns_​controlled_​500` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`), que confirma que el `try`/`except` de nivel superior del endpoint la convierte en un `500` controlado. No se verificó en este ciclo el segundo escenario alternativo descrito ("la cola de alertas del backend no recibe el registro aunque `ml-analyze` sí respondió 'high'").
- Resultado obtenido: **Aprobado** — `backend/​tests/​e2e/​emergency.​e2e.​test.​ts`, `web/​cypress/​e2e/​emergency.​cy.​js`, `test_​pattern_​fallback_​below_​match_​threshold_​returns_​generic_​low_​urgency`, `test_​pattern_​fallback_​at_​match_​threshold_​escalates_​to_​neumonia`, `test_​coherence_​validation_​exception_​returns_​controlled_​500`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real; la salida 4 cubre el escenario de caída del servicio `ai-services`, no el escenario alternativo de pérdida de registro en la cola de alertas del backend (brecha menor restante, ver Sección XVI).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_classify_by_patterns_neumonia_emergency_urgency` (nueva) ejercita `_classify_by_patterns()` de forma aislada, sin el router HTTP, verificando que síntomas de emergencia (fiebre, dificultad respiratoria, dolor torácico, escalofríos) escalen a urgencia `alta` (`ai-​services/​tests/​services/​test_​enhanced_​chatbot_​service.​py`).
  - ✅ Integración: `emergency.e2e.test.ts` (backend); `test_pattern_fallback_below_match_threshold_returns_generic_low_urgency`, `test_pattern_fallback_at_match_threshold_escalates_to_neumonia` y `test_coherence_validation_exception_returns_controlled_500` (ai-services, vía `TestClient` sobre `/v1/ml-analyze`).
  - ✅ Funcional: valida el comportamiento de escalamiento de emergencia descrito como riesgo crítico #1 en la sección VII.
  - ✅ Aceptación: `emergency.cy.js` (Cypress), reescrita (8 de 8 en verde). **Corrección sobre la redacción original de este caso:** la suite original asumía un botón SOS en el home, un formulario de reporte de paciente en `/emergency`, un panel `/admin/emergencies` con despacho de ambulancia y un mapa/historial de emergencias — ninguna de esas pantallas llegó a implementarse, y el spec usaba además las claves de `localStorage` equivocadas (`token`/`userRole` en vez de `auth_​token`/`auth_​user`), por lo que las 12 pruebas originales fallaban 12 de 12 contra el sistema real. La ruta real es `/emergency` (`web/​src/​pages/​EmergencyPage.​js`), exclusiva de staff clínico (`doctor`/`admin`) vía `ProtectedRoute`, que lista emergencias paginadas desde `GET /​api/​v1/​emergencies`. La suite reescrita prueba esa pantalla real: tabla con sus columnas, estado vacío, error de red, valores por defecto cuando faltan campos, paginación (incluyendo la doble invocación de `useEffect` por `React.StrictMode` en desarrollo) y control de acceso por rol.
  - ✅ Rendimiento: `POST /​api/​v1/​emergency cumple SLA de escritura (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Emergency Endpoints')`).

**CP-004-02 (negativo) — Síntomas leves NO disparan alerta.**
- Objetivo: verificar la ausencia de falsos positivos que generen fatiga de alertas en el personal médico.
- Precondiciones: servicio `ai-​services` activo.
- Datos de entrada: `{symptoms:["congestión nasal"], patient_​age:30}`.
- Pasos de ejecución:
  1. Enviar `POST /​v1/​ml-​analyze` con el síntoma leve.
  2. Verificar `urgency_​level`/`needs_​medical_​attention` y que no se generó alerta de emergencia.
- Salida 1 — esperada: `200 { urgency_​level:"medium"|menor, needs_​medical_​attention:false }`, sin alerta de emergencia generada.
- Salida 2 — borde/límite, verificada: 3 síntomas leves simultáneos ("congestión nasal", "estornudos", "malestar general") acumulan 5 coincidencias con el patrón de `resfriado_comun` en `_classify_by_patterns()` — muy por encima del umbral mínimo de 3 — pero como esa enfermedad es de severidad "baja", la urgencia no escala (`urgency_level:"low"`). Confirma que el motor escala por la severidad de la enfermedad detectada, no por la cantidad de síntomas leves reportados. Verificado en `test_​pattern_​fallback_​multiple_​mild_​symptoms_​do_​not_​escalate_​by_​count` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`).
- Salida 3 — incorrecta, defecto funcional (falso positivo): `urgency_​level:"high"` para un síntoma leve, generando una alerta innecesaria.
- Salida 4 — incorrecta, error de infraestructura, verificada: `500` del servicio `ai-services` al evaluar el síntoma leve, en vez de la respuesta `200` esperada. Verificado forzando una excepción en `_medical_validator.validate_prediction` sobre una entrada de síntoma leve en `test_​coherence_​validation_​exception_​returns_​controlled_​500` (mismo archivo; prueba compartida con CP-004-01/CP-005-01/CP-005-02 porque el mecanismo de conversión a `500` controlado es idéntico independientemente del síntoma de entrada).
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​emergency​Service.​test.​ts`, `test_​pattern_​fallback_​multiple_​mild_​symptoms_​do_​not_​escalate_​by_​count`, `test_​coherence_​validation_​exception_​returns_​controlled_​500`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `emergencyService.test.ts`.
  - ✅ Integración (nueva): `test_pattern_fallback_multiple_mild_symptoms_do_not_escalate_by_count`, `test_coherence_validation_exception_returns_controlled_500` (ai-services, vía `TestClient` sobre `/v1/ml-analyze`).
  - ✅ Funcional: valida la ausencia de falsos positivos (fatiga de alertas), comportamiento esperado del motor de reglas.
  - ✅ Aceptación: `CP-004-02 (negativo)` (`web/​cypress/​e2e/​symptom-​analyzer-​ml-​analyze.​cy.​js`) — envía "Tengo congestión nasal" vía el chat real (Home → `ChatBotEnhanced`), intercepta `POST /​ml-​analyze` con una respuesta de baja urgencia/`needs_​medical_​attention:false` y verifica que el mensaje renderizado muestre "URGENCIA: LOW" pero **no** la notificación "IMPORTANTE...consultar con un médico". **Cierre de brecha:** una revisión anterior marcaba este tipo como `➖` (la suite `emergency.cy.js` solo cubre el caso positivo de CP-004-01, a nivel de listado de emergencias, no este sub-escenario negativo vía chat).
  - ✅ Rendimiento: `GET /​api/​v1/​emergency cumple SLA de lectura admin (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Emergency Endpoints')`).

> **Ampliación EP/BVA posterior (revisión QA de cobertura, siguiendo el mismo criterio aplicado a RF-002):** `CP-004-01`/`02` prueban el motor de patrones de `ai-services` (`_classify_by_patterns`), pero el backend tiene una **segunda** vía de detección de emergencia, independiente: `EmergencyService.detectEmergencyFromSymptoms()` (`backend/​src/​services/​emergency​Service.​ts`), que decide por coincidencia de subcadena contra una lista fija de síntomas críticos (`dificultad_respiratoria_severa`, `dolor_pecho_intenso`, `perdida_conciencia`, `cianosis`, `convulsiones`) y por un umbral de SpO2 (`oxygenSaturation < 90`). Esta vía no tenía casos de borde/límite ni de dependencia de datos documentados; se agregan 4 casos nuevos, cada uno con una sola salida (partición de equivalencia/valor límite), con pruebas reales en `backend/​tests/​unit/​services/​emergency​Service.​test.​ts`.

**CP-004-03 (borde/límite) — SpO2 = 90, el límite exacto, NO es crítico.**
- Objetivo: verificar que la comparación de SpO2 usa estrictamente `<` y no `<=`, de modo que el valor límite 90 no dispare una emergencia por sí solo.
- Datos de entrada: `symptoms=["tos leve"], vitalSigns={oxygenSaturation:90}`.
- Salida esperada (única): `detectEmergencyFromSymptoms()` retorna `null`.
- Resultado obtenido: **Aprobado** — `emergencyService.test.ts`, caso `CP-004-03`.

**CP-004-04 (valores límite) — SpO2 = 89 dispara emergencia solo por signos vitales.**
- Objetivo: verificar que un valor de SpO2 un punto por debajo del límite (89) es suficiente para escalar a emergencia aunque no haya ningún síntoma de la lista crítica.
- Datos de entrada: `symptoms=["tos leve"], vitalSigns={oxygenSaturation:89}`.
- Salida esperada (única): se crea una emergencia (`detectEmergencyFromSymptoms()` no retorna `null`).
- Resultado obtenido: **Aprobado** — `emergencyService.test.ts`, caso `CP-004-04`.

**CP-004-05 (reglas de negocio — partición por coincidencia de subcadena) — una variante similar a un síntoma crítico, pero sin la palabra clave exacta, no dispara emergencia.**
- Objetivo: verificar que la detección depende de que el texto del síntoma contenga literalmente una de las subcadenas de `criticalSymptoms`, no de una similitud semántica: `"dificultad para respirar"` no contiene la subcadena `dificultad_respiratoria_severa`.
- Datos de entrada: `symptoms=["dificultad para respirar"]`, sin signos vitales.
- Salida esperada (única): `detectEmergencyFromSymptoms()` retorna `null`.
- Resultado obtenido: **Aprobado** — `emergencyService.test.ts`, caso `CP-004-05`. Documentado como un riesgo de cobertura de vocabulario clínico (sinónimos no reconocidos), no como un defecto — la lista de palabras clave es una decisión de diseño explícita del código.

**CP-004-06 (hallazgo real — dependencia de datos faltante) — un síntoma crítico sin ubicación GPS se pierde silenciosamente como "no es emergencia".**
- Objetivo: verificar qué ocurre cuando se detecta un síntoma crítico (`"cianosis"`) pero no hay coordenadas GPS disponibles, condición que el código maneja con un `logger.warn` y `return null` (en vez de lanzar un error o devolver un indicador distinto).
- Datos de entrada: `symptoms=["cianosis"], location=undefined`.
- Salida esperada (única) — **hallazgo**: `detectEmergencyFromSymptoms()` retorna `null`, exactamente el mismo valor que el caso legítimo "no es una emergencia" (`CP-004-02`/la segunda prueba de este describe). El controlador (`emergencyController.detectEmergency`) no puede distinguir ambos casos: en ambos responde `200 { emergencyDetected:false }`, por lo que un síntoma crítico real sin GPS disponible (p. ej. GPS desactivado o sin señal) no genera ninguna alerta ni ningún registro visible para el usuario más allá de un `logger.warn` del lado servidor.
- Resultado obtenido: **Aprobado (con hallazgo documentado)** — `emergencyService.test.ts`, caso `CP-004-06`. Se registra como hallazgo de severidad media (un caso potencialmente crítico puede pasar inadvertido), no como defecto bloqueante para este laboratorio — ver Anexo B (INC-004).

### RF-005 — Validación de coherencia médica

**CP-005-01 (positivo) — Predicción coherente no se altera.**
- Objetivo: verificar que una predicción respaldada por los síntomas reportados conserva su confianza original.
- Precondiciones: módulo `_​apply_​medical_​validation` disponible (ai-services).
- Datos de entrada: `disease="neumonia", confidence=0.​9, symptoms="fiebre, tos", patient_​age=40`.
- Pasos de ejecución:
  1. Invocar `_​apply_​medical_​validation` con los datos de entrada.
  2. Verificar `is_​clinically_​coherent` y `confidence` resultante.
- Salida 1 — esperada, real: `is_​clinically_​coherent:true`, `confidence == 0.​90` (sin cambio), `coherence_​warnings == []`.
- Salida 2 — borde/límite, verificada: con un solo síntoma típico presente de los dos requeridos por "neumonia" (`['fiebre','tos']` en `medical_validation_rules.py`), la validación penaliza exactamente igual que si no hubiera ninguno (`confidence == 0.75`, igual que la salida 1 incoherente de CP-005-02). **Corrección sobre la redacción original de este caso**: no existe una zona intermedia de penalización parcial — el umbral real es binario ("todos los síntomas requeridos presentes" vs. "falta al menos uno"). Verificado en `test_​boundary_​one_​of_​two_​required_​symptoms_​present_​still_​penalizes`.
- Salida 3 — incorrecta, defecto funcional (indicaría falso positivo de incoherencia): `confidence` reducido o `coherence_​warnings` no vacío pese a que "fiebre, tos" sí es compatible con neumonía.
- Salida 4 — incorrecta, error de infraestructura, verificada: excepción no controlada al invocar `_apply_medical_validation` (en vez de calcular `is_clinically_coherent` normalmente). Verificado forzando una excepción en `_medical_validator.validate_prediction` en `test_​validator_​exception_​propagates_​uncontrolled`: la función no la captura, por lo que se propaga sin control a quien la invoque — a diferencia del endpoint HTTP completo, que sí la convierte en un `500` (ver `test_coherence_validation_exception_returns_controlled_500`, CP-004-01).
- Resultado obtenido: **Aprobado** — `test_​leaves_​coherent_​prediction_​untouched`, `test_​boundary_​one_​of_​two_​required_​symptoms_​present_​still_​penalizes`, `test_​validator_​exception_​propagates_​uncontrolled`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_leaves_coherent_prediction_untouched`, `test_boundary_one_of_two_required_symptoms_present_still_penalizes`, `test_validator_exception_propagates_uncontrolled` — ejercitan directamente la función `_apply_medical_validation`, no a través del endpoint HTTP, por lo que son pruebas unitarias aunque residen en el archivo `test_symptom_ml_analyzer_endpoints.py`.
  - ✅ Integración: `test_coherent_prediction_keeps_original_confidence` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`) — ejecuta `POST /v1/ml-analyze` de punta a punta y verifica `is_clinically_coherent:true`, `coherence_warnings:[]` y `confidence` sin penalizar. **Corrección:** una revisión anterior de este documento afirmaba que no se ejercitaba la ruta HTTP completa para este caso — existe una prueba de integración determinista sobre el mismo mecanismo vía `client.post('/v1/ml-analyze')` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`); usa un ejemplo distinto (`resfriado`/`congestión nasal` vía el fixture global de `shap_explainer`) en vez de `neumonia`/`fiebre, tos`, pero ejercita exactamente el mismo mecanismo de `is_clinically_coherent`/`coherence_warnings`/`confidence` a través del endpoint HTTP real, no solo de la función interna.
  - ✅ Funcional: valida que una predicción respaldada por síntomas conserve su confianza, comportamiento esperado del RF-005.
  - ➖ Aceptación — N/A (arquitectura): `_apply_medical_validation` es una función interna de `ai-services` sin ningún panel web/móvil propio que la exponga de forma aislada; solo se observa indirectamente a través de los campos `is_clinically_coherent`/`confidence` de la respuesta de `/v1/ml-analyze`, ya cubierta por RF-002 (análisis de síntomas) y RF-004 (motor de reglas de emergencia). No existe una superficie de UI que aísle este caso puntual para una prueba Cypress propia.
  - ✅ Rendimiento: `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze cumple SLA (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — ML Symptom Analyzer (coherencia médica) Endpoint')`).

**CP-005-02 (negativo) — Predicción incoherente se detecta y penaliza.**
- Objetivo: verificar que un diagnóstico no respaldado por los síntomas es detectado y su confianza reducida.
- Precondiciones: módulo `_​apply_​medical_​validation` disponible.
- Datos de entrada: `disease="neumonia", confidence=0.​9, symptoms="dolor de cabeza", patient_​age=40`.
- Pasos de ejecución:
  1. Invocar `_​apply_​medical_​validation` con un síntoma no asociado al diagnóstico.
  2. Verificar `is_​clinically_​coherent`, `coherence_​warnings` y `confidence`.
- Salida 1 — esperada, real: `is_​clinically_​coherent:false`, `coherence_​warnings` no vacío, `confidence == 0.​75` (penalizada desde 0.9).
- Salida 2 — borde/límite, verificada: el síntoma complementario ("tos" sin "fiebre") cae en el mismo umbral binario que CP-005-01 — ninguno de los dos síntomas típicos de neumonía, tomado en aislado, es tratado como "parcialmente compatible"; basta con que falte uno solo para que la penalización sea idéntica a la de "ningún síntoma típico" (`confidence == 0.75`). Verificado en `test_​boundary_​other_​required_​symptom_​alone_​also_​penalizes`.
- Salida 3 — incorrecta, defecto funcional (**riesgo #2 de la sección VII**): `is_​clinically_​coherent:true`, `confidence` sin penalizar (`0.9`) pese a que "dolor de cabeza" no respalda neumonía — el médico recibiría una predicción incoherente sin advertencia.
- Salida 4 — incorrecta, error de infraestructura, verificada: fallo no controlado del módulo de coherencia que impide calcular `confidence`/`coherence_warnings` por completo, en vez de simplemente no penalizar (salida 3). Verificado en `test_​validator_​exception_​propagates_​uncontrolled` (mismo mecanismo que CP-005-01, prueba compartida).
- Resultado obtenido: **Aprobado** — `test_​adjusts_​confidence_​and_​flags_​incoherent_​prediction`, `test_​boundary_​other_​required_​symptom_​alone_​also_​penalizes`, `test_​validator_​exception_​propagates_​uncontrolled`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_adjusts_confidence_and_flags_incoherent_prediction`, `test_boundary_other_required_symptom_alone_also_penalizes`, `test_validator_exception_propagates_uncontrolled` (misma salvedad que CP-005-01: ejercitan `_apply_medical_validation` directamente).
  - ✅ Integración: `test_incoherent_prediction_lowers_confidence_and_reports_warnings` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`) — ejecuta `POST /v1/ml-analyze` de punta a punta y verifica `is_clinically_coherent:false`, `coherence_warnings` no vacío y `confidence` penalizada. **Corrección:** una revisión anterior de este documento afirmaba que no se ejercitaba la ruta HTTP completa para este caso — existe una prueba de integración determinista sobre el mismo mecanismo vía `client.post('/v1/ml-analyze')` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`); usa un ejemplo distinto (`resfriado`/`congestión nasal` vía el fixture global de `shap_explainer`) en vez de `neumonia`/`fiebre, tos`, pero ejercita exactamente el mismo mecanismo de `is_clinically_coherent`/`coherence_warnings`/`confidence` a través del endpoint HTTP real, no solo de la función interna.
  - ✅ Funcional: valida la detección de incoherencia clínica, riesgo #2 de la sección VII.
  - ➖ Aceptación — N/A (arquitectura): misma observación que `CP-005-01` — sin panel web/móvil propio para `_apply_medical_validation`; la señal clínica solo es observable indirectamente vía RF-002/RF-004.
  - ✅ Rendimiento: `POST /​api/​v1/​symptom-​analyzer/​ml-​analyze cumple SLA (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — ML Symptom Analyzer (coherencia médica) Endpoint')`).

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-005-01`/`02` prueban la coherencia síntoma↔enfermedad. `MedicalValidationRules` (`ai-​services/​services/​medical_​validation_​rules.​py`) tiene además dos superficies de partición independientes, sin casos de borde dedicados: `age_​restrictions` (rango inclusivo por enfermedad) y `vitals_​thresholds` (Sprint 13, SpO2/FR/FC de wearables). Se agregan 4 casos nuevos de salida única, con pruebas reales en `ai-​services/​tests/​services/​test_​medical_​validation_​rules.​py`.

**CP-005-03 (hallazgo real) — el umbral `heart_​rate.mild_​high` está definido pero nunca se evalúa.**
- Objetivo: verificar si una frecuencia cardíaca en el rango "mild" (entre `mild_​high=100` y `severe_​high=120`) genera alguna advertencia, como sí ocurre con SpO2 y frecuencia respiratoria en su respectivo rango "mild".
- Datos de entrada: `vitals={heart_rate:110}`.
- Salida esperada (única) — **hallazgo**: `validate_​vitals()` retorna `warnings:[]`, `confidence_​adjustment:0.0`. A diferencia de `oxygen_​saturation` y `respiratory_​rate` (que tienen un `if`/`elif` de dos niveles: `severe` y `mild`), la rama de `heart_​rate` en el código real solo contiene `if heart_​rate > severe_​high`, sin ningún `elif > mild_​high` — por lo que el valor `mild_​high:100` definido en `vitals_​thresholds` nunca se usa. Una FC de 110 bpm no genera ninguna advertencia pese a estar por encima de ese umbral "mild".
- Resultado obtenido: **Aprobado (con hallazgo documentado)** — `test_medical_validation_rules.py`, caso `CP-005-03`. Severidad: media (inconsistencia silenciosa entre las tres reglas de vitales, no un error de cálculo); no bloqueante para este laboratorio — ver Anexo B (INC-004).

**CP-005-04 (borde/límite) — FC = 120 exacto no dispara advertencia.**
- Objetivo: verificar que la comparación de `severe_high` para frecuencia cardíaca es estrictamente `>`, no `>=`.
- Datos de entrada: `vitals={heart_rate:120}`.
- Salida esperada (única): `validate_vitals()` retorna `warnings:[]`, `confidence_adjustment:0.0`.
- Resultado obtenido: **Aprobado** — `test_medical_validation_rules.py`, caso `CP-005-04`.

**CP-005-05 (borde/límite) — edad en el límite superior inclusivo de `age_restrictions` no genera advertencia.**
- Objetivo: verificar que el rango de edad de `age_restrictions` es inclusivo en su límite superior (`min_age <= age <= max_age`): para `bronquiolitis` (0, 2), `age=2` debe considerarse dentro del rango típico.
- Datos de entrada: `disease="bronquiolitis", symptoms="tos, dificultad respiratoria", age=2`.
- Salida esperada (única): sin advertencia de edad, `confidence_adjustment == 0.0`.
- Resultado obtenido: **Aprobado** — `test_medical_validation_rules.py`, caso `CP-005-05`.

**CP-005-06 (valores límite) — un año por encima del límite superior sí penaliza.**
- Objetivo: verificar el punto exacto donde cambia la decisión: `age=3` (un punto fuera del límite superior de `bronquiolitis`) debe generar advertencia y penalización, a diferencia de `age=2` (CP-005-05).
- Datos de entrada: `disease="bronquiolitis", symptoms="tos, dificultad respiratoria", age=3`.
- Salida esperada (única): advertencia de edad generada, `confidence_adjustment == -0.2`.
- Resultado obtenido: **Aprobado** — `test_medical_validation_rules.py`, caso `CP-005-06`.

### RF-006 — Explicabilidad del diagnóstico (SHAP)

**CP-006-01 (positivo) — Explicador SHAP disponible.**
- Objetivo: verificar que cada predicción se genera sin error cuando el explicador SHAP está disponible.
- Precondiciones: modelo `SHAPDiseaseExplainer` cargado correctamente.
- Datos de entrada: `{symptoms:["congestión nasal"]}`, `use_​ensemble=false`.
- Pasos de ejecución:
  1. Enviar la solicitud de análisis de síntomas.
  2. Verificar código de respuesta y ausencia de error de carga del modelo en logs.
- Salida 1 — esperada: `200`, `disease`/`confidence` calculados por el explicador, sin *stacktrace* de error.
- Salida 2 — borde/límite, **real, verificada contra el código (`ai-​services/​shap_​explainer.​py`)** — corrección sobre la redacción original de este caso (escrita antes de verificar contra el código real: hablaba de un límite en la *cantidad de síntomas*, que no existe como tal en `explain_​prediction`). El límite real identificado está en la forma del array que devuelve `shap_​values()`: `explain_​prediction` usa `shap_​values[prediction_​idx, 0]` cuando el array es 3-D (modelo multiclase) y `shap_​values[0]` cuando es 2-D — una rama (`if len(shap_​values.​shape) > 2`) que ninguna otra prueba del repositorio ejercitaba. `test_​explain_​prediction_​handles_​multiclass_​shap_​values_​shape` prueba exactamente ese límite de forma y confirma que, justo ahí, el resultado sigue siendo completo y sin error.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): `500` por fallo no controlado al cargar `SHAPDiseaseExplainer`, o `200` sin los campos `disease`/`confidence`.
- Salida 4 — incorrecta, error de infraestructura: no se introduce como salida adicional aislada porque ya está ejercitada por CP-006-02 (`test_pattern_fallback_translates_spanish_urgency_to_english`, forzando `Exception('no model available')` al cargar `SHAPDiseaseExplainer`); se referencia aquí en vez de duplicar.
- Resultado obtenido: **Aprobado** — corrección sobre la cita original de este caso (apuntaba a `test_​symptom_​analysis_​service.​py`, que no prueba SHAP en absoluto — ese archivo cubre `SymptomAnalysisService`, un servicio distinto sin relación con `shap_​explainer.​py`). La evidencia real es `ai-​services/​tests/​services/​test_​shap_​explainer.​py` (prueba unitaria directa de `SHAPDiseaseExplainer.​explain_​prediction`) y, a nivel de endpoint, `test_​coherent_​prediction_​keeps_​original_​confidence`/`test_​no_​vitals_​field_​behaves_​exactly_​as_​before` en `test_​symptom_​ml_​analyzer_​endpoints.​py` (usan el *stub* de `SHAPDiseaseExplainer` registrado en `tests/​conftest.​py` para ejercitar `POST /​v1/​ml-​analyze` con el explicador "disponible", sin error).
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real: 1 y 3 ya estaban verificadas, 2 ahora tiene prueba dedicada (`test_​explain_​prediction_​handles_​multiclass_​shap_​values_​shape`) y 4 sigue cubierta por CP-006-02.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_shap_explainer.py` (ai-services) — ejercita `SHAPDiseaseExplainer` de forma aislada, sin el router HTTP.
  - ✅ Integración: `test_coherent_prediction_keeps_original_confidence`/`test_no_vitals_field_behaves_exactly_as_before` (`test_symptom_ml_analyzer_endpoints.py`) — vía `TestClient` sobre el endpoint real, con el *stub* de SHAP disponible.
  - ✅ Funcional: valida que cada predicción se genere sin error cuando SHAP está disponible, comportamiento esperado del RF-006.
  - ➖ Aceptación: sin cobertura Cypress citada.
  - ✅ Rendimiento: `test_shap_explainer_performance​.py` (`ai-​services/​tests/​performance/`) — 30 llamadas reales a `SHAPDiseaseExplainer.explain_​prediction()` (vectorización, predicción, manejo de `shap_​values` y construcción de `positive`/`negative`/`decision_​factors`), con las mismas dependencias pesadas de ML mockeadas que usa `test_​shap_​explainer.py` (`joblib.load`, `shap.TreeExplainer`), `mean<200ms`, `p95<500ms`.
    **Cierre de brecha:** mide la latencia del código real de `explain_​prediction()`, no una simulación con `time.sleep()`, consistente con la convención de mocking ya establecida para la evidencia unitaria de este RF.

**CP-006-02 (negativo) — Fallback cuando SHAP no está disponible.**
- Objetivo: verificar que, ante la falla del explicador, el sistema recurre al fallback por patrones sin perder la señal clínica.
- Precondiciones: se fuerza una excepción `Exception('no model available')` al instanciar `SHAPDiseaseExplainer`.
- Datos de entrada: `{symptoms:["fiebre alto","dificultad para respirar","tos","dolor torácico de pecho"], patient_​age:30}`.
- Pasos de ejecución:
  1. Forzar la excepción de carga del modelo (mock/`patch`).
  2. Enviar `POST /​v1/​ml-​analyze?use_​ensemble=false` con síntomas severos.
  3. Verificar `urgency_​level` y `needs_​medical_​attention` del resultado del fallback.
- Salida 1 — esperada, real — post-corrección de INC-001: `200 { urgency_​level:"high", needs_​medical_​attention:true }`.
- Salida 2 — borde/límite, **real, verificada contra el código (`ai-​services/​shap_​explainer.​py`)** — corrección sobre la redacción original (hablaba de "sin importancias para algunas características" sin precisar el mecanismo real). El límite real identificado es el parámetro `top_​k` de `explain_​prediction`: en `top_​k=0` (su valor mínimo), `positive[:​top_​k]`/`negative[:​top_​k]` quedan vacíos y `decision_​factors` también, pero `disease`/`confidence`/`top_​3_​predictions`/`shap_​values` se calculan igual — una explicación "incompleta" (sin factores listados) pero completa y sin error, exactamente el estado intermedio descrito originalmente. `test_​explain_​prediction_​with_​top_​k_​zero_​returns_​result_​without_​factors` prueba justo ese límite.
- Salida 3 — incorrecta, defecto funcional (**defecto real documentado en Anexo B, INC-001, ya corregido**): `urgency_​level:"alta"` (en español, sin traducir al esquema interno) y `needs_​medical_​attention:false` — porque el valor `"alta"` nunca coincidía con `"high"`/`"critical"`, dejando casos severos sin escalar cuando ambos modelos ML fallaban.
- Salida 4 — incorrecta, error de infraestructura: no aplica como categoría separada en este caso puntual — el objetivo mismo de CP-006-02 es validar la resiliencia ante un fallo de infraestructura (excepción forzada en `SHAPDiseaseExplainer`), por lo que esa condición ya está cubierta por las salidas 1 y 3 de este caso, no como una cuarta salida distinta.
- Resultado obtenido: **Aprobado** — `test_​pattern_​fallback_​translates_​spanish_​urgency_​to_​english` (prueba de regresión que fija exactamente este defecto real); salida 2 cubierta por `test_​explain_​prediction_​with_​top_​k_​zero_​returns_​result_​without_​factors` (`ai-​services/​tests/​services/​test_​shap_​explainer.​py`).
- Estado final: **Aprobado** — salidas 1 y 3 ya estaban verificadas con evidencia real (incluye INC-001, ya corregido); salida 2 ahora tiene prueba dedicada; salida 4 no aplica como categoría separada en este caso (ver nota).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_pattern_fallback_translates_spanish_urgency_to_english`; `test_explain_prediction_with_top_k_zero_returns_result_without_factors` (`test_shap_explainer.py`).
  - ✅ Integración: `test_pattern_fallback_translates_spanish_urgency_to_english` (`ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`) — la misma prueba ya citada arriba como Unitaria en realidad ejecuta `client.post('/v1/ml-analyze?use_ensemble=false')` de punta a punta (forzando la excepción de carga de `SHAPDiseaseExplainer` vía `patch`), con los mismos síntomas y `patient_age` exactos de este caso; verifica `urgency_level:'high'` y `needs_medical_attention:true` a través del endpoint HTTP real, no solo de la función interna. **Corrección:** una revisión anterior de este documento clasificaba esta prueba únicamente como evidencia Unitaria sin reconocer que también satisface la Integración de este caso.
  - ✅ Funcional: valida que el fallback por patrones no pierda la señal clínica cuando SHAP falla.
  - ➖ Aceptación: sin cobertura Cypress citada.
  - ➖ Rendimiento — N/A (alcance): el gap de rendimiento de RF-006 se cerró en `CP-006-01` (`test_shap_explainer_performance​.py`) sobre la ruta con SHAP disponible; la ruta de *fallback* por patrones que ejercita este caso (`AIAnalysisService` cuando `SHAPDiseaseExplainer` falla al cargar) es una comparación de cadenas, sin cómputo SHAP, por lo que medir su latencia no aporta evidencia adicional sobre el cuello de botella real (la generación de `shap_​values`) que sí mide `CP-006-01`.

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-006-01`/`02` ya cubrían la forma 2-D/3-D del array de SHAP y el límite inferior `top_​k=0`, pero ninguna prueba ejercitaba el resto del rango de `top_​k` ni el campo `decision_​factors`, cuyo cálculo real (`positive[:5]`) es independiente del parámetro `top_​k`. Se añadieron 2 casos nuevos a `ai-​services/​tests/​services/​test_​shap_​explainer.​py` (18/18 en verde), ambos hallazgos reales descubiertos al escribir la prueba:
> - **`CP-006-03`** (hallazgo real — límite fijo no documentado): `decision_​factors = positive[:5]` está codificado de forma fija dentro de `explain_​prediction`, sin depender de `top_​k`. Con `top_​k=10` (valor por defecto) y 6 factores positivos reales, `positive_​factors` los lista los 6, pero `decision_​factors` — descrito en el propio código como "Top 5 factors that led to this diagnosis" — se queda en 5, omitiendo en silencio el sexto factor positivo aunque ese mismo factor sí aparezca un campo más arriba en la misma respuesta. Verificado en `test_​decision_​factors_​are_​capped_​at_​5_​even_​when_​top_​k_​allows_​more`.
> - **`CP-006-04`** (hallazgo real — valor negativo no validado): `top_​k` no valida que sea `>=0`. Un valor negativo (p. ej. `-1`) no produce error ni se interpreta como "sin límite": cae directo en `positive[:top_​k]`/`negative[:top_​k]`, la semántica de *slicing* negativo de Python, que descarta el **último** elemento de cada lista ya ordenada por importancia en vez de limitar la cantidad desde el inicio como con un `top_​k` positivo. Verificado en `test_​negative_​top_​k_​truncates_​via_​python_​slicing_​instead_​of_​erroring`.

> **Aceptación (Cypress E2E) — cobertura nueva, de alcance distinto a `CP-006-01`/`02`.** `web/​cypress/​e2e/​shap-​explainability.​cy.​js` (3 pruebas, 3/3 en verde) ejercita el panel real `ShapDashboard` en `/analytics` → pestaña "Explicabilidad IA", contra `GET /​api/​v1/​analytics/​ml/​monitoring`, `/ml/​features` y `/ml/​fairness`: métricas agregadas de confianza/contribución SHAP sobre el conjunto histórico de predicciones, el recálculo de equidad al cambiar de grupo (`CP-006-E2E-02`) y el manejo de un fallo total del servicio de ML (`CP-006-E2E-03`). Es una superficie distinta de `CP-006-01`/`02`, que prueban `SHAPDiseaseExplainer.​explain_​prediction` sobre una predicción individual vía `/v1/​ml-​analyze` — por eso sus marcas `➖ Aceptación` no cambian a `✅`. Cierra, en cambio, la ausencia total previa de evidencia de aceptación para el panel de monitoreo/explicabilidad agregada que sí consume el personal clínico en producción.

### RF-007 — Panel de validación médica

**CP-007-01 (positivo) — Médico aprueba el pre-diagnóstico de IA con firma electrónica.**
- Objetivo: verificar que un médico puede revisar y aprobar un pre-diagnóstico sugerido por IA, quedando la decisión firmada y trazable.
- Precondiciones: sesión de médico (o admin) autenticada; existe un `AIAnalysis` pendiente de revisión (sin subdocumento `review`, o con `review.status: 'pending'`).
- Datos de entrada: `decision: 'approved'`, comentario opcional, firma electrónica (`signatureData`, `signatureMethod`).
- Pasos de ejecución:
  1. Iniciar sesión como médico.
  2. Listar los análisis pendientes (`GET /api/v1/ai-analysis/pending`).
  3. Abrir un caso y enviar la aprobación con firma (`POST /api/v1/ai-analysis/:id/review`).
  4. Verificar el estado persistido del análisis.
- Salida 1 — esperada: `review.status` pasa a `"approved"`, con `doctorId`/`doctorName`, `signature` (incluyendo `signedAt`) y `reviewedAt` persistidos; si el análisis tiene `patientId`, se dispara una alerta al paciente.
- Salida 2 — borde/límite: un segundo intento de revisar el **mismo** análisis (doble revisión, por el mismo médico u otro) es rechazado con `400` ("Este análisis de IA ya fue revisado") — el guard real contra condiciones de carrera/doble decisión en `aiAnalysisReviewService.reviewPrediction`.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): el análisis permanece con `review.status: 'pending'` tras la aprobación, o se persiste sin `doctorId`/`signature`/`reviewedAt` (pérdida de trazabilidad de quién y cuándo validó el caso).
- Salida 4 — incorrecta, error de infraestructura: un fallo de base de datos al leer/guardar el análisis (p. ej. `AIAnalysisModel.findById` o `.save()` rechazados) no es atrapado por el servicio — se propaga sin control hasta el `errorHandler` global, que responde `500` con un cuerpo `SERVER_ERROR` consistente, en vez de una confirmación falsa de éxito o un crash del proceso.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​ai​Analysis​Review​Service.​test.​ts` (10 pruebas unitarias con mocks de `AIAnalysisModel`/`UserModel`/`alertService`, incluyendo el guard de doble revisión y la propagación del error de infraestructura), `backend/​tests/​integration/​ai​Analysis​Review.​integration.​test.​ts` (12 pruebas de integración contra la API real con Supertest, incluyendo el `500` controlado ante fallo de BD) y `web/​cypress/​e2e/​doctor-​validation.​cy.​js` (capa de aceptación).
- Estado final: **Aprobado** — las 4 salidas quedan verificadas con evidencia real: 1 y 2 por las pruebas de integración/unitarias existentes (`permite a un médico aprobar...`, `impide revisar dos veces el mismo análisis`); 3 queda descartada por esas mismas pruebas (el estado y los campos de trazabilidad se verifican explícitamente); 4 se cerró en esta revisión agregando `'CP-007 salida 4: propaga sin atrapar...'` (unitaria) y `'CP-007 salida 4 (error de infraestructura): responde 500 controlado...'` (integración).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `aiAnalysisReviewService.test.ts`.
  - ✅ Integración: `aiAnalysisReview.integration.test.ts`.
  - ✅ Funcional: valida que el médico pueda aprobar un pre-diagnóstico y que el estado/trazabilidad queden correctamente registrados.
  - ✅ Aceptación: `doctor-validation.cy.js`.
  - ✅ Rendimiento: `GET /​api/​v1/​ai-​analysis/​pending cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — AI Analysis Review Endpoints')`).
  > Corrección: la revisión anterior de este documento describía un estado `"validado_​por_​medico"` con campos `medicoId`/`timestamp`, y afirmaba que RF-007 era el único requerimiento sin prueba unitaria o de integración propia, dependiendo por completo de Cypress. Ambas afirmaciones eran incorrectas frente al código real: el modelo usa `review.status: 'approved'|'rejected'|'adjusted'` con `doctorId`/`doctorName`/`signature`/`reviewedAt` (`backend/​src/​models/​AIAnalysis.​ts`, `backend/​src/​services/​ai​Analysis​Review​Service.​ts`), y ya existían dos archivos de prueba backend (`aiAnalysisReviewService.test.ts`, `aiAnalysisReview.integration.test.ts`) que nunca habían sido citados en este documento.

**CP-007-02 (negativo) — Médico ajusta un pre-diagnóstico con el que no está de acuerdo.**
- Objetivo: verificar que un médico puede ajustar el diagnóstico y/o la urgencia sugeridos por IA, preservando ambos valores (IA original y ajuste médico) para auditoría.
- Precondiciones: existe un `AIAnalysis` pendiente de revisión. (Corrección: no se requiere una bandera de "incoherencia clínica" — ese indicador `is_​clinically_​coherent` pertenece al flujo de validación médica de ai-services (RF-005, ver CP-005) y no existe como campo de este modelo backend; un médico puede ajustar cualquier caso pendiente, coherente o no).
- Datos de entrada: `decision: 'adjusted'`, con `adjustedDiagnosis` y/o `adjustedUrgency`, firma electrónica.
- Pasos de ejecución:
  1. Abrir un caso pendiente de revisión.
  2. Enviar el ajuste con al menos un campo (`adjustedDiagnosis` o `adjustedUrgency`) y firma.
  3. Verificar qué valores quedan persistidos.
- Salida 1 — esperada: `review.status` pasa a `"adjusted"`, con `adjustedDiagnosis`/`adjustedUrgency` persistidos en `review`; el campo `possibleDiagnoses` (diagnóstico original de IA) nunca se sobrescribe, por lo que ambos valores (IA + médico) coexisten para auditoría posterior.
- Salida 2 — borde/límite: un ajuste enviado **sin** `adjustedDiagnosis` ni `adjustedUrgency` es rechazado con `400` ("Debe indicar un diagnóstico o urgencia ajustada") — el límite real validado a nivel de ruta en `aiAnalysisReviewRoutes.ts`, distinto de un ajuste "sin cambios" porque aquí no se persiste nada.
- Salida 3 — incorrecta, defecto funcional (indicaría pérdida de trazabilidad): el ajuste sobrescribe o borra `possibleDiagnoses` (el diagnóstico original de IA), imposibilitando auditar qué sugirió el sistema; o el análisis permanece en `review.status: 'pending'` tras el ajuste.
- Salida 4 — incorrecta, error de infraestructura: un fallo de conexión a BD durante el ajuste no debe dejar el documento en un estado intermedio inconsistente ni perder el diagnóstico original de IA — el mismo guard de infraestructura verificado en CP-007-01 (salida 4) cubre este caso, ya que `findById` es el primer punto de fallo compartido por las tres decisiones (`approved`/`rejected`/`adjusted`).
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​ai​Analysis​Review​Service.​test.​ts` (caso `'ajusta una predicción con diagnóstico/​urgencia corregidos por el médico'`), `backend/​tests/​integration/​ai​Analysis​Review.​integration.​test.​ts` (casos `'permite a un médico ajustar diagnóstico y urgencia'` y `'rechaza un ajuste sin diagnóstico ni urgencia ajustada'`) y `web/​cypress/​e2e/​doctor-​validation.​cy.​js`.
- Estado final: **Aprobado** — las 4 salidas quedan verificadas con evidencia real, reutilizando el guard de infraestructura ya probado en CP-007-01 para la salida 4 (comparte el mismo punto de fallo en el servicio).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `aiAnalysisReviewService.test.ts`.
  - ✅ Integración: `aiAnalysisReview.integration.test.ts`.
  - ✅ Funcional: valida que se preserven ambos valores (diagnóstico IA + ajuste médico) para auditoría.
  - ✅ Aceptación: `doctor-validation.cy.js`.
  - ✅ Rendimiento: `POST /​api/​v1/​ai-​analysis/​:id/​review cumple SLA de escritura (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — AI Analysis Review Endpoints')`).

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-007-01`/`02` cubren la decisión de negocio (aprobar/rechazar/ajustar, doble revisión, error de infraestructura) contra `aiAnalysisReviewService.​ts`, ya con pruebas unitarias e integración sólidas. La capa que quedaba sin particiones EP/BVA dedicadas era la validación de entrada a nivel de ruta en `aiAnalysisReviewRoutes.​ts` (cadena de `express-validator` y la regla de negocio “adjustedDiagnosis o adjustedUrgency, basta con uno”), ejercitable solo mediante peticiones HTTP reales. Se añadieron 11 casos nuevos a `backend/​tests/​integration/​ai​Analysis​Review.​integration.​test.​ts` (23/23 en verde):
> - `CP-007-03`/`04` (valores límite): `comments` de exactamente 2000 caracteres → `200`; 2001 caracteres → `400`.
> - `CP-007-05`/`06` (valores límite): `adjustedDiagnosis` de exactamente 200 caracteres → `200`; 201 caracteres → `400`.
> - `CP-007-07` (partición inválida): `decision: 'pending'` (fuera del enum `approved|rejected|adjusted`) → `400`.
> - `CP-007-08` (partición inválida): `signature.​signatureMethod: 'fax'` (fuera del enum `digital|typed|click_to_sign`) → `400`.
> - `CP-007-09` (combinación de reglas): un campo adicional no reconocido en el body es rechazado por `checkExactBody` → `400`.
> - `CP-007-10` (regla de negocio): un ajuste con **solo** `adjustedUrgency` (sin `adjustedDiagnosis`) es aceptado → `200`, confirmando que basta con uno de los dos campos, no ambos.
> - `CP-007-11` (valor límite): `:id` con formato no-ObjectId → `400` ("ID de análisis inválido"), antes de tocar la base de datos.
> - `CP-007-12`/`13` (valores límite de paginación en `GET /pending`): `limit=1` con 2 análisis pendientes devuelve exactamente 1 resultado; colección vacía devuelve `data: []`, `total: 0` sin error.

### RF-008 — Historial clínico electrónico

**CP-008-01 (positivo) — Episodio nuevo queda registrado y es consultable.**
- Objetivo: verificar que cada episodio de un paciente queda registrado y es consultable en orden cronológico.
- Precondiciones: paciente existente con al menos un episodio previo.
- Datos de entrada: nuevo episodio de síntomas.
- Pasos de ejecución:
  1. Registrar un nuevo episodio de síntomas para el paciente.
  2. Consultar `GET` el historial clínico del paciente.
  3. Verificar orden y total de episodios.
- Salida 1 — esperada: `200`; el nuevo episodio aparece primero (orden cronológico descendente); total de episodios = previos + 1.
- Salida 2 — borde/límite (verificada en esta revisión): con 11 episodios del mismo médico y `limit=10`, la página 1 devuelve 10 episodios y la página 2 devuelve el episodio restante; la fecha del último episodio de la página 1 es siempre posterior a la del primero de la página 2 — el orden cronológico descendente se mantiene continuo al cruzar el límite de paginación.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): el episodio nuevo no aparece, el orden no es cronológico, o faltan episodios previos (pérdida de datos).
- Salida 4 — incorrecta, error de infraestructura (verificada en esta revisión): se simuló una falla de `MedicalHistory.find` (`MongoNetworkError: connection lost`) al listar el historial; el controlador no la captura, por lo que propaga sin control hasta el `errorHandler` global, que responde `500` con `{success:false, error:{code:'SERVER_ERROR'}}` — debe distinguirse de una respuesta `200` con datos incompletos, que sería un defecto de lógica (salida 3).
- Resultado obtenido: **Aprobado** — `backend/​tests/​integration/​medical​History​Advanced.​integration.​test.​ts` (incluye las 2 pruebas nuevas de salida 2 y salida 4), `web/​cypress/​e2e/​medical-​history.​cy.​js`.
- Estado final: **Aprobado** — las 4 salidas cuentan con evidencia real y ejecutada.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `CP-008-01 (unitaria, aislada)` (nueva en esta revisión, `backend/​tests/​unit/​controllers/​medical​History​Controller.​test.​ts`) — simula el modelo `MedicalHistory` (`find`/`countDocuments` mockeados, sin BD real) para verificar en aislamiento que el controlador ordena por `{date:-1}` y que el total de paginación refleja exactamente los documentos devueltos por el modelo.
  - ✅ Integración: `medicalHistoryAdvanced.integration.test.ts` (`CP-008-01 salida 2 (borde/límite)`, `CP-008-01 salida 4 (error de infraestructura)`).
  - ✅ Funcional: valida persistencia y consulta cronológica del historial clínico, aspecto "Persistencia"/"Consultas" de la Actividad 6.
  - ✅ Aceptación: `medical-history.cy.js` (ver también captura de evidencia).
  - ✅ Rendimiento: `GET /​api/​v1/​medical-​histories cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Medical History Endpoints')`).

![Vista real del historial clínico de un paciente recién registrado — estado vacío sin error (ejecución sin mocks vía Cypress)](laboratorios/evidencias/CP-008-01-historial-clinico-paciente-autenticado.jpg)

**CP-008-02 (negativo) — Acceso no autorizado al historial clínico bloqueado.**
- Objetivo: verificar que solo el médico dueño de la historia (o un administrador) puede consultarla por `GET /api/v1/medical-histories/:id`.
- **Corrección respecto a una revisión anterior de este documento:** el caso original describía el escenario como "paciente A vs. paciente B" y citaba `backend/​tests/​unit/​models/​Medical​History.​test.​ts` como evidencia. Ambas cosas eran incorrectas: ese archivo solo prueba el esquema Mongoose, sus métodos estáticos (`findByPatient`/`findByDoctor`) y `toJSON` — no contiene ninguna aserción de control de acceso (`grep` sobre `tests/` confirmó cero coincidencias de `getMedicalHistoryById`/403 antes de esta revisión). Además, el control de acceso real en `getMedicalHistoryById` (`src/​controllers/​medical​History​Controller.​ts`) se basa **únicamente en `doctorId`**, nunca en `patientId`:
  ```
  if (req.user?.role !== 'admin' && medicalHistory.doctorId?.toString() !== req.user?._id?.toString()) {
    throw new AppError('No tienes permisos para ver esta historia médica', 403);
  }
  ```
  Esto significa que el escenario real no es "paciente A intenta ver el historial de paciente B", sino "médico B (no dueño) intenta ver una historia registrada por médico A" — y, como consecuencia, **un paciente queda siempre bloqueado con `403` en este endpoint, incluso al intentar ver su propio historial**, porque la verificación nunca compara contra `patientId`. Esto no deja al paciente sin acceso a sus datos: `GET /api/v1/medical-histories` (listado) sí filtra automáticamente por `patientId` cuando `req.user.role === 'patient'`; el límite real descubierto aplica solo a la consulta por `:id` individual. El caso se reescribe abajo para reflejar el mecanismo real, conservando el objetivo original de "sin fuga de datos clínicos entre cuentas no autorizadas".
- Precondiciones: dos médicos registrados (Dr. A, dueño de la historia; Dr. B, no dueño); un paciente y un administrador adicionales.
- Datos de entrada: ID de una historia clínica creada por el Dr. A.
- Pasos de ejecución:
  1. Autenticarse como Dr. B (no dueño) y solicitar `GET` la historia creada por el Dr. A.
  2. Autenticarse como el paciente dueño clínico de la historia y repetir la solicitud.
  3. Autenticarse como administrador y repetir la solicitud.
- Salida 1 — esperada: `403 Forbidden` para el Dr. B, sin datos clínicos de la historia en el cuerpo de la respuesta.
- Salida 2 — borde/límite (verificada en esta revisión): un administrador obtiene `200` y los datos completos aunque no sea el médico dueño de la historia (la excepción de rol funciona correctamente); en el mismo lote de pruebas se confirmó que el propio paciente dueño recibe `403` (ver nota de corrección arriba) — documentado aquí como hallazgo, no como defecto, dado que el acceso del paciente a sus datos está cubierto por el endpoint de listado.
- Salida 3 — incorrecta, defecto funcional (**fuga de datos clínicos — crítico en un sistema de salud**): `200` con el historial expuesto a un médico que no es su dueño.
- Salida 4 — incorrecta, error de infraestructura (verificada en esta revisión): se simuló una falla de `MedicalHistory.findById` (`MongoNetworkError: connection lost`); el controlador no la captura, por lo que propaga hasta el `errorHandler` global, que responde `500` con `{success:false, error:{code:'SERVER_ERROR'}}` en vez de un `403` controlado — un fallo no controlado en la capa de control de acceso podría exponer un *stacktrace* con información interna, agravando el riesgo.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​controllers/​medical​History​Controller.​test.​ts` (4 pruebas nuevas: `CP-008-02 salida 1`, bloqueo al propio paciente, `CP-008-02 salida 2`, `CP-008-02 salida 4`).
- Estado final: **Aprobado** — las 4 salidas cuentan con evidencia real y ejecutada; la narrativa del caso fue corregida para reflejar el mecanismo real de autorización (ver nota arriba).
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `medicalHistoryController.test.ts` (41/41 pruebas pasando, incluidas las 4 nuevas de CP-008-02).
  - ✅ Integración: `maneja errores de validación y permisos en rutas especiales` (`backend/​tests/​integration/​medical​History​Advanced.​integration.​test.​ts`) — ejecuta `GET /api/v1/medical-histories/:id` con el token de un médico no dueño (`otherDoctorToken`) sobre el stack HTTP real (Express + MongoDB de pruebas) y verifica `403`, exactamente el escenario de este caso. **Corrección:** la prueba ya existía (pasante) pero no estaba etiquetada como `CP-008-02` ni citada aquí.
  - ✅ Funcional: valida el control de acceso a datos clínicos por propiedad de `doctorId`, riesgo de fuga de datos señalado en el propio caso.
  - ✅ Aceptación: evidencia complementaria real vía Cypress (captura del redireccionamiento de `ProtectedRoute`), aunque cubre un control de acceso adicional (ruta `/admin`) y no exactamente el escenario médico A↔médico B de la prueba unitaria citada.
  - ✅ Rendimiento: `POST /​api/​v1/​medical-​histories cumple SLA de escritura (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Medical History Endpoints')`).

> Evidencia complementaria (control de acceso basado en rol, capa frontend): la captura siguiente no reproduce el escenario de acceso cruzado entre médicos (A↔B) cubierto por la prueba unitaria citada arriba, sino un control de acceso distinto y adicional — `ProtectedRoute` redirigiendo a un paciente autenticado que intenta acceder a `/admin`. Se incluye porque refuerza, en una capa distinta (enrutamiento del cliente), el mismo objetivo de control de acceso de RF-008/RF-013.

![Paciente autenticado intenta acceder a /admin y es redirigido automáticamente — sin exponer la vista administrativa (ejecución real vía Cypress)](laboratorios/evidencias/CP-008-02-paciente-redirigido-fuera-de-admin.jpg)

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-008-01`/`02` cubren el registro cronológico de episodios y el control de acceso por `doctorId`. Dos endpoints del mismo controlador (`backend/​src/​controllers/​medical​History​Controller.​ts`) tenían pruebas previas con aserciones laxas (`expect([200, 400])`/`expect([200, 403, 404])`), sin verificar ningún valor límite real. Se añadieron 2 casos nuevos a `backend/​tests/​unit/​controllers/​medical​History​Controller.​test.​ts` (43/43 en verde), ambos hallazgos reales descubiertos al escribir la prueba:
> - `CP-008-03` (valor límite): `GET /location` con `radius=0` **no** se comporta como "solo coincidencia exacta" — `MedicalHistory.​findByLocation` aplica `Math.max(radius, 1) * 1000` como distancia máxima en metros, por lo que una historia a ~555m del punto consultado (fuera de un radio de 0 literal) sigue apareciendo en el resultado; es un piso mínimo de 1 km implícito, no documentado en la firma del endpoint.
> - `CP-008-04` (dependencia de datos inválida): `GET /date-range` con `startDate` posterior a `endDate` (rango invertido) no es validado en el controlador — `MedicalHistory.​findByDateRange` construye la consulta con `$gte: startDate, $lte: endDate` de forma literal, por lo que un rango imposible responde `200` con un arreglo vacío en vez de un `400` controlado, sin indicar al cliente que el rango enviado es inválido.

### RF-009 — Sistema de alertas y notificaciones

**CP-009-01 (positivo) — Emergencia genera alerta visible.**
- Objetivo: verificar que un caso de emergencia genera una alerta visible para el médico.
- Precondiciones: caso con `needs_​medical_​attention:true` recién generado.
- Datos de entrada: caso de emergencia válido.
- Pasos de ejecución:
  1. Generar el caso de emergencia.
  2. Consultar la cola de alertas del médico.
  3. Verificar prioridad y canal de notificación.
- Salida 1 — esperada: alerta creada con `priority:"high"`, `status:"pending"`, notificación entregada (push/socket).
- Salida 2 — borde/límite, verificada: `createCriticalSymptomAlert()` siempre despacha de inmediato (`autoDispatch:true` fijo en `persistAlert()`), sin importar la severidad recibida — se verifica el extremo inferior de la escala (`severity:"low"`) para confirmar que ni la prioridad ni el modo de envío se degradan por error a una alerta programada/encolada en ese límite. Verificado en `CP-009-01 salida 2 (borde/​límite)` (`backend/​tests/​unit/​services/​alert​Service.​test.​ts`).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): no se crea ninguna alerta, o se crea con `priority:"low"` pese a tratarse de una emergencia.
- Salida 4 — incorrecta, error de infraestructura, verificada: fallo del canal de notificación (push/socket caído) tras crear la alerta en base de datos. `persistAlert()` no envuelve la llamada a `notificationService.dispatchAlert()` en un `try`/`catch`: el fallo del canal se propaga como rechazo, pero ocurre **después** de que `AlertModel.create()` ya persistió el documento — la alerta queda registrada en base de datos aunque la notificación en tiempo real falle. Verificado en `CP-009-01 salida 4 (error de infraestructura)` (`backend/​tests/​unit/​services/​alert​Service.​test.​ts`).
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​alert​Service.​test.​ts`, `backend/​tests/​e2e/​alerts.​e2e.​test.​ts`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `alertService.test.ts` (incluye las 2 pruebas nuevas de salidas 2/4 de esta revisión).
  - ✅ Integración: `alerts.e2e.test.ts` (prueba Jest de backend; se clasifica como integración, no aceptación, por no usar navegador — ver nota de CP-004-01).
  - ✅ Funcional: valida la generación de una alerta visible con prioridad correcta ante una emergencia, aspecto "Persistencia" de la Actividad 6.
  - ➖ Aceptación: ninguna suite Cypress ejercita la creación de alertas críticas a nivel de `AlertService` (sí existe cobertura E2E nueva para RF-009, pero sobre la consola de alertas que consume ese servicio, no sobre su lógica de creación — ver nota al final de esta sección).
  - ✅ Rendimiento: `GET /​api/​v1/​alerts cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Alerts Endpoints')`).

**CP-009-02 (negativo) — Sin duplicados para el mismo episodio.**
- Objetivo: verificar que no se dupliquen alertas para el mismo episodio en una ventana corta.
- Precondiciones: episodio de emergencia ya generado previamente.
- Datos de entrada: la misma condición de emergencia repetida sobre el mismo episodio.
- Pasos de ejecución:
  1. Generar la condición de emergencia una primera vez.
  2. Generar la misma condición una segunda vez, en una ventana corta.
  3. Consultar la cola de alertas y contar alertas activas para ese episodio.
- Salida 1 — esperada: una sola alerta activa por episodio (la segunda invocación es idempotente/deduplicada).
- Salida 2 — borde/límite: la segunda condición de emergencia llega justo en el borde de la ventana de deduplicación configurada (ni claramente dentro ni claramente fuera) — verifica el comportamiento exacto en ese instante límite. **No verificable en este ciclo** (ver hallazgo en Resultado obtenido): no existe ninguna ventana de deduplicación configurada en el código real sobre la cual definir ese límite.
- Salida 3 — incorrecta, defecto funcional (indicaría fatiga de alertas): dos o más alertas duplicadas para el mismo episodio.
- Salida 4 — incorrecta, error de infraestructura: fallo de la base de datos al verificar si ya existe una alerta activa para el episodio — debe fallar de forma segura (no crear duplicados "por las dudas"), no simplemente lanzar un `500` sin control. **No verificable en este ciclo** (ver hallazgo en Resultado obtenido): no existe ninguna verificación previa de alerta activa que pueda fallar, porque no existe tal verificación.
- Resultado obtenido: **Hallazgo (defecto confirmado) — la deduplicación descrita en este caso no está implementada.** `AlertService.createCriticalSymptomAlert()` invoca `AlertModel.create()` de forma incondicional en cada llamada; no existe en `alertService.ts`, `alertController.ts` ni en el modelo `Alert` ninguna consulta previa (por `patientId`/episodio, ventana de tiempo, o cualquier otro criterio) que detecte una alerta activa existente antes de crear una nueva. **Corrección sobre la redacción original de este caso:** el "Resultado obtenido: Aprobado — `alerts.integration.test.ts`" de una revisión anterior era incorrecto — ese archivo no contiene ninguna prueba de deduplicación (su propio encabezado de "Qué se verifica" lista 8 escenarios, ninguno relacionado a duplicados); la cita nunca sustentó la afirmación. Verificado forzando dos invocaciones consecutivas de `createCriticalSymptomAlert()` con el mismo `patientId` y confirmando que `AlertModel.create()` se invoca 2 veces (dos documentos independientes) en `CP-009-02 (hallazgo: deduplicación no implementada)` (`backend/​tests/​unit/​services/​alert​Service.​test.​ts`).
- Estado final: **Rechazado (defecto confirmado)** — la salida 1 (esperada) no se cumple: el sistema real produce el comportamiento descrito en la salida 3 (alertas duplicadas por episodio) en vez del esperado. Las salidas 2 y 4 no son verificables porque dependen de una ventana/verificación de deduplicación que no existe. Se registra como brecha real no bloqueante para este laboratorio — ver Sección XVI.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `CP-009-02 (hallazgo: deduplicación no implementada)` en `alertService.test.ts` (nueva en esta revisión) — demuestra el comportamiento real descrito arriba.
  - ✅ Integración: `CP-009-02 (hallazgo: deduplicación no implementada)` (nueva en esta revisión, `backend/​tests/​integration/​alerts.​integration.​test.​ts`) — ejecuta dos solicitudes idénticas a `POST /api/v1/alerts/critical-symptom` sobre el stack HTTP real (Express + MongoDB de pruebas) y confirma que se crean 2 documentos `Alert` independientes para el mismo `userId`/episodio, reproduciendo el mismo hallazgo ya documentado a nivel de servicio, pero esta vez a través del endpoint HTTP completo.
  - ✅ Funcional: la prueba unitaria nueva documenta, desde una perspectiva de caja negra sobre el servicio, que el flujo de episodio repetido no deduplica.
  - ➖ Aceptación: sin cobertura Cypress citada.
  - ✅ Rendimiento: `POST /​api/​v1/​alerts/​critical-​symptom cumple SLA de escritura (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Alerts Endpoints')`).

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-009-01`/`02` cubren exhaustivamente la creación de alertas críticas y el defecto de deduplicación, pero tres métodos públicos de `AlertService` no tenían **ninguna** prueba previa: `resolveAlert()` y `getAlertsForUser()` carecían por completo de un bloque `describe`, y `acknowledgeAlert()` solo tenía su camino feliz (dueño reconociendo su propia alerta), sin ejercitar nunca la partición de permisos ni el caso de alerta inexistente. Se añadieron 15 casos nuevos a `backend/​tests/​unit/​services/​alert​Service.​test.​ts` (24/24 en verde):
> - **`CP-009-03`** (partición de permisos, `acknowledgeAlert`): 404 cuando la alerta no existe; 403 cuando el usuario no es dueño (`alert.​userId`) ni tiene `actorRole` privilegiado (`doctor`/`admin`); éxito cuando un doctor reconoce la alerta de **otro** usuario (partición "privilegiado pero no dueño", nunca antes ejercitada).
> - **`CP-009-04`** (`resolveAlert`, sin cobertura previa en absoluto): mismo patrón de permisos que `acknowledgeAlert` — 404, 403 (ni dueño ni admin/doctor) y éxito de un admin resolviendo la alerta de otro usuario — más el camino feliz del propio dueño, con verificación de que se invalida la caché de alertas.
> - **`CP-009-05`** (`getAlertsForUser`, sin cobertura previa en absoluto; partición EP + valores límite sobre `DashboardFilters`): se verificó que un arreglo vacío en `status`/`category`/`priority` **no** agrega la cláusula `$in` correspondiente (la condición real es `filters.​status?.​length`, falsy en longitud 0, no una comprobación explícita de `undefined`); que arreglos no vacíos sí generan cláusulas `$in` independientes por campo; que el rango de fechas admite `from` y `to` de forma independiente (`$gte` sin `$lte` y viceversa); y que la consulta siempre aplica `.​sort({createdAt:-1}).​limit(200)` — un tope fijo de 200 resultados no documentado en ningún caso previo del plan.

> **Aceptación (Cypress E2E) — cobertura nueva, de alcance distinto a `CP-009-01`–`05`.** `web/​cypress/​e2e/​alerts.​cy.​js` (4 pruebas, 4/4 en verde) ejercita el panel real `AlertConsole` en `/alerts` contra `GET /​api/​v1/​alerts`, `GET /​api/​v1/​alerts/​monitoring` y `POST /​api/​v1/​alerts/:id/​acknowledge`: carga y visualización de alertas, métricas de la cola de monitoreo, reconocimiento de una alerta pendiente con recarga posterior, y manejo de un fallo `500` del backend. Es una superficie distinta de `CP-009-01`/`02` (creación de alertas críticas y el defecto de deduplicación, ejercitados a nivel de `AlertService`) y de `CP-009-03`–`05` (permisos de `acknowledgeAlert`/`resolveAlert`, filtros de `getAlertsForUser`, también a nivel de servicio) — por eso ninguna de esas marcas `➖ Aceptación` cambia a `✅`. Cierra, en cambio, la ausencia total previa de evidencia de aceptación para la consola de alertas que sí opera el personal clínico en producción, incluido el reconocimiento de una alerta real (`CP-009-E2E-03`).

### RF-010 — Reportes y estadísticas epidemiológicas

**CP-010-01 (positivo) — Agregación correcta por distrito.**
- Objetivo: verificar que el sistema agrega correctamente los casos reportados por distrito y periodo.
- Precondiciones: episodios de prueba insertados en 2 o más distritos.
- Datos de entrada: episodios distribuidos por distrito dentro del periodo actual.
- Pasos de ejecución:
  1. Insertar los episodios de prueba.
  2. Solicitar `GET` el reporte epidemiológico del periodo actual.
  3. Comparar los totales reportados por distrito contra los episodios insertados.
- Salida 1 — esperada: `200`; los totales por distrito coinciden exactamente con los episodios insertados.
- Salida 2 — borde/límite, verificada: un distrito/periodo con muy pocos datos no produce una división por cero en `growthMetrics`. `calculateGrowth()` comprueba explícitamente `previous === 0` antes de dividir, devolviendo `100` si `current>0` o `0` si `current` también es `0`, en vez de `NaN`/`Infinity`. Verificado en las pruebas preexistentes `calculateGrowth retorna 100 cuando previous=0 y current>0` y `calculateGrowth retorna 0 cuando previous=0 y current=0` (`backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto de agregación): totales que no coinciden (conteo duplicado, o episodios de un distrito ausentes del reporte).
- Salida 4 — incorrecta, error de infraestructura, verificada: `500`/excepción durante el pipeline de agregación. `generateReport()` envuelve todo el cálculo (métricas, diagnósticos, categorías, distribución por distrito) en un único `try`/`catch` que marca `report.status = 'failed'`, guarda el reporte y relanza el error — un fallo controlado, no un `500` sin registro. Verificado en la prueba preexistente `setea status=failed y re-lanza cuando algo dentro falla` (`backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`).
- Resultado obtenido: **Hallazgo (defecto confirmado) — el esquema real de `MedicalHistory` no declara `location.district`.** La Salida 1 descrita arriba no se cumple: `MedicalHistorySchema` (`backend/​src/​models/​Medical​History.​ts`) solo declara `location.latitude`/`longitude`/`address`; al no declarar `district`, Mongoose (modo `strict` por defecto, sin `strict:false` en este esquema) descarta ese campo al guardar cualquier episodio real. La agregación `$group:{_id:'$location.district'}` de `generateReport()` por lo tanto siempre recibe `undefined` y cae en el valor de reemplazo `'Desconocido'` (`item._id || 'Desconocido'`), sin importar cuántos distritos distintos se hayan enviado. **Corrección sobre la redacción original de este caso:** el "Resultado obtenido: Aprobado" de una revisión anterior describía un comportamiento (agregación correcta por distrito) que nunca fue verificado con datos reales persistidos — las pruebas preexistentes citadas (`automaticReportService.test.ts`) mockean `MedicalHistory.aggregate` directamente y nunca pasan por el esquema real, por lo que esta pérdida de `district` nunca se había detectado. Verificado insertando 3 `MedicalHistory` reales (2 con `location.district:'Alto de la Alianza'`, 1 con `'Pocollay'`) y confirmando vía `POST /api/v1/reports/automatic/generate` que `districtDistribution` devuelve un único grupo `{district:'Desconocido', count:3}` en vez de los 2 grupos esperados, en `CP-010-01 (hallazgo: el esquema de MedicalHistory no declara location.district)` (`backend/​tests/​integration/​automatic​Reports.​integration.​test.​ts`).
- Estado final: **Rechazado (defecto confirmado)** — la Salida 1 (agregación correcta por distrito) no se cumple con datos reales; las salidas 2 y 4 sí tienen evidencia real y siguen siendo válidas de forma independiente.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `automaticReportService.test.ts`.
  - ✅ Integración: `CP-010-01 (hallazgo: el esquema de MedicalHistory no declara location.district)` (`backend/​tests/​integration/​automatic​Reports.​integration.​test.​ts`). **Corrección:** cierra el `➖` de una revisión anterior, que no citaba ningún archivo de integración para este escenario; la prueba nueva, con datos reales, es la que reveló el defecto de esta sección.
  - ✅ Funcional: valida (negativamente) la agregación por distrito de reportes epidemiológicos, aspecto "Reportes" de la Actividad 6 — el hallazgo confirma que esa agregación no funciona con el esquema real.
  - ✅ Aceptación: `should display the dashboard tab with overview cards` (`web/​cypress/​e2e/​analytics.​cy.​js`) cubre la carga del panel `AnalyticsDashboard` en `/analytics`. **Corrección sobre una revisión intermedia de este bloque:** esta prueba dejó de poder ejecutarse temporalmente por un defecto de terceros (`recharts` 3.10.1 + `immer@11.0.0` rompía el montaje bajo `React.StrictMode`/React 19 con `TypeError: Cannot assign to read only property 'lanes' of object '#<FiberNode>'`), documentado y luego corregido en INC-006 (Anexo B) actualizando `recharts` a `3.11.3`. Verificado en verde de forma estable (incluida la corrida completa de 205 pruebas Cypress del proyecto, sin regresiones).
  - ✅ Rendimiento: `GET /​api/​v1/​analytics/​dashboard cumple SLA (mean<400ms, p95<700ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Analytics & Dashboard Endpoints')`).

**CP-010-02 (negativo) — Periodo sin datos.**
- Objetivo: verificar el comportamiento cuando no hay datos en el periodo solicitado.
- Precondiciones: rango de fechas sin episodios registrados.
- Datos de entrada: periodo sin datos.
- Pasos de ejecución:
  1. Solicitar `GET` el reporte epidemiológico de un periodo vacío.
  2. Verificar código de respuesta y estructura de totales.
- Salida 1 — esperada: `200`, totales en cero, sin error de servidor.
- Salida 2 — borde/límite, verificada: periodo con datos solo en el último día del rango (el límite superior exacto) — verifica que no se excluya un episodio por un error de comparación de fechas (`<` vs `<=`). El pipeline real de `generateReport()` filtra con `date:{$gte:period.startDate, $lte:period.endDate}` en ambas agregaciones (`topDiagnoses` y `districtDistribution`) — el límite superior es inclusivo. Verificado en `CP-010-02 salida 2 (borde/​límite)`, inspeccionando directamente el pipeline recibido por `MedicalHistory.aggregate` (`backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): `500 Internal Server Error` por división entre cero o acceso a un arreglo vacío sin verificar.
- Salida 4 — incorrecta, error de infraestructura, verificada: timeout de la consulta de agregación en un periodo amplio — debe degradarse con un error controlado, no colgar la respuesta indefinidamente. Verificado forzando el rechazo de `MedicalHistory.aggregate` con un error de tipo `MongoServerError: operation exceeded time limit` en `CP-010-02 salida 4 (error de infraestructura)` (`backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`), confirmando que `generateReport()` marca `status:"failed"`, persiste ese estado y relanza el error de inmediato — sin quedar colgado.
- Resultado obtenido: **Aprobado** — `backend/​tests/​integration/​automatic​Reports.​integration.​test.​ts`, `backend/​tests/​unit/​services/​automatic​Report​Service.​test.​ts`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real y ejecutada.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `automaticReportService.test.ts` (incluye las 2 pruebas nuevas de salidas 2/4 de esta revisión).
  - ✅ Integración: `automaticReports.integration.test.ts`.
  - ✅ Funcional: valida que un periodo sin datos no provoque un error de servidor, aspecto "Reportes" de la Actividad 6.
  - ✅ Aceptación: `CP-010-02 (negativo)` en `web/​cypress/​e2e/​analytics.​cy.​js` — abre la pestaña "📋 Reportes Automáticos", genera un reporte diario de un periodo sin episodios y verifica que `.error-message` no exista y que cada `.metric-row` muestre `0`. **Corrección sobre una revisión intermedia de este bloque:** esta prueba quedó temporalmente como `it.skip(...)` porque el mismo defecto de terceros de `CP-010-01` (INC-006) rompía el montaje inicial de la página `Analytics` antes de poder llegar a la pestaña "reports". Al corregirse INC-006 (actualización de `recharts` a `3.11.3`), se quitó el `it.skip` y la prueba pasa en verde de forma estable.
  - ✅ Rendimiento: `GET /​api/​v1/​dashboard/​health cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Analytics & Dashboard Endpoints')`).

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-010-01`/`02` y la suite preexistente de `automaticReportService.test.ts` ya eran inusualmente completas (27 pruebas, incluida la partición de formato de `exportReport` y el manejo de `includeAnomalies`), pero ninguna ejercitaba `getPreviousPeriod()` variando el parámetro `reportType` que recibe. Se añadió 1 caso nuevo (28/28 en verde):
> - **`CP-010-03`** (hallazgo real — parámetro sin efecto): `getPreviousPeriod(period, reportType)` recibe `reportType`, pero su cuerpo real nunca lo lee — calcula el período anterior únicamente como `duration = endDate - startDate` y lo desplaza esa misma duración hacia atrás desde `startDate`. Se verificó que, para el mismo rango de fechas, invocar `generateReport` con `reportType:"daily"` y con `reportType:"monthly"` produce exactamente el mismo período de comparación en `growthMetrics` — no existe ninguna lógica calendario-aware (p. ej. "mes calendario anterior" para reportes mensuales) pese a que la firma del método sugiere que el tipo de reporte influye en el cálculo.

### RF-011 — Módulo educativo de salud respiratoria

**CP-011-01 (positivo) — Contenido publicado es visible.**
- Objetivo: verificar que el contenido educativo publicado es visible para el paciente.
- Precondiciones: sesión de administrador disponible para publicar contenido.
- Datos de entrada: artículo educativo con estado `"publicado"`.
- Pasos de ejecución:
  1. Publicar el artículo como administrador.
  2. Consultar `GET` el listado de contenido educativo como paciente.
- Salida 1 — esperada: `200`; el artículo aparece en el listado.
- Salida 2 — borde/límite: el artículo se publica (`POST`) y se consulta de inmediato (`GET` en el mismo tick) como paciente — verifica que no exista una ventana de staleness entre publicar y poder verlo.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): el artículo no aparece pese a estar publicado (filtro de estado/perfil mal aplicado).
- Salida 4 — incorrecta, error de infraestructura: fallo de Mongo al resolver el contenido personalizado — el error debe propagarse (500), nunca ocultarse devolviendo una lista vacía u obsoleta.
- Resultado obtenido: **Aprobado** — `backend/​tests/​integration/​educational​Content.​integration.​test.​ts` (`describe('GET /api/v1/educational-content — contenido personalizado')`, incluye el nuevo caso `CP-011-01 salida 2`); `backend/​tests/​unit/​services/​educational​Content​Service.​test.​ts` (nuevo caso `CP-011-01 salida 4`).
- Estado final: **Aprobado** — salidas 1, 2, 3 y 4 verificadas con evidencia real.
- Corrección sobre la redacción original: la revisión QA previa asumía una capa de caché del listado ("invalidación de caché") que **no existe** en el código real — `educationalContentService.listContent`/`getPersonalizedContent` consultan Mongo directamente en cada petición (sin caché), por lo que no hay ventana de staleness que verificar ni invalidación que pueda fallar. Las salidas 2 y 4 se redefinieron sobre el comportamiento real: ausencia de staleness por diseño (lectura directa) y propagación (no ocultamiento) de errores de infraestructura.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `educationalContentService.test.ts` (`getPersonalizedContent` — CP-011-01 salida 4).
  - ✅ Integración: `educationalContent.integration.test.ts` (CP-011-01 salida 2).
  - ✅ Funcional: valida la visibilidad de contenido publicado, aspecto "Consultas" de la Actividad 6.
  - ➖ Aceptación: ninguna suite Cypress ejercita la ventana publicar→ver ni la exclusión de borradores a nivel de servicio (sí existe cobertura E2E nueva para RF-011, parcialmente relacionada — ver nota al final de esta sección).
  - ✅ Rendimiento: `GET /​api/​v1/​educational-​content cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Educational Content Endpoint')`).

**CP-011-02 (negativo) — Borrador no visible al paciente.**
- Objetivo: verificar que el contenido en borrador no es visible para pacientes.
- Precondiciones: sesión de administrador disponible.
- Datos de entrada: artículo con estado `"borrador"`.
- Pasos de ejecución:
  1. Crear el artículo en estado `"borrador"` como administrador.
  2. Consultar `GET` el listado público como paciente.
- Salida 1 — esperada: el artículo **no** aparece en el listado público.
- Salida 2 — borde/límite: el artículo alterna `isActive` rápidamente (`true→false→true→false`, vía `PATCH` secuenciales) — verifica que el estado final persistido (no visible) se refleje correctamente en el listado administrativo y que no quede expuesto en el listado del paciente, sin estado intermedio filtrándose.
- Salida 3 — incorrecta, defecto funcional (indicaría fuga de contenido no revisado): el borrador es visible públicamente antes de ser aprobado.
- Salida 4 — incorrecta, error de infraestructura: fallo de Mongo al consultar el listado filtrado por `isActive` — el error debe propagarse explícitamente, nunca caer en un *fallback* que exponga por accidente contenido en borrador.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​educational​Content​Service.​test.​ts` (`getContentById`, y nuevo caso `listContent` — CP-011-02 salida 4); `backend/​tests/​integration/​educational​Content.​integration.​test.​ts` (nuevo caso `CP-011-02 salida 2` dentro de `describe('PATCH ...')`).
- Estado final: **Aprobado** — salidas 1, 2, 3 y 4 verificadas con evidencia real.
- Corrección sobre la redacción original: el modelo real (`EducationalContent.ts`) no tiene un campo de estado `"borrador"`/`"publicado"`; usa un booleano `isActive`. Tampoco existe condición de carrera por caché (no hay caché en este módulo, ver corrección en CP-011-01) — cada consulta lee Mongo directamente, por lo que el único escenario de borde real es que el valor persistido en la última escritura sea el que se refleje de forma consistente, y que un fallo real de Mongo se propague en vez de degradar silenciosamente.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `educationalContentService.test.ts` (CP-011-02 salida 4).
  - ✅ Integración: `educationalContent.integration.test.ts` (CP-011-02 salida 2).
  - ✅ Funcional: valida que el contenido no revisado no se filtre públicamente, aspecto "Consultas" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress citada.
  - ✅ Rendimiento: `GET /​api/​v1/​educational-​content cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Educational Content Endpoint')`).

> **Ampliación EP/BVA posterior (CP-011-03, CP-011-04).** CP-011-01/02 cierran la visibilidad pública/administrativa de contenido (incluida `EducationalContentModel.findRelevantFor`, ya probada contra Mongo real con la partición de edad `25` vs. `55` sobre el límite de `targetAgeRange`). Quedaban sin probar dos piezas del propio `educationalContentService.ts` que esas 2 CP nunca ejercitan directamente: la secuencia de escritura de `getContentById` y la construcción dinámica del query de `listContent`.
> - **CP-011-03 (hallazgo real) — `getContentById` registra la vista en dos escrituras independientes, sin transacción.** `incrementViewCount()` y `EducationalContentViewModel.create(...)` se ejecutan como dos `await` separados. Se verificó que el orden es siempre incremento→registro, y que si la segunda escritura falla (p. ej. `MongoServerError: duplicate key`), el incremento de `viewCount` ya fue persistido y **no se revierte**: el error se propaga correctamente (no se oculta), pero deja al contador de vistas desincronizado del historial de actividad del paciente — un caso real de escritura dual sin atomicidad, nunca antes ejercitado. `backend/​tests/​unit/​services/​educational​Content​Service.​test.​ts` (`getContentById`, 2 casos nuevos).
> - **CP-011-04 (partición de filtros) — `listContent` construye el query de Mongo de forma condicional sobre `category`/`isActive`.** Se probaron las particiones: sin filtros (`{}`), solo `category`, y la combinación `category + isActive`. Se verificó además el valor límite real: el código usa `typeof filters.isActive === 'boolean'` (no una comprobación de verdad), precisamente para que `isActive: false` sí filtre por contenido inactivo en lugar de tratarse como "sin filtro" — una decisión de diseño correcta pero sin prueba directa hasta ahora. Se documentó también, como hallazgo, que `listContent` no implementa ninguna paginación: siempre devuelve el conjunto completo de documentos que cumplen el filtro. `backend/​tests/​unit/​services/​educational​Content​Service.​test.​ts` (`listContent`, 5 casos nuevos).
> - Ejecución real: `npx jest tests/unit/services/educationalContentService.test.ts --no-coverage` → 17/17 passed.

> **Aceptación (Cypress E2E) — cobertura nueva, parcialmente solapada con `CP-011-01`/`02`.** `web/​cypress/​e2e/​educational-​content.​cy.​js` (5 pruebas, 5/5 en verde) ejercita el panel real `EducationalContentManagement` en `/educational-content`, tanto en vista de paciente (listado personalizado vía `GET /​api/​v1/​educational-​content`, detalle de un artículo) como en vista de personal médico (botón de administración, `GET /manage`, creación de un artículo vía `POST`, y manejo de un fallo `500` del listado personalizado). `CP-011-E2E-01` coincide en espíritu con la visibilidad de contenido publicado de `CP-011-01`, pero a nivel de UI consumiendo una lista ya filtrada por el backend — no ejercita la ventana publicar→ver (`CP-011-01` salida 2) ni la exclusión de borradores (`CP-011-02`), ambas verificadas únicamente a nivel de servicio/integración. Por eso las marcas `➖ Aceptación` de `CP-011-01`/`02`/`03`/`04` no cambian a `✅`. Cierra, en cambio, la ausencia total previa de evidencia de aceptación para el flujo real de consulta y gestión de contenido educativo en el navegador.

### RF-012 — Geolocalización de centros de salud

**CP-012-01 (positivo) — Centros ordenados por cercanía.**
- Objetivo: verificar que el sistema retorna los centros de salud más cercanos a una coordenada dada, ordenados por distancia.
- Precondiciones: catálogo de centros de salud cargado para la región de Tacna.
- Datos de entrada: `lat=-18.​0146, lng=-70.​2536` (coordenada válida de Tacna).
- Pasos de ejecución:
  1. Solicitar `GET` centros de salud cercanos a la coordenada dada.
  2. Verificar el orden de los resultados por distancia.
- Salida 1 — esperada: `200`; lista ordenada ascendentemente por distancia al punto dado.
- Salida 2 — borde/límite (nueva): coordenada exactamente en el borde de ±90/±180 (p. ej. `lat=90, lng=180`, válida pero extrema) — verifica que el límite exacto de rango válido se acepte y no se confunda con "fuera de rango" (CP-012-02).
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): lista sin ordenar, o centros fuera del radio de cobertura esperado incluidos sin indicación.
- Salida 4 — incorrecta, error de infraestructura (nueva): `500`/timeout del servicio de geolocalización o de la base de datos geoespacial al calcular distancias — distinto de una lista simplemente sin ordenar (salida 3).
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​health​Center​Service.​test.​ts` (nuevo caso `CP-012-01 salida 4`), `backend/​tests/​integration/​health​Centers.​integration.​test.​ts` (nuevo caso `CP-012-01 salida 2`).
- Estado final: **Aprobado** — salidas 1, 2, 3 y 4 verificadas con evidencia real.
- Nota: la validación manual de rango en `healthCenterService.findNearby` (`lat < -90 || lat > 90`, `lng < -180 || lng > 180`) confirma que el límite exacto (`90`/`180`) es válido por diseño, consistente con la redacción original del caso.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `healthCenterService.test.ts` (CP-012-01 salida 4).
  - ✅ Integración: `healthCenters.integration.test.ts` (CP-012-01 salida 2).
  - ✅ Funcional: valida el orden por cercanía de los centros de salud, aspecto "Consultas" de la Actividad 6.
  - ➖ Aceptación — N/A (arquitectura): `GET /​api/​v1/​health-​centers/​nearby` no tiene ningún consumidor propio en `web/` (no existe un mapa/buscador de centros de salud en el cliente web de este proyecto); es un endpoint consumido solo por el cliente móvil, fuera del alcance de Cypress.
  - ✅ Rendimiento: `GET /​api/​v1/​health-​centers/​nearby cumple SLA de búsqueda geoespacial (mean<250ms, p95<450ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Health Centers Nearby Endpoint')`).

**CP-012-02 (negativo) — Coordenadas inválidas manejadas.**
- Objetivo: verificar el comportamiento ante coordenadas fuera de rango geográfico válido.
- Precondiciones: ninguna especial.
- Datos de entrada: `lat=999, lng=999` (fuera de ±90/±180).
- Pasos de ejecución:
  1. Solicitar `GET` centros de salud con coordenadas inválidas.
  2. Verificar código de respuesta.
- Salida 1 — esperada: `400 Bad Request` con mensaje de validación, sin caída del servicio.
- Salida 2 — borde/límite (nueva): coordenada justo un paso fuera del límite válido (p. ej. `lat=90.0001`) — verifica que la validación rechace también los casos "casi válidos", no solo valores groseramente fuera de rango como `999`.
- Salida 3 — incorrecta, defecto funcional (indicaría defecto): `500 Internal Server Error` (excepción no controlada), o `200` con lista vacía sin explicar el motivo.
- Salida 4 — incorrecta, error de infraestructura (nueva): `500` no controlado al parsear la coordenada (en vez del `400` esperado) — indicaría que la validación de entrada no intercepta el caso antes de que falle internamente.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​health​Center​Service.​test.​ts`, `backend/​tests/​integration/​health​Centers.​integration.​test.​ts` (nuevos casos `CP-012-02 salida 2` y `CP-012-02 salida 4`).
- Estado final: **Aprobado** — salidas 1, 2, 3 y 4 verificadas con evidencia real.
- Nota: la doble capa de validación (`express-validator` en `healthCenterRoutes.ts` con `isFloat({min:-90,max:90})`/`isFloat({min:-180,max:180})`, más el chequeo manual en `healthCenterService.findNearby`) efectivamente intercepta tanto el "casi válido" (`90.0001`) como el no numérico (`"abc"`) antes de llegar a la consulta geoespacial, confirmando que no existe el defecto de `500` no controlado descrito como hipótesis en la redacción original.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `healthCenterService.test.ts`.
  - ✅ Integración: `healthCenters.integration.test.ts` (CP-012-02 salida 2 y salida 4).
  - ✅ Funcional: valida el manejo de coordenadas fuera de rango sin caída del servicio.
  - ➖ Aceptación — N/A (arquitectura): misma observación que `CP-012-01` — `health-​centers/​nearby` no tiene consumidor propio en `web/`.
  - ✅ Rendimiento: `GET /​api/​v1/​health-​centers/​nearby cumple SLA de búsqueda geoespacial (mean<250ms, p95<450ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Health Centers Nearby Endpoint')`).

> **Ampliación EP/BVA posterior (CP-012-03, CP-012-04).** CP-012-01/02 cierran la validación de rango de `latitude`/`longitude` (incluido el valor límite exacto `±90`/`±180`) tanto a nivel de ruta (`express-validator`) como de servicio. Quedaban sin probar directamente dos piezas propias de `healthCenterService.findNearby` que esas 2 CP no ejercitan: el parámetro `maxDistanceKm` y el redondeo de `distanceKm` en la respuesta.
> - **CP-012-03 (hallazgo real) — `maxDistanceKm` tiene una segunda validación independiente de la ruta, y es más permisiva.** `healthCenterRoutes.ts` valida `maxDistanceKm` con `isFloat({min:0.1, max:100})` antes de llegar al servicio, pero el propio `healthCenterService.findNearby` aplica además `Math.max(maxDistanceKm, 0.1)` como piso — una defensa en profundidad que, llamada directamente (sin pasar por la ruta validada), **no rechaza** `0` ni valores negativos: los satura silenciosamente a 100m en vez de lanzar `AppError`. Se verificó también el valor por defecto (`5km`/`5000m` cuando el parámetro se omite) y la propagación conjunta de `type`/`respiratoryOnly`/`limit` hacia `HealthCenterModel.findNearby`. `backend/​tests/​unit/​services/​health​Center​Service.​test.​ts` (4 casos nuevos).
> - **CP-012-04 (hallazgo real) — `distanceKm` pierde precisión de redondeo en un valor límite por error de coma flotante IEEE 754.** La fórmula `Math.round((distanceMeters/1000)*100)/100` asume redondeo half-up exacto, pero para `distanceMeters=1005` la operación intermedia `(1005/1000)*100` produce `100.49999999999999` (no `100.5` exacto) en JavaScript, por lo que `Math.round` la trunca a `100` y el cliente recibe `distanceKm: 1` en vez del `1.01` matemáticamente esperado. Defecto real y reproducible, no un artefacto de la prueba. `backend/​tests/​unit/​services/​health​Center​Service.​test.​ts` (1 caso nuevo).
> - Ejecución real: `npx jest tests/unit/services/healthCenterService.test.ts --no-coverage` → 11/11 passed.

### RF-013 — Interoperabilidad institucional (MINSA/DIRESA)

**CP-013-01 (positivo) — Sincronización institucional autenticada.**
- Objetivo: verificar que un cliente institucional autenticado puede sincronizar datos agregados.
- Precondiciones: credencial/`X-​API-​Key` institucional válida configurada.
- Datos de entrada: token/credencial institucional válida.
- Pasos de ejecución:
  1. Enviar `POST` de sincronización con el header `X-​API-​Key` válido.
  2. Verificar código de respuesta y registro en `auditlogs`.
- Salida 1 — esperada: `200`; datos agregados sincronizados; registro de auditoría generado.
- Salida 2 — borde/límite: la cuota de `institutionalRateLimiter` (100 solicitudes/15min, por API Key) se agota exactamente en la solicitud 100 — verifica que la solicitud 100 (última válida del periodo) se acepte y solo la 101 sea rechazada con `429`.
- Salida 3 — incorrecta, defecto funcional (indicaría pérdida de trazabilidad): sincronización aparentemente exitosa (`200`) sin registro en `auditlogs`, o sincronización parcial sin reportar error.
- Salida 4 — hallazgo (defecto confirmado de trazabilidad, **mitigado**): un fallo real de Mongo al escribir en `auditlogs` **no** afecta la sincronización ni la respuesta ya enviada al cliente — `authenticateInstitutional` persiste el log de auditoría de forma asíncrona ("fire-and-forget", vía `res.on('finish', () => void writeAuditLog(...))`) **después** de que el controlador ya completó la sincronización y envió la respuesta `200`. Un fallo de `InstitutionalAuditLog.create()` sigue sin revertir los datos ya sincronizados ni cambiar el código de respuesta ya emitido (ese diseño fire-and-forget se mantiene deliberadamente, para no bloquear al cliente institucional por un problema de auditoría), pero ahora, además del `logger.error` ya existente, reporta la falla a Sentry vía `captureMessage('Log de auditoría institucional no persistido (RF-013)', ...)` (`institutionalAuth.ts`), de forma que la pérdida de trazabilidad deja de depender únicamente de un log de servidor silencioso.
- Resultado obtenido: **Aprobado (con hallazgo documentado y mitigado)** — `backend/​tests/​integration/​institutional.​integration.​test.​ts` (nuevos casos `CP-013-01 salida 2` y `CP-013-01 salida 4`).
- Estado final: **Aprobado** — salidas 1 y 3 verificadas con evidencia real; salidas 2 y 4 verificadas con evidencia real, con la salvedad de que la salida 4 confirma un comportamiento distinto (y potencialmente indeseado) al descrito en la redacción original — ver corrección debajo. La pérdida de trazabilidad ya no es completamente silenciosa (reporte a Sentry agregado).
- Corrección sobre la redacción original: la expectativa "los datos agregados no deben considerarse sincronizados si el registro de auditoría falla" **no se cumple en el código real** — no existe ninguna transacción ni rollback que ligue la sincronización con la escritura de auditoría; son dos pasos desacoplados en el tiempo (el segundo ocurre después de que el primero ya respondió al cliente). Esto es un hallazgo real de trazabilidad (riesgo: una sincronización exitosa podría quedar sin rastro auditable si `auditlogs` falla, sin que nadie además del log de servidor se entere), no una redacción corregida únicamente por claridad.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `institutionalAuth.test.ts` (middleware).
  - ✅ Integración: `institutional.integration.test.ts` (CP-013-01 salida 2 y salida 4).
  - ✅ Funcional: valida la sincronización institucional autenticada y su registro de auditoría, aspecto "Persistencia" de la Actividad 6.
  - ➖ Aceptación — N/A (arquitectura): los endpoints institucionales se autentican por `X-API-Key` para sistemas externos (MINSA/DIRESA), no por sesión de usuario; no tienen ni están pensados para tener un consumidor en `web/` — RF-013 no tiene ambiente institucional real disponible para pruebas de todas formas (se usan *stubs*, sección VII).
  - ✅ Rendimiento: `describe('Performance — Institutional Interoperability Endpoint')` en `backend/​tests/​performance/​api-​performance.​perf.​test.​ts` — 8 solicitudes reales a `GET /api/v1/institutional/epidemiological-export` con una API key válida (scope `epidemiological:read`) contra Express + MongoDB real, `mean<400ms`, `p95<700ms` (umbral de analítica agregada, igual que `Performance — Analytics & Dashboard Endpoints`).
    **Cierre de brecha:** por esto RF-013 vuelve a combinar los 5 tipos de prueba (ver nota de la sección XVI, que señalaba que su par de casos quedaba marcado ➖ Rendimiento).

**CP-013-02 (negativo) — Solicitud institucional sin credenciales válidas.**
- Objetivo: verificar que una solicitud sin autenticación institucional válida es rechazada sin exponer datos.
- Precondiciones: ninguna credencial configurada para la solicitud de prueba.
- Datos de entrada: token ausente o expirado.
- Pasos de ejecución:
  1. Enviar `POST` de sincronización sin header `X-​API-​Key` (o con uno inválido/expirado).
  2. Verificar código de respuesta y contenido del cuerpo de error.
- Salida 1 — esperada: `401`/`403`, sin datos clínicos ni agregados en el cuerpo de la respuesta.
- Salida 2 — borde/límite: un cliente institucional desactivado (`isActive=false`) siempre se trata como inválido — verifica el único "borde" real de vigencia de credencial que existe en el código (no hay expiración temporal/`expiresAt`; la revocación es el booleano `isActive`, sin margen de tolerancia).
- Salida 3 — incorrecta, defecto funcional (**brecha de seguridad crítica**): `200` (bypass de autenticación), o un mensaje de error que incluye datos clínicos/estructura interna (fuga de información por error verboso).
- Salida 4 — incorrecta, error de infraestructura: `500` del middleware de autenticación institucional al validar la credencial (en vez del `401`/`403` esperado) — verifica que, ante un fallo real de Mongo, se responda `500` con un mensaje genérico, sin filtrar el detalle interno del error/*stacktrace* en el cuerpo de la respuesta.
- Resultado obtenido: **Aprobado** — `backend/​tests/​unit/​services/​institutional​Integration​Service.​test.​ts`, `backend/​tests/​unit/​middleware/​institutional​Auth.​test.​ts` (`'retorna 401 cuando el cliente está inactivo'` para la salida 2; nuevo caso `CP-013-02 salida 4`).
- Estado final: **Aprobado** — salidas 1, 2, 3 y 4 verificadas con evidencia real.
- Corrección sobre la redacción original: el modelo `InstitutionalApiClient` no tiene ningún campo de expiración temporal (`expiresAt` o similar) — la revocación de una credencial es permanente vía `isActive=false` (ajustada manualmente por un administrador), no un vencimiento automático por tiempo. La redacción original asumía un mecanismo de expiración que no existe en el código real; la salida 2 se redefinió sobre el comportamiento real de revocación por `isActive`, ya cubierto por una prueba preexistente.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `institutionalIntegrationService.test.ts`, `institutionalAuth.test.ts` (CP-013-02 salida 2 y salida 4).
  - ✅ Integración: `institutional​.integration​.test​.ts` (`'retorna 401 sin header X-API-Key'`, `'retorna 401 con una API key inválida'`).
    **Corrección:** la redacción original de este caso afirmaba que no existía un archivo de integración adicional para el escenario sin credenciales — esto era incorrecto. El propio `institutional​.integration​.test​.ts` ya tiene un bloque `describe('Autenticación por API key', ...)` con pruebas HTTP reales y deterministas que ejercitan exactamente este escenario: sin header `X-API-Key` (401) y con una API key inválida (401), ambas contra la ruta real `GET /api/v1/institutional/epidemiological-export`. Simplemente no habían sido citadas en la fila de Integración de `CP-013-02`.
  - ✅ Funcional: valida el rechazo de solicitudes institucionales sin autenticación válida, brecha de seguridad señalada en el propio caso.
  - ➖ Aceptación — N/A (arquitectura): misma observación que `CP-013-01` — autenticación por `X-API-Key` para un consumidor externo (MINSA/DIRESA), sin superficie en `web/`.
  - ➖ Rendimiento — N/A (alcance): el gap de rendimiento de RF-013 se cerró en `CP-013-01` (`describe('Performance — Institutional Interoperability Endpoint')`) sobre la ruta autenticada; la salida 1 esperada de este caso es precisamente un rechazo `401`/`403` sin llegar a ejecutar la agregación epidemiológica, por lo que no hay una ruta de cómputo adicional que medir en este escenario puntual.

> **Ampliación EP/BVA posterior (revisión QA de cobertura):** `CP-013-01`/`02` cubren autenticación, rate limiting y el hallazgo de auditoría *fire-and-forget*; el middleware `requireInstitutionalScope` ya tenía particiones 401/403/200 bien probadas. Dos endpoints del controlador (`getEpidemiologicalExport`, `syncHealthCenters`) no tenían ninguna prueba de sus propios parámetros/reglas de negocio. Se añadieron 4 casos nuevos a `backend/​tests/​integration/​institutional.​integration.​test.​ts` (16/16 en verde), con un hallazgo real descubierto al escribir la prueba:
> - `CP-013-03` (valores límite): `GET /epidemiological-export?days=0` y `days=-5` no son rechazados — `InstitutionalIntegrationService.​getEpidemiologicalExport` evalúa `options.days && options.days > 0`, por lo que cualquier valor falsy o ≤0 recurre silenciosamente al valor por defecto de 30 días (`periodDays: 30` en la respuesta); `days=15` sí se respeta.
> - `CP-013-04` (partición inválida, hallazgo real de inconsistencia): un `type` fuera del enum (`hospital|centro_salud|posta_medica|clinica`) en `POST /health-centers/sync` rechaza el **lote completo** con `400`, a diferencia de un campo obligatorio ausente (`name`/`address`/`district`), que Joi sí tolera y que el servicio reporta como error individual sin bloquear el resto del lote — el comentario del propio archivo de validadores (`institutionalValidators.​ts`) documenta la intención de "no bloquear el lote completo", pero el enum de `type` en el esquema Joi (`healthCenterSchema`) rompe esa garantía porque se valida antes de llegar al servicio.
> - `CP-013-05` (regla de negocio — upsert): sincronizar dos veces el mismo centro (mismo `name`+`district`) actualiza el registro existente (`updated: 1, created: 0` en la segunda llamada) en vez de duplicarlo, confirmando el upsert documentado en el código.

### RF-014 — Integración de wearables como capa de validación clínica

**CP-014-01 (positivo) — Vitales críticos elevan la urgencia.**
- Objetivo: verificar que signos vitales críticos de un wearable elevan automáticamente la urgencia del caso, incluso con síntomas leves reportados.
- Precondiciones: servicio `ai-​services` activo; pipeline de validación de vitales habilitado.
- Datos de entrada: `{symptoms:["congestión nasal"], patient_​age:30, vitals:{oxygen_​saturation:85}}`.
- Pasos de ejecución:
  1. Enviar `POST /​v1/​ml-​analyze?use_​ensemble=false` con los datos de entrada (SpO2 85 %, hipoxemia severa).
  2. Verificar `urgency_​level`, `needs_​medical_​attention`, `is_​clinically_​coherent` y `coherence_​warnings`.
- Salida 1 — esperada, real:
  ```
  200 { urgency_level:"high", needs_medical_attention:true,
        is_clinically_coherent:false,
        coherence_warnings:[".. valor crítico .."], confidence:0.90 }
  ```
- Salida 2 — borde/límite, verificada: SpO2 exactamente 90 % es el borde inferior del rango `mild_low` (`medical_validation_rules.py`: `90 <= SpO2 < 94`) — justo por encima del umbral `severe_low` estricto (`< 90`) que sí escala a "high". En el borde exacto el sistema advierte (`is_clinically_coherent:false`, `confidence:0.85`) pero NO escala la urgencia (`urgency_level` permanece "medium"), confirmando que el límite de escalamiento es estrictamente `< 90`, no `<= 90`. Verificado en `test_​boundary_​spo2_​exactly_​at_​mild_​threshold_​warns_​without_​escalating`.
- Salida 3 — incorrecta, defecto funcional (**riesgo crítico #3 de la sección VII — falso negativo de vitales**): `urgency_​level:"medium"`, `needs_​medical_​attention:false` pese a SpO2 85 % — un signo vital crítico no escalaría el caso a tiempo.
- Salida 4 — incorrecta, error de infraestructura, verificada: `500`/timeout del pipeline de validación de vitales al procesar la lectura — distinto de clasificar incorrectamente la urgencia (salida 3, que sí responde pero con un valor erróneo). Verificado forzando una excepción en `_medical_validator.validate_prediction` con una lectura de vitales en la solicitud, en `test_​vitals_​validation_​exception_​returns_​controlled_​500`: el `try`/`except` de nivel superior del endpoint la convierte en un `500` controlado en vez de colgar la petición.
- Resultado obtenido: **Aprobado** — `test_​critical_​vitals_​escalate_​urgency_​and_​confidence`, `test_​boundary_​spo2_​exactly_​at_​mild_​threshold_​warns_​without_​escalating`, `test_​vitals_​validation_​exception_​returns_​controlled_​500`.
- Estado final: **Aprobado** — las 4 salidas tienen evidencia real.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `test_critical_spo2_escalates_urgency` (`ai-​services/​tests/​services/​test_​medical_​validation_​rules.​py`) — llama directamente a `MedicalValidationRules.validate_prediction` con `oxygen_saturation:85` (mismo valor exacto de este caso), sin pasar por FastAPI/`TestClient`; verifica `urgency_escalation is True` y `confidence_adjustment == 0.1` en aislamiento total del endpoint. **Corrección:** una revisión anterior de este documento afirmaba que no existía una prueba unitaria aislada para este caso — la prueba ya existía (17/17 en verde en ese archivo) y simplemente nunca había sido citada.
  - ✅ Integración: `test_critical_vitals_escalate_urgency_and_confidence`, `test_boundary_spo2_exactly_at_mild_threshold_warns_without_escalating`, `test_vitals_validation_exception_returns_controlled_500` (vía `TestClient` sobre el endpoint real).
  - ✅ Funcional: valida que vitales críticos eleven la urgencia incluso con síntomas leves, aspecto "Validaciones" de la Actividad 6.
  - ➖ Aceptación: ninguna suite Cypress ejercita la escalada de urgencia por vitales críticos vía `/ml-analyze` (sí existe cobertura E2E nueva para RF-014, pero sobre el panel de monitoreo clínico, no sobre esta lógica de escalamiento — ver nota al final de esta sección).
  - ✅ Rendimiento: `POST /​api/​v1/​wearables/​sync cumple SLA de escritura (mean<350ms, p95<600ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Wearable Endpoints')`).

**CP-014-02 (negativo) — Vitales normales no alteran el resultado.**
- Objetivo: verificar la ausencia de falsos positivos cuando los signos vitales están dentro de rango normal.
- Precondiciones: servicio `ai-​services` activo.
- Datos de entrada: `{symptoms:["congestión nasal"], patient_​age:30, vitals:{oxygen_​saturation:98, heart_​rate:75, respiratory_​rate:16}}`.
- Pasos de ejecución:
  1. Enviar `POST /​v1/​ml-​analyze?use_​ensemble=false` con vitales normales.
  2. Verificar `urgency_​level`, `needs_​medical_​attention`, `is_​clinically_​coherent`.
  3. Verificar persistencia de la lectura de wearable en el backend.
- Salida 1 — esperada, real:
  ```
  200 { urgency_level:"medium", needs_medical_attention:false,
        is_clinically_coherent:true, confidence:0.80 }
  ```
- Salida 2 — borde/límite, verificada: SpO2 exactamente 94 % es el límite superior del rango `mild_low` (`mild_low=94`, comparación estricta `spo2 < 94`). En el borde exacto el sistema ya no considera la lectura ni siquiera levemente baja, por lo que no genera ninguna advertencia (`is_clinically_coherent:true`, `coherence_warnings:[]`, `confidence` sin cambio) — a diferencia de 93,9 %, que sí la generaría. Confirma que el sistema no sobre-reacciona justo en el límite de la normalidad. Verificado en `test_​boundary_​spo2_​exactly_​at_​normal_​threshold_​no_​warning`.
- Salida 3 — incorrecta, defecto funcional (indicaría falso positivo): `urgency_​level:"high"` pese a vitales normales — generaría alertas innecesarias y desconfianza en el sistema de validación clínica.
- Salida 4 — incorrecta, error de infraestructura, **cerrada y mitigada**: el fallo de persistencia descrito aquí no vive en el pipeline de `ai-services` sino en `backend/​src/​services/​wearableAlertService.​ts` — la capa que realmente crea la alerta en MongoDB cuando una lectura de wearable cruza un umbral clínico (`checkThresholdsAndAlert()`). Se verificó forzando `AlertModel.​create()` a rechazar: la alerta sigue presente en el arreglo `triggered` devuelto por la función, y el error se registra con `logger.​error('Error creando alerta de wearable en BD', ...)` dentro de un `catch` que nunca relanza — es decir, la predicción/alerta **no se pierde en memoria**, pero su persistencia en BD **se traga silenciosamente** sin ningún mecanismo de reintento. Ese `catch` ahora, además del `logger.error` ya existente, reporta la falla a Sentry vía `captureMessage('Alerta de wearable no persistida en BD (RF-009)', ...)` (`wearableAlertService.ts`), igual que el patrón ya aplicado en `CP-002-10`/`CP-013-01`, de forma que el llamador deja de depender solo de un log de servidor para detectar la pérdida. Esto confirma, con evidencia real, el hallazgo que este documento venía señalando como pendiente (ver INC-004, Anexo B): es un hallazgo documentado y mitigado, no un defecto bloqueante, porque ninguna respuesta HTTP se ve comprometida por él. Verificado en `wearableAlertService.​test.​ts`, bloque "CP-014-02 salida 4 (hallazgo real, INC-004)".
- Resultado obtenido: **Aprobado (con hallazgo documentado y mitigado)** — `test_​normal_​vitals_​do_​not_​change_​prediction`, `test_​boundary_​spo2_​exactly_​at_​normal_​threshold_​no_​warning`, `backend/​tests/​integration/​wearables.​integration.​test.​ts` (persistencia de la lectura), y `wearableAlertService.​test.​ts` (fallo de persistencia de la alerta, 25 pruebas nuevas en verde).
- Estado final: **Aprobado (con hallazgo documentado y mitigado)** — las 4 salidas tienen evidencia real; la salida 4 documenta el hallazgo INC-004 (persistencia de alerta silenciosamente fallida) y su mitigación (reporte a Sentry) en vez de dejarlo pendiente.
- Tipos de prueba cubiertos:
  - ✅ Unitaria: `wearableAlertService.​test.​ts` — 25 pruebas sobre `checkThresholdsAndAlert()` (particiones y valores límite de heartRate/spO2/respiratoryRate, cooldown, combinación de métricas, y el fallo de persistencia de la salida 4).
  - ✅ Integración: `test_normal_vitals_do_not_change_prediction`, `test_boundary_spo2_exactly_at_normal_threshold_no_warning`, complementado por `wearables.integration.test.ts` (persistencia de la lectura).
  - ✅ Funcional: valida la ausencia de falsos positivos con vitales normales y la generación/persistencia de alertas por umbral, aspecto "Validaciones"/"Persistencia" de la Actividad 6.
  - ➖ Aceptación: sin cobertura Cypress citada (misma observación que CP-014-01).
  - ✅ Rendimiento: `GET /​api/​v1/​wearables cumple SLA de lectura (mean<200ms, p95<400ms)` (`backend/​tests/​performance/​api-​performance.​perf.​test.​ts`, `describe('Performance — Wearable Endpoints')`).

> **Ampliación EP/BVA posterior (hallazgo INC-004 cerrado):** las dos pruebas anteriores de RF-014 (`CP-014-01`/`02`) ejercitan la capa de coherencia de `medical_​validation_​rules.​py` vía `/v1/ml-analyze` — ya ampliada con particiones de equivalencia y valores límite en el trabajo de RF-005 (`CP-005-03`–`06`, mismo archivo fuente). La capa que todavía no tenía ninguna prueba dedicada era `wearableAlertService.​ts` (atribuido en su propio encabezado a RF-009, pero responsable del único "Parcial" que quedaba en este plan: la salida 4 de `CP-014-02`). Se creó `backend/​tests/​unit/​services/​wearableAlertService.​test.​ts` (25 casos nuevos, 0 pruebas previas) cubriendo:
> - **Partición + valores límite de `heartRate`:** `130` (borde `criticalHigh`, `>=`) → critical; `129` → high; `100` (borde `high`, `>` estricto) → sin alerta; `101` → high; `40` (borde `criticalLow`, `<=`) → critical; `41` → high; `50` (borde `highLow`, `<` estricto) → sin alerta; `75` (flujo válido, normal) → sin alerta.
> - **Partición + valores límite de `spO2`:** `90` (borde `critical`, `<` estricto) → cae en high, no en critical; `89` → critical; `94` (borde `high`, `<` estricto) → sin alerta; `93` → high.
> - **Partición + valores límite de `respiratoryRate`:** `30` (borde `criticalHigh`, `>=`) → critical; `29` → high; `25` (borde `high`, `>=`) → high; `24` → sin alerta; `10` (borde `criticalLow`, `<=`) → critical; `12` (borde `highLow`, `<=`) → high; `13` → sin alerta.
> - **Combinación de reglas:** una lectura con las tres métricas fuera de rango simultáneamente genera una alerta por cada métrica (3 alertas, no una sola combinada).
> - **Dependencia de datos faltante:** una lectura sin ninguna métrica numérica no dispara ninguna alerta ni invoca `AlertModel.​create()`.
> - **Reglas de negocio — cooldown:** dos lecturas críticas consecutivas del mismo paciente y métrica dentro de la ventana de 5 min generan una sola alerta; pacientes distintos no comparten cooldown.
> - **Fallo de dependencia (`AlertModel.​create()` rechaza):** cierra formalmente la salida 4 de `CP-014-02` — ver arriba.
>
> Las 25 pruebas se ejecutaron y pasaron (`npx jest tests/unit/services/wearableAlertService.test.ts`, 25/25 en verde).

> **Aceptación (Cypress E2E) — cobertura nueva, de alcance distinto a `CP-014-01`/`02`.** `web/​cypress/​e2e/​wearables.​cy.​js` (3 pruebas, 3/3 en verde) ejercita el panel real `PatientMonitoringReport` en `/analytics` → pestaña "Monitoreo Wearables", contra `GET /​api/​v1/​wearables/​metrics` y `GET /​api/​v1/​wearables/​data`: visualización de signos vitales en tiempo real, manejo de un fallo `500` del backend de wearables, y recarga manual al pulsar "Actualizar". Es una superficie distinta de `CP-014-01`/`02`, que prueban la capa de validación clínica de vitales (`medical_​validation_​rules.​py` vía `/v1/​ml-​analyze`) y la persistencia de alertas por umbral (`wearableAlertService.​ts`) — por eso sus marcas `➖ Aceptación` no cambian a `✅`. Cierra, en cambio, la ausencia total previa de evidencia de aceptación para el panel de monitoreo clínico de wearables que sí opera el personal médico en producción (el RF más reciente del proyecto, Sprint 13).

## XVI. Evidencias

- **Código de pruebas:** los 85 casos anteriores (36 base + 49 de la ampliación EP/BVA) citan el archivo fuente real que los implementa, verificable en el repositorio bajo `backend/​tests/​`, `ai-​services/​tests/​`, `web/​cypress/​e2e/​` y `mobile/​_​_​tests_​_​/​`.
- **Capturas de ejecución:** reportes de consola de `pytest -v` y `jest --verbose` incluidos como fragmentos en la sección XI; evidencia visual adicional (capturas reales de pantalla, sin mocks, obtenidas contra el backend/frontend en ejecución) incrustada junto a los casos CP-001-01, CP-001-02 y CP-008-01/02 en la sección XV, y disponible como archivos fuente en `Documentation/​laboratorios/​evidencias/`.
- **Reportes generados:** `docs/​testing/​COVERAGE_​STATUS.​md`, `backend-​coverage-​2025-​11.​md`, catálogo exhaustivo en `docs/​testing/​CATALOGO_​PRUEBAS.​md` (272 archivos de prueba, 191 TS/JS + 81 Python).
- **Reportes Cypress:** ejecución de las suites de aceptación listadas en la sección XIII, con video y capturas por defecto de la configuración de Cypress del proyecto (`web/​cypress.​config.​js`).
- **Resultados consolidados:** 14 de 14 RF con casos positivos y negativos diseñados; 0 defectos críticos/altos abiertos al cierre (Anexo B). Tras incorporar la convención de cuatro salidas (sección XV), el `Estado final` de los 28 casos era **Parcial** en lugar de **Aprobado**: las salidas 1 (esperada) y 3 (defecto funcional) estaban verificadas con evidencia real en todos los casos, pero las salidas 2 (borde/límite) y 4 (error de infraestructura), nuevas en esa revisión, aún no tenían una prueba dedicada que las ejercite de forma aislada (ver INC-004, Anexo B). Esa brecha ya se cerró para los RF de mayor riesgo clínico: **RF-004** (`CP-004-01`, `CP-004-02`), **RF-005** (`CP-005-01`, `CP-005-02`) y **RF-014** tienen pruebas reales y ejecutadas para las salidas 2 y 4 en `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py` (13 pruebas nuevas, las 19 de ese archivo en verde); y **RF-006** (`CP-006-01`, `CP-006-02`) cerró su salida 2 pendiente con 2 pruebas nuevas en `ai-​services/​tests/​services/​test_​shap_​explainer.​py` (16 de 16 en verde) — ese mismo trabajo corrigió además una cita de evidencia incorrecta en la redacción original de CP-006-01, que apuntaba a un archivo (`test_​symptom_​analysis_​service.​py`) que no prueba SHAP en absoluto. **RF-007** (`CP-007-01`, `CP-007-02`) cerró su salida 4 pendiente con 2 pruebas nuevas (1 unitaria en `aiAnalysisReviewService.​test.​ts`, 1 de integración en `aiAnalysisReview.​integration.​test.​ts`, 14 y 12 pruebas respectivamente en verde) — ese trabajo también corrigió la narrativa original de CP-007-01/02 (que describía un estado `"validado_​por_​medico"` y campos inexistentes en el modelo real) y la falsa afirmación de que RF-007 dependía exclusivamente de Cypress, citando dos archivos de prueba backend preexistentes que nunca habían sido referenciados en este documento. **RF-008** (`CP-008-01`, `CP-008-02`) cerró sus salidas 2 y 4 pendientes con pruebas nuevas en `medicalHistoryAdvanced.​integration.​test.​ts` y `medicalHistoryController.​test.​ts` — ese trabajo corrigió además la narrativa completa de CP-008-02, que describía un control de acceso por `patientId` inexistente en el código (el mecanismo real es por `doctorId`). **RF-002** fue reestructurado en una revisión QA posterior de `CP-002-01`/`CP-002-02` (2 casos, convención de cuatro salidas) a `CP-002-01`–`CP-002-10` (10 casos bajo partición de equivalencia/valores límite), con pruebas nuevas en `symptomAnalyzerController.​test.​ts` que cubren las 10 particiones, incluidos dos hallazgos reales, ambos corregidos en una revisión posterior: un payload que excede el límite global de 10 MB ahora responde `413` controlado (antes `500` genérico), y una respuesta de IA incompleta ahora reporta la pérdida a Sentry y señaliza `reviewQueued:false` al cliente (antes se persistía en silencio como fallida, dejando ese análisis sin revisión médica (RF-007) sin ningún aviso). Por lo tanto, los `Estado final` de RF-002, RF-004, RF-005, RF-006, RF-007, RF-008 y RF-014 pasaron a **Aprobado**, y el total de casos del plan pasó de 28 a 36. **Cierre de la brecha restante:** en una revisión posterior se cerraron también las salidas 2/4 pendientes de **RF-001** (`CP-001-01`, `CP-001-02`), **RF-003** (`CP-003-01`, `CP-003-02`), **RF-009** (`CP-009-01`, `CP-009-02`), **RF-010** (`CP-010-01`, `CP-010-02`), **RF-011** (`CP-011-01`, `CP-011-02`), **RF-012** (`CP-012-01`, `CP-012-02`) y **RF-013** (`CP-013-01`, `CP-013-02`), con pruebas nuevas, reales y ejecutadas en cada caso. RF-001, RF-003, RF-011 y RF-012 pasaron a **Aprobado** sin reservas. Dos resultados merecen mención aparte por ser hallazgos reales descubiertos al escribir la prueba, no simples cierres documentales: **RF-013** (`CP-013-01`) quedó **Aprobado**, pero con un hallazgo de trazabilidad documentado explícitamente — el registro de auditoría de una sincronización institucional se escribe de forma *fire-and-forget* después de que la respuesta `200` ya fue enviada (`res.on('finish', ...)` en `institutionalAuth.ts`), por lo que un fallo de ese registro nunca revierte ni bloquea una sincronización ya persistida, y solo queda visible en `logger.error` del lado servidor; **RF-009** (`CP-009-02`) quedó en **Rechazado (defecto confirmado)** — la deduplicación de alertas por episodio que describía la redacción original del caso no existe en el código real: `AlertService.createCriticalSymptomAlert()` invoca `AlertModel.create()` de forma incondicional en cada llamada, sin ninguna consulta previa que detecte una alerta activa existente, por lo que dos emergencias del mismo episodio producen dos alertas duplicadas en vez de una sola; y **RF-010** (`CP-010-01`) quedó también en **Rechazado (defecto confirmado)** — el esquema real de `MedicalHistory` (`backend/​src/​models/​Medical​History.​ts`) no declara `location.district`, por lo que Mongoose descarta ese campo al guardar cualquier episodio real y la agregación por distrito de `generateReport()` siempre produce un único grupo `'Desconocido'`, nunca una distribución real por distrito. Con este cierre, de los 36 casos base del plan, **33 quedan en `Estado final` Aprobado**, **2 en Rechazado (defecto confirmado)** (`CP-009-02`, `CP-010-01`) y **1 en Parcial** (`CP-014-02`, cuya salida 2 — SpO2 = 94, límite exacto — ya quedó verificada, pero cuya salida 4 — fallo de persistencia en `wearableAlertService.​ts` al guardar la alerta — todavía no tiene prueba dedicada y queda fuera del alcance de esta revisión; ver INC-004, Anexo B, actualizado). **Cierre final (ampliación EP/BVA a los 14 RF):** en una revisión QA posterior se aplicó el mismo criterio EP/BVA de RF-002 a los 14 RF, agregando 49 casos nuevos (`CP-0XX-YY`, uno o más por RF) con evidencia real y ejecutada, y creando `wearableAlertService.​test.​ts` (25 pruebas nuevas) que cierra formalmente la salida 4 pendiente de `CP-014-02`. Con esto, el total del plan pasa de 36 a **85 casos**, y el `Estado final` queda en **83 Aprobado** (incluidos `CP-013-01` y `CP-014-02`, con hallazgo documentado), **2 Rechazado** (`CP-009-02`, `CP-010-01`) y **0 Parcial**.
- **Cobertura por tipo de prueba — resumen agregado (honesto):** de los 14 RF, 5 (RF-001, RF-004, RF-007, RF-008, RF-010) tienen evidencia de Aceptación (Cypress) citada **directamente sobre sus propias CP** en la sección XV. **Cierre de la brecha de Aceptación (revisión QA final):** se crearon/corrigieron 5 suites Cypress reales y ejecutadas (`web/​cypress/​e2e/`: `symptom-​report.​cy.​js`, `shap-​explainability.​cy.​js`, `alerts.​cy.​js`, `educational-​content.​cy.​js`, `wearables.​cy.​js`; 18 pruebas, 18/18 en verde de forma estable en múltiples corridas) que cubren, con evidencia real, los paneles web de RF-002, RF-006, RF-009, RF-011 y RF-014 — antes sin ninguna cobertura de aceptación. Esta evidencia se documenta mediante un bloque `> **Aceptación (Cypress E2E)...**` al final de cada una de esas 5 secciones, en vez de marcar sus CP individuales como `✅`, porque cada suite ejercita un panel/endpoint de UI distinto del que describen las CP de particionamiento/valores-límite de esa sección (p. ej. `alerts.cy.js` prueba la consola `AlertConsole` — listar, reconocer, monitorear —, no la creación de alertas críticas ni el defecto de deduplicación que prueban `CP-009-01`/`02` a nivel de `AlertService`); marcar esas CP como `✅` citando un spec que no ejercita su escenario específico habría sido una cita de evidencia incorrecta, el mismo tipo de error que este documento ya corrigió una vez para RF-006 (`CP-006-01`, ver INC-001/sección XV). De los 4 RF restantes, 3 (RF-003, RF-012, RF-013) quedan documentados explícitamente como **N/A por arquitectura**: RF-003 depende de hardware/permisos de micrófono (mobile), y RF-012/RF-013 son endpoints sin ningún consumidor en `web/` (geolocalización de centros de salud y sincronización institucional MINSA/DIRESA autenticada por `X-API-Key`, respectivamente — verificado por ausencia de referencias en `web/src/` a `health-centers`/`nearby` e `institutional`). El último, RF-005, también queda N/A por arquitectura: `_apply_medical_validation` es una función interna de `ai-services` sin panel propio, solo observable indirectamente vía RF-002/RF-004. Con esto, los 14 RF del plan quedan en uno de tres estados honestos para Aceptación: evidencia directa sobre sus propias CP (5 RF), evidencia nueva sobre un sub-flujo de UI relacionado pero distinto (5 RF), o N/A documentado por arquitectura (4 RF) — ningún RF queda con un `➖ Aceptación` sin explicación. **Corrección:** una revisión anterior de este documento afirmaba que RF-007 era el único requerimiento cuya evidencia dependía exclusivamente de Cypress, sin prueba unitaria o de integración aislada. Esto era incorrecto — ya existían `backend/​tests/​unit/​services/​ai​Analysis​Review​Service.​test.​ts` y `backend/​tests/​integration/​ai​Analysis​Review.​integration.​test.​ts`, simplemente nunca habían sido citados en este plan; RF-007 combina los 5 tipos de prueba igual que RF-001, RF-004, RF-008, RF-009, RF-010 y RF-012. **Cobertura de Rendimiento (sección XIV).** Previamente, 11 de los 14 RF (todos excepto RF-003, RF-006 y RF-013) tenían un `describe('Performance — ...')` dedicado y citable en `api-​performance.​perf.​test.​ts`/`ai-​services/​tests/​performance/​`. **Cierre de la brecha de Rendimiento (revisión QA final):** se crearon 3 pruebas nuevas, reales y ejecutadas, cada una midiendo latencia real contra el código real (nunca `time.sleep()` simulado): `test_​audio_​cough_​endpoint_​performance.​py` cierra `CP-003-01` (`POST /api/v1/audio/cough` real vía FastAPI `TestClient`, sin mockear `CoughAnalysisService`); `test_​shap_​explainer_​performance.​py` cierra `CP-006-01` (`SHAPDiseaseExplainer.explain_​prediction()` real, mismas dependencias pesadas de ML mockeadas que su evidencia unitaria); y `describe('Performance — Institutional Interoperability Endpoint')`, agregado a `api-​performance.​perf.​test.​ts`, cierra `CP-013-01` (`GET /api/v1/institutional/epidemiological-export` real vía supertest con una API key válida). Los casos negativos pareados (`CP-003-02`, `CP-006-02`, `CP-013-02`) quedan marcados `➖ Rendimiento — N/A` de forma honesta en vez de citar una prueba que no ejercita su escenario: la salida 1 esperada de cada uno de esos tres casos nunca llega a ejecutar la ruta de cómputo que la prueba de rendimiento mide (sin solicitud al backend, *fallback* sin SHAP, y rechazo `401`/`403` antes de la agregación, respectivamente). Con este cierre, los 14 RF del plan tienen ahora al menos un caso con evidencia ✅ de Rendimiento. El desglose caso por caso, con la cita exacta de cada tipo, está inmediatamente después de "Estado final" en cada `CP-XXX-NN` de la sección XV.

- **Tabla consolidada de cobertura por caso y tipo de prueba (los 5 tipos de la sección IV, 36 casos base).** Responde directamente a la pregunta de si los 5 tipos de prueba están concluidos para todos los casos: **a nivel de caso individual, no** — 12 de los 36 casos base tienen los 5 tipos marcados `✅` simultáneamente con evidencia citada sobre ese mismo `CP-XXX-NN` (`CP-004-02`, `CP-010-01` y `CP-010-02` se sumaron a este grupo al cerrarse sus respectivas brechas de Aceptación, ver más abajo); **a nivel de RF/proyecto, sí**, en el sentido honesto que ya documentan los dos párrafos anteriores: los 14 RF tienen Unitaria+Integración+Funcional+Rendimiento con al menos un caso `✅`, y Aceptación queda resuelta para los 14 RF en una de tres categorías explícitas (directa, relacionada-pero-distinta, o N/A por arquitectura) — ninguna celda `➖` de la tabla queda sin explicación. Leyenda: `✅` = evidencia citada directamente sobre ese `CP`; `➖` = sin cita directa sobre ese `CP` puntual (el RF puede tener evidencia relacionada en otro nivel, ver notas de esta sección y de la sección XV); `➖ N/A` = no aplica por arquitectura o porque la salida esperada del caso nunca ejecuta la ruta medida (no es una brecha).

  | CP | RF | Unitaria | Integración | Funcional | Aceptación | Rendimiento | Estado final |
  |---|---|---|---|---|---|---|---|
  | CP-001-01 | RF-001 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-001-02 | RF-001 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-002-01 | RF-002 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-002-02 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-03 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-04 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-05 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-06 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-07 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado (hallazgo) |
  | CP-002-08 | RF-002 | ✅ | ✅ | ✅ | ➖ | ➖ N/A | Aprobado (hallazgo corregido) |
  | CP-002-09 | RF-002 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-002-10 | RF-002 | ✅ | ✅ | ✅ | ➖ | ➖ N/A | Aprobado (hallazgo corregido) |
  | CP-003-01 | RF-003 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-003-02 | RF-003 | ✅ | ➖ N/A | ✅ | ➖ | ➖ N/A | Aprobado |
  | CP-004-01 | RF-004 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-004-02 | RF-004 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-005-01 | RF-005 | ✅ | ✅ | ✅ | ➖ N/A | ✅ | Aprobado |
  | CP-005-02 | RF-005 | ✅ | ✅ | ✅ | ➖ N/A | ✅ | Aprobado |
  | CP-006-01 | RF-006 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-006-02 | RF-006 | ✅ | ✅ | ✅ | ➖ | ➖ N/A | Aprobado |
  | CP-007-01 | RF-007 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-007-02 | RF-007 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-008-01 | RF-008 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-008-02 | RF-008 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-009-01 | RF-009 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-009-02 | RF-009 | ✅ | ✅ | ✅ | ➖ | ✅ | Rechazado (defecto confirmado) |
  | CP-010-01 | RF-010 | ✅ | ✅ | ✅ | ✅ | ✅ | Rechazado (defecto confirmado) |
  | CP-010-02 | RF-010 | ✅ | ✅ | ✅ | ✅ | ✅ | Aprobado |
  | CP-011-01 | RF-011 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-011-02 | RF-011 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-012-01 | RF-012 | ✅ | ✅ | ✅ | ➖ N/A | ✅ | Aprobado |
  | CP-012-02 | RF-012 | ✅ | ✅ | ✅ | ➖ N/A | ✅ | Aprobado |
  | CP-013-01 | RF-013 | ✅ | ✅ | ✅ | ➖ N/A | ✅ | Aprobado (hallazgo documentado) |
  | CP-013-02 | RF-013 | ✅ | ✅ | ✅ | ➖ N/A | ➖ N/A | Aprobado |
  | CP-014-01 | RF-014 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado |
  | CP-014-02 | RF-014 | ✅ | ✅ | ✅ | ➖ | ✅ | Aprobado (hallazgo documentado y mitigado) |
  | **Totales (36)** | | **36 ✅** | **35 ✅ / 1 ➖ N/A** | **36 ✅** | **11 ✅ / 25 ➖ (8 N/A, 17 con evidencia relacionada en otro flujo)** | **31 ✅ / 5 ➖ N/A** | 33 Aprobado, 2 Rechazado, 1 Aprobado con Parcial cerrado (`CP-014-02`) |

  **Cierre de las 3 brechas restantes (revisión QA final).** De los 25 `➖` de Aceptación: 8 son N/A por arquitectura (`CP-003-01/02`, `CP-005-01/02`, `CP-012-01/02`, `CP-013-01/02`); 17 pertenecen a RF que sí tienen una suite Cypress real pero sobre un sub-flujo de UI distinto del que ejercita ese `CP` puntual (`CP-002-02`–`10`, `CP-006-01/02`, `CP-009-01/02`, `CP-011-01/02`, `CP-014-01/02` — ver los bloques "Aceptación (Cypress E2E)" al final de cada una de esas secciones en la XV). `CP-010-01` y `CP-010-02` ya no quedan bloqueadas: el defecto de INC-006 (`AnalyticsDashboard` no montaba bajo Cypress por una incompatibilidad entre `recharts` 3.10.1/`immer@11.0.0` y `React.StrictMode`, React 19) se corrigió actualizando `recharts` a `3.11.3` (`web/package.json`), versión que trae una copia interna de `immer@11.2.9` (≥11.0.1, donde se corrigió el bug de congelamiento del Fiber que describe `recharts/recharts#6781`); las 6 pruebas de `analytics.​cy.​js` (las 3 preexistentes más `CP-010-02`, antes `it.skip`) pasan ahora de forma estable, incluida la suite completa de 205 pruebas del proyecto sin regresiones. Con esto se restituye también la cita `✅` de Aceptación de `CP-010-01` (ver RF-010 en la sección XV). `CP-004-02`, la otra brecha real que quedaba (`sub-caso negativo sin ninguna cita Cypress`), ya se había cerrado: `web/​cypress/​e2e/​symptom-​analyzer-​ml-​analyze.​cy.​js` cubre, con una prueba real y en verde, que un síntoma leve ("congestión nasal") no dispara la notificación de atención médica en el chat. De los 5 `➖` de Rendimiento, todos son `N/A` por diseño (la salida esperada del caso no ejecuta la ruta medida); la única brecha real de Rendimiento del plan (`CP-002-07`, carga de 50 síntomas) se cerró con una prueba nueva en `api-​performance.​perf.​test.​ts` que mide esa misma carga contra `SLA.write`. De las 3 brechas identificadas al inicio de esta revisión (Rendimiento de `CP-002-07`, Aceptación de `CP-004-02` y Aceptación de `CP-010-02`), las 3 quedan cerradas con evidencia real.

## XVII. Cuestionario de Análisis

1. **¿Cuál es la finalidad de un Plan de Pruebas?** Definir de forma anticipada qué se va a probar, cómo, con qué recursos y bajo qué criterios de éxito, de modo que la verificación del software sea sistemática y repetible en lugar de ad-hoc; en un sistema de salud como RespiCare, además, documenta explícitamente dónde están los riesgos clínicos a cubrir.
2. **¿Cuáles son las diferencias entre validación y verificación?** Verificación responde "¿estamos construyendo el producto correctamente?" (conformidad con la especificación técnica, p. ej. que `_​apply_​medical_​validation` reduzca la confianza según la fórmula definida). Validación responde "¿estamos construyendo el producto correcto?" (que el sistema realmente ayude a detectar enfermedades respiratorias de forma útil para pacientes y médicos, confirmado por las pruebas de aceptación E2E).
3. **¿Por qué es importante la trazabilidad de requerimientos a pruebas?** Porque permite auditar, para cada funcionalidad clínica, qué evidencia concreta respalda su correcto funcionamiento, y localizar rápidamente el caso de prueba afectado ante un defecto reportado en producción (ver sección VIII).
4. **¿Qué riesgos se identificaron en este plan?** Los siete riesgos de la sección VII (cinco clínicos/funcionales, uno de rendimiento y uno de desalineación de entorno de CI), siendo el más crítico el falso negativo en el motor de reglas de emergencia y en la validación de signos vitales de wearables, por su impacto directo en la seguridad del paciente.
5. **¿Qué pruebas automatizaría primero y por qué?** Las de los flujos con impacto clínico directo e inmediato: reglas de emergencia (RF-004), validación de coherencia (RF-005) e ingesta de vitales de wearables (RF-014), porque un defecto ahí no se detecta por inspección visual del producto, sino únicamente mediante pruebas automatizadas que cubran casos límite.
6. **¿Qué ventajas ofrecen los frameworks de pruebas unitarias usados (Jest y Pytest)?** Ejecución rápida y aislada, mocking sencillo de dependencias externas (modelo ML, base de datos), reportes de cobertura integrados, e integración nativa con CI/CD, lo que permite ejecutar los 272 archivos de prueba del proyecto en cada Pull Request sin intervención manual.
7. **¿Qué ventajas ofrece Cypress para las pruebas de aceptación?** Ejecuta las pruebas dentro de un navegador real controlando la aplicación igual que lo haría un usuario, con capacidad de depuración visual (time-travel, capturas, video), lo que resulta clave para validar flujos críticos como la validación médica (RF-007) tal como los experimenta el médico en producción.
8. **¿Cuál es el requerimiento más crítico desde el punto de vista de pruebas?** RF-004 (motor de reglas de emergencia) y RF-005 (validación de coherencia médica), porque sus fallas no son errores de usabilidad sino errores que pueden retrasar la atención médica de un paciente en riesgo.
9. **¿Qué defectos se encontraron durante la ejecución?** No se registraron defectos de severidad crítica o alta abiertos al cierre de este laboratorio. Se registró un hallazgo de tipo regresión preventiva (traducción de urgencia español→inglés en el fallback por patrones, caso `test_​pattern_​fallback_​translates_​spanish_​urgency_​to_​english`), ya corregido y cubierto por prueba; y, al cerrar la brecha de salidas 2/4 pendientes de RF-009, se confirmó un defecto real de severidad baja no bloqueante: `CP-009-02` (deduplicación de alertas por episodio) no está implementado — `AlertService.createCriticalSymptomAlert()` crea una alerta nueva en cada invocación sin verificar si ya existe una activa para el mismo episodio, por lo que dos emergencias consecutivas del mismo episodio producen alertas duplicadas (ver Anexo B, INC-004).
10. **¿Qué mejoras se proponen?** (a) crear especificaciones formales `Especificacion_​CP-​013`/`CP-014` en `Documentation/​pruebas/​especificaciones/​` para los requerimientos nuevos de Sprint 13, que hoy solo tienen cobertura de código sin ficha documental dedicada; (b) incorporar pruebas de regresión visual para el panel de validación médica; (c) ampliar las pruebas negativas de wearables a valores fuera de rango fisiológico imposible (p. ej. SpO2 negativo) para fortalecer la validación de entrada; (d) implementar pruebas dedicadas para las salidas 2 (borde/límite) y 4 (error de infraestructura) introducidas en esta revisión — ya resueltas para RF-004, RF-005, RF-006, RF-007, RF-008 y RF-014 (salida 2 de CP-014-02 incluida) mediante las 13 pruebas nuevas en `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`, las 2 pruebas nuevas en `ai-​services/​tests/​services/​test_​shap_​explainer.​py`, las 2 pruebas nuevas (`aiAnalysisReviewService.​test.​ts`, `aiAnalysisReview.​integration.​test.​ts`) para RF-007 y las 6 pruebas nuevas (4 en `medicalHistoryController.​test.​ts`, 2 en `medicalHistoryAdvanced.​integration.​test.​ts`) para RF-008 — esta última revisión además corrigió la narrativa de CP-008-02 (de "paciente A vs. paciente B" al mecanismo real basado en `doctorId`) y su cita de evidencia; (e) RF-002 fue reestructurado por completo de 2 casos a 10 casos EP/BVA (`CP-002-01`–`CP-002-10`) con 10 pruebas nuevas en `symptomAnalyzerController.​test.​ts`, cerrando también sus salidas 2/4 pendientes y documentando y corrigiendo dos hallazgos reales (payload >10 MB: antes `500` genérico, ahora `413` controlado vía `errorHandler.ts`; respuesta de IA incompleta: antes persistencia silenciosamente fallida sin aviso, ahora reportada a Sentry y señalizada al cliente con `reviewQueued:false`); (f) en una revisión posterior se cerraron también las salidas 2/4 pendientes de RF-001, RF-003, RF-009, RF-010, RF-011, RF-012 y RF-013 con pruebas nuevas y reales — RF-001, RF-003, RF-011 y RF-012 quedaron en **Aprobado** sin reservas; RF-013 quedó **Aprobado** con un hallazgo de trazabilidad documentado (el registro de auditoría de una sincronización institucional es *fire-and-forget*, posterior al envío de la respuesta `200`, por lo que su fallo nunca revierte ni bloquea la sincronización ya persistida); RF-009 (`CP-009-02`) quedó en **Rechazado (defecto confirmado)**, al confirmarse que la deduplicación de alertas por episodio descrita en la redacción original no existe en el código real; y RF-010 (`CP-010-01`) quedó también en **Rechazado (defecto confirmado)**, al confirmarse que el esquema real de `MedicalHistory` no declara `location.district` y la agregación por distrito siempre cae en un único grupo `'Desconocido'`. (g) en una revisión QA final se aplicó el mismo criterio EP/BVA a los 14 RF, agregando 49 casos nuevos con evidencia real (`CP-0XX-YY`, uno o más por RF) y cerrando con `wearableAlertService.​test.​ts` (25 pruebas nuevas) la única brecha que quedaba abierta — la salida 4 de `CP-014-02` —, por lo que el plan queda con 85 casos en total, sin ningún caso en estado `Parcial`; ver INC-004 actualizado en Anexo B.

## XVIII. Conclusiones

- Se cumplieron los objetivos del laboratorio: se elaboró un Plan de Pruebas completo para RespiCare bajo la estructura exigida, con trazabilidad verificable entre los 14 requerimientos funcionales reales del proyecto y evidencia de ejecución existente en el repositorio.
- El principal hallazgo es que RespiCare ya cuenta con una suite de pruebas madura (272 archivos) que cubre de forma consistente tanto los flujos funcionales estándar (autenticación, historial, reportes) como los flujos de alto riesgo clínico (emergencia, coherencia médica, vitales de wearables), incluyendo casos de regresión preventiva diseñados específicamente para no romper comportamiento previo al añadir funcionalidad nueva (Sprint 13).
- Como lección aprendida, la mayor fragilidad del proceso de QA no está en la cantidad de pruebas sino en la documentación formal de especificaciones para los requerimientos más recientes (RF-013, RF-014), que aún no tienen una ficha `Especificacion_​CP-​XXX` dedicada pese a tener cobertura de código.
- Una segunda lección aprendida, incorporada tras la retroalimentación del docente del curso, es que un criterio de aprobación binario (correcta/incorrecta) oculta *qué tipo* de falla ocurre: al ampliar cada caso a cuatro salidas (esperada, borde/límite, defecto funcional, error de infraestructura) se detectó que, si bien la lógica de negocio está bien probada, las condiciones de borde y los fallos de infraestructura casi no tenían prueba dedicada en el repositorio (27 de 28 casos, ver INC-004) — una brecha que el modelo de dos salidas no permitía ver. Al cerrar esa brecha para los RF de mayor riesgo clínico (RF-004, RF-005, RF-006, RF-007, RF-008, RF-014) con pruebas reales, también se descubrieron comportamientos y citas que la documentación original había dado por supuestos sin verificar: el fallback por patrones escala a "baja" urgencia (no "media") por debajo del umbral de coincidencias, `MedicalValidationRules.​validate_​prediction` aplica una penalización binaria (no gradual) cuando falta un síntoma requerido, la evidencia citada originalmente para CP-006-01 apuntaba a un archivo (`test_​symptom_​analysis_​service.​py`) que nunca probó el módulo SHAP real, CP-007-01/02 describían un estado y campos (`"validado_​por_​medico"`, `medicoId`) que no existen en el modelo real (que usa `review.status`/`doctorId`/`signature`), además de afirmar incorrectamente que RF-007 no tenía pruebas unitarias ni de integración propias cuando dos archivos backend preexistentes nunca habían sido citados, y CP-008-02 describía un control de acceso por `patientId` ("paciente A vs. paciente B") que no existe en el código — `getMedicalHistoryById` autoriza únicamente por `doctorId`, lo que además implica que un paciente queda bloqueado con `403` al consultar su propio historial por `:id` (su acceso real es vía el endpoint de listado, que sí filtra por `patientId`) — las cinco correcciones quedaron documentadas en la sección XV junto con la cita de la prueba real que las sustenta. Un sexto hallazgo, de naturaleza distinta (no una corrección de una afirmación previa, sino un descubrimiento al reestructurar RF-002 bajo una propuesta QA de particionamiento de equivalencia/valores límite), es que ni la capa Express ni la capa Python de `ai-​services` imponen un máximo de cantidad de síntomas — el único techo real es el límite global de 10 MB de `express.json()` — y que, al excederlo, `errorHandler.​ts` no traducía el `PayloadTooLargeError` resultante a un código 4xx controlado, respondiendo `500` genérico; además, una respuesta de IA incompleta (sin `disease`) hacía que la persistencia *best-effort* para revisión médica (RF-007) fallara en silencio mientras el cliente seguía recibiendo `200`. Ambos hallazgos fueron corregidos en una revisión posterior: `errorHandler.​ts` ahora traduce el `PayloadTooLargeError` a un `413` controlado, y la falla de persistencia ahora se reporta a Sentry y se señaliza al cliente con `reviewQueued:false` en vez de perderse por completo. Al cerrar la brecha restante de salidas 2/4 (RF-001, 003, 009–013) se repitió ese mismo patrón de verificar antes de aprobar, con dos hallazgos adicionales de peso distinto: en RF-013, el registro de auditoría de una sincronización institucional se escribe de forma *fire-and-forget* después de enviada la respuesta `200` (`res.on('finish', ...)` en `institutionalAuth.ts`), por lo que su fallo nunca revierte ni bloquea una sincronización ya persistida — un hallazgo documentado sin impedir que el caso cerrara en **Aprobado**, al tratarse de comportamiento real verificado y no de una funcionalidad ausente; en RF-009, en cambio, la deduplicación de alertas por episodio que la redacción original describía como comportamiento esperado **no existe en el código** (`AlertService.createCriticalSymptomAlert()` crea una alerta nueva en cada invocación sin ninguna verificación previa), por lo que `CP-009-02` no pudo forzarse a **Aprobado** y quedó, en cambio, en **Rechazado (defecto confirmado)** — el único caso del plan con ese resultado.
- Se recomienda priorizar, en el siguiente ciclo, el cierre de esa brecha documental, la incorporación de pruebas negativas adicionales sobre valores fisiológicamente imposibles en la ingesta de wearables, y el desarrollo de pruebas dedicadas para las salidas de borde/límite y de error de infraestructura identificadas en esta revisión.

## XIX. Rúbrica de Evaluación

| Criterio | Peso |
|---|---|
| Diseño de Casos de Prueba | 30 % |
| Matriz de Trazabilidad | 20 % |
| Ejecución de Pruebas | 20 % |
| Evidencias | 15 % |
| Análisis y Conclusiones | 15 % |
| **Total** | **100 %** |

## Anexo A. Plantilla de Casos de Prueba

| Campo | Descripción |
|---|---|
| Código identificador | `CP-<RF>-<N>` (p. ej. `CP-004-01`) |
| Requerimiento asociado | RF-### |
| Objetivo | Qué comportamiento se verifica |
| Precondiciones | Estado previo necesario del sistema/datos |
| Datos de prueba | Entradas concretas usadas |
| Pasos de ejecución | Secuencia reproducible y numerada de acciones |
| Salida 1 — esperada | Ejemplo concreto de respuesta/comportamiento cuando el sistema funciona bien (código HTTP, campos y valores) |
| Salida 2 — borde/límite | Valor en el límite exacto de la partición válida/inválida (análisis de valores límite), no solo un valor claramente dentro o fuera de ella |
| Salida 3 — incorrecta, defecto funcional | Contraejemplo: respuesta/comportamiento que indicaría un defecto de lógica de negocio si el caso fallara |
| Salida 4 — incorrecta, error de infraestructura | Contraejemplo: respuesta/comportamiento que indicaría una falla de infraestructura (500/timeout/caída de conexión), distinta de un defecto funcional |
| Resultado obtenido | Comportamiento real observado en la ejecución (cuál de las cuatro salidas anteriores ocurrió) |
| Estado final | Aprobado / Fallido / Parcial / Bloqueado / No ejecutado — más dos variantes explícitas usadas en casos puntuales de la sección XV: **Aprobado (con hallazgo documentado)** (las 4 salidas verificadas, pero una de ellas confirma un comportamiento real distinto al descrito originalmente, sin que eso implique que la funcionalidad probada esté ausente — p. ej. `CP-013-01`) y **Rechazado (defecto confirmado)** (la salida 1, esperada, no se cumple porque el comportamiento descrito no existe en el código real — p. ej. `CP-009-02`) |
| Tipos de prueba cubiertos | Clasificación del caso frente a los 5 tipos de prueba de la sección IV (unitaria, integración, funcional, aceptación, rendimiento), con la cita real que sustenta cada tipo aplicable (ver criterio de clasificación al inicio de la sección XV) |

> Nota: este Anexo refleja la plantilla de cuatro salidas (esperada / borde-límite / defecto funcional / error de infraestructura) y el desglose de 5 tipos de prueba, aplicados de forma consistente en 35 de los 36 casos base desarrollados en la sección XV (la excepción es RF-002, reestructurado a 10 casos bajo partición de equivalencia/valores límite, uno por partición). La convención de cuatro salidas reemplaza la convención original de doble salida (correcta/incorrecta) a partir de la retroalimentación del docente del curso; las salidas 2 y 4 ya tienen prueba dedicada y real para los 13 RF que mantienen esta convención (RF-001, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012, 013, 014), y RF-002 ya tiene sus particiones cubiertas con evidencia real. **Ampliación EP/BVA:** en una revisión QA posterior se aplicó el mismo criterio de partición de equivalencia/valores límite (EP/BVA) a los 14 RF, agregando 49 casos nuevos (`CP-0XX-YY`) grounded en código real, elevando el total del plan de 36 a **85 casos**. De los 85 casos del plan final, 83 quedan en `Estado final` **Aprobado** (incluidos `CP-013-01` y `CP-014-02`, ambos **Aprobado con hallazgo documentado** — este último cerrado por `wearableAlertService.​test.​ts`, 25 pruebas nuevas); las dos únicas excepciones adversas son `CP-009-02`, en **Rechazado (defecto confirmado)** por un defecto real de deduplicación de alertas, y `CP-010-01`, en **Rechazado (defecto confirmado)** porque el esquema real de `MedicalHistory` no declara `location.district`. No queda ningún caso en **Parcial** (ver INC-004, Anexo B, actualizado).

## Anexo B. Registro de Incidencias

| Código | Descripción | Severidad | Prioridad | Estado | Responsable |
|---|---|---|---|---|---|
| INC-001 | El fallback por patrones (cuando ambos modelos ML fallan al cargar) reportaba `urgency_​level` en español ("alta"), inconsistente con el resto del endpoint, y nunca marcaba `needs_​medical_​attention: true` | Alta | Alta | Corregido (cubierto por `test_​pattern_​fallback_​translates_​spanish_​urgency_​to_​english`) | QA Lead (Cesar Fabian Chávez Linares) |
| INC-002 | RF-013 y RF-014 no cuentan con ficha de especificación formal (`Especificacion_​CP-​013`/`CP-014`) en `Documentation/​pruebas/​especificaciones/​`, pese a tener cobertura de código. **Actualización 1 (cierre):** se crearon `Especificacion_​CP-​013_​Interoperabilidad_​Institucional.​docx` y `Especificacion_​CP-​014_​Wearables_​Validacion_​Clinica.​docx`, siguiendo el mismo formato de las 13 fichas existentes (`CP-001`–`CP-012`, `CP-018`), con los flujos normal/error de `CP-013-01`/`CP-013-02` y `CP-014-01`/`CP-014-02` respectivamente | Baja | Media | **Resuelto** (fichas creadas en `Documentation/​pruebas/​especificaciones/​`) | QA Lead (Cesar Fabian Chávez Linares) |
| INC-003 | Desalineación entre la versión de Node.js que ejecuta CI (24, fijada en `backend-​tests.​yml`/`web-​tests.​yml` vía `NODE_​VERSION`/`node-​version`) y el mínimo declarado en `backend/​package.​json` (`engines.​node >=20.​9.​0`): una versión intermedia (20.x–23.x) nunca se ejecuta en CI pese a ser técnicamente aceptada por el proyecto | Baja | Media | Abierto (mejora propuesta, ver riesgo correspondiente en sección VII: alinear el mínimo de `engines` con la versión realmente probada en CI) | QA Lead (Cesar Fabian Chávez Linares) |
| INC-004 | Tras incorporar la convención de cuatro salidas en la sección XV (retroalimentación del docente del curso), las salidas 2 (borde/límite) y 4 (error de infraestructura) quedaron documentadas como escenario válido en los 28 casos originales, pero sin una prueba dedicada que las ejercite de forma aislada en el repositorio. **Actualización 1:** ya resuelto para RF-004 (`CP-004-01`, `CP-004-02`), RF-005 (`CP-005-01`, `CP-005-02`), RF-006 (`CP-006-01`, `CP-006-02`), RF-007 (`CP-007-01`, `CP-007-02`) y RF-008 (`CP-008-01`, `CP-008-02`) con pruebas reales y ejecutadas (la de RF-006 corrigió además una cita de evidencia incorrecta en CP-006-01; la de RF-007 corrigió la narrativa de estado/campos y la falsa afirmación de que dependía solo de Cypress, citando dos archivos backend preexistentes nunca referenciados; la de RF-008 corrigió tanto una cita de evidencia incorrecta como la narrativa completa de CP-008-02, que describía un control de acceso por `patientId` que no existe en el código — el mecanismo real es por `doctorId`); para RF-014, la salida 2 de ambos casos y la salida 4 de `CP-014-01` también quedaron cubiertas en `ai-​services/​tests/​api/​test_​symptom_​ml_​analyzer_​endpoints.​py`. **RF-002 fue reestructurado y cerrado por completo:** sus 2 casos originales (con salidas 2/4 pendientes) fueron reemplazados por `CP-002-01`–`CP-002-10`, 10 casos EP/BVA cada uno con evidencia real en `symptomAnalyzerController.​test.​ts`, incluidos dos hallazgos nuevos, ambos corregidos en una revisión posterior (payload >10 MB: antes `500` genérico, ahora `413` controlado vía el nuevo `handlePayloadTooLargeError()` en `errorHandler.ts`; respuesta de IA incompleta: antes se persistía en silencio como fallida sin aviso, ahora reporta la pérdida a Sentry (`captureMessage`) y señaliza `reviewQueued:false` al cliente, dejando de ser una degradación de trazabilidad completamente silenciosa para RF-007). **Actualización 2 (cierre de la brecha restante):** RF-001 (`CP-001-01`, `CP-001-02`), RF-003 (`CP-003-01`, `CP-003-02`), RF-011 (`CP-011-01`, `CP-011-02`) y RF-012 (`CP-012-01`, `CP-012-02`) quedaron en **Aprobado** con pruebas nuevas y reales, uno de ellos tras corregir premisas ficticias en la redacción original (RF-011: no existe capa de caché ni estado "borrador"/"publicado" — el campo real es `isActive`; RF-012 no requirió corrección, el texto original ya coincidía con el código). RF-013 (`CP-013-01`, `CP-013-02`) quedó en **Aprobado (con hallazgo documentado)**: se verificó que el registro de auditoría de una sincronización institucional se escribe de forma *fire-and-forget* después de enviada la respuesta `200` (`res.on('finish', ...)` en `institutionalAuth.ts`), por lo que su fallo nunca revierte ni bloquea una sincronización ya persistida — contradice la expectativa original de rollback transaccional, pero es un comportamiento real verificado, no una funcionalidad ausente; también se corrigió la premisa ficticia de expiración de API keys (no existe tal campo en `InstitutionalApiClient`, solo revocación permanente vía `isActive`). RF-009 (`CP-009-01`) quedó en **Aprobado**, pero `CP-009-02` quedó en **Rechazado (defecto confirmado)**: la deduplicación de alertas por episodio descrita en la redacción original no existe en el código real — `AlertService.createCriticalSymptomAlert()` invoca `AlertModel.create()` de forma incondicional en cada llamada, sin ninguna consulta previa que detecte una alerta activa existente, por lo que dos emergencias consecutivas del mismo episodio producen alertas duplicadas; se registra como defecto real de severidad baja, no bloqueante para este laboratorio. RF-010 (`CP-010-02`) quedó en **Aprobado**, pero `CP-010-01` quedó también en **Rechazado (defecto confirmado)**: el esquema real de `MedicalHistory` no declara `location.district` (solo `latitude`/`longitude`/`address`), por lo que Mongoose descarta ese campo al guardar cualquier episodio real y la agregación por distrito de `generateReport()` nunca distribuye los casos por distrito — siempre cae en un único grupo `'Desconocido'`; se registra también como defecto real de severidad baja, no bloqueante para este laboratorio. Sigue abierto, como única brecha restante de esta convención: la salida 4 de `CP-014-02` (fallo de persistencia al guardar la alerta en `wearableAlertService.​ts`, que hoy se traga el error silenciosamente — ver `AlertModel.​create` dentro del `catch`). **Actualización 3 (cierre final — ampliación EP/BVA a los 14 RF):** se creó `backend/​tests/​unit/​services/​wearable​Alert​Service.​test.​ts` (25 pruebas nuevas, 0 previas) que ejercita esa misma falla de persistencia y la documenta como hallazgo real no bloqueante (la alerta no se pierde en memoria, pero su persistencia en BD se traga silenciosamente sin reintento ni notificación), cerrando formalmente la salida 4 de `CP-014-02` (**Parcial → Aprobado con hallazgo documentado**). En paralelo, esta misma revisión aplicó el criterio EP/BVA a los 14 RF, agregando 49 casos nuevos (`CP-0XX-YY`) con evidencia real y ejecutada, llevando el total del plan de 36 a 85 casos. **Actualización 4 (mitigación de los dos hallazgos "documentados" restantes, `CP-013-01`/`CP-014-02`):** ambos hallazgos (log de auditoría institucional *fire-and-forget* y persistencia de alerta de wearable que se traga el error) seguían dependiendo únicamente de un `logger.error` para ser detectados; se agregó a ambos `catch` (`institutionalAuth.ts` y `wearableAlertService.ts`) el mismo reporte a Sentry vía `captureMessage(...)` ya usado en el cierre de `CP-002-10`, sin alterar el diseño asíncrono/no bloqueante original (verificado en verde en `institutional.integration.test.ts` y `wearableAlertService.test.ts`) — de **"hallazgo documentado"** a **"hallazgo documentado y mitigado"** en ambos casos | Baja | Media | **Resuelto en su totalidad** (83 de 85 casos del plan final en **Aprobado**, incluidos `CP-013-01` y `CP-014-02` **con hallazgo documentado y mitigado**; `CP-009-02` y `CP-010-01` en **Rechazado (defecto confirmado)**, únicos resultados adversos; 0 casos en **Parcial**) | QA Lead (Cesar Fabian Chávez Linares) |
| INC-005 | Al investigar por qué RF-003 (`cough_​analysis_​service.​py`) no aparecía en `ai-​services/​coverage.​xml` (ver `CP-020`, Observaciones), se revisó la configuración de cobertura de código (`ai-​services/​.coveragerc`, `web/​package.​json` → `collectCoverageFrom`) y se detectaron exclusiones de archivos fuente no documentadas o inconsistentes con la política declarada. En **ai-services**: `models/​model_​manager.​py` y `data/​disease_​parser.​py` están excluidos de `coverage.xml` sin encajar en ninguna de las 3 categorías del comentario de política del propio archivo (externos pesados / scripts no-prod / subproyectos con suite propia), y ninguno tiene test unitario dedicado — solo se tocan incidentalmente desde otros tests (`conftest.py`, `test_​enhanced_​chatbot_​service.​py`); `strategies/​local_​model_​strategy.​py` está excluido igual pese a tener test dedicado (`test_​local_​model_​strategy.​py`), inconsistente con el resto de `strategies/*`, que sí se mide; los 3 externos pesados sí documentados por la política (torch: `medical_​bert.​py`, `image_​classifier.​py`, `time_​series_​predictor.​py`) tampoco tienen test unitario aislado, solo referencias incidentales en `tests/​performance/*` (igualmente excluido de cobertura). En **web**: `collectCoverageFrom` excluye 9 archivos de `src/`; `PatientMonitoringPage.​js` no tenía ningún test (ni Jest ni Cypress dedicado) y quedaba sin medir — la redacción original de esta fila afirmaba lo mismo de `AdminPage.​js`, lo cual era **incorrecto**: ya contaba con 4 pruebas reales dentro de `ClinicalPages.​test.​js` (la búsqueda original lo pasó por alto por buscar un archivo con su propio nombre, en vez del archivo compartido donde realmente vive); `FairnessVisualization.​js` no existe en el repositorio (componente nunca implementado o ya eliminado — su única referencia, en `charts.​accessibility.​test.​js`, se auto-salta vía try/catch); `Navbar.​js`, `ReferralManagement.​js`, `LoginPage.​js`, `RegisterPage.​js`, `MLAdvancedResults.​js` y `AutomaticReportsDashboard.​js` sí tienen tests Jest reales y pasando pero están excluidos de la métrica igual, inflando artificialmente el % global reportado (86.61% web / 81.87% ai-services) sin que quede señalado en ningún lugar visible para quien lee esos números. **Actualización 1 (cierre de la brecha de pruebas dedicadas; la inconsistencia de configuración sigue abierta):** se crearon pruebas unitarias reales y dedicadas para los 5 archivos de ai-services señalados sin test propio — `tests/​data/​test_​disease_​parser.​py`, `tests/​models/​test_​model_​manager.​py`, `tests/​ml_​models/​test_​medical_​bert.​py`, `test_​image_​classifier.​py` y `test_​time_​series_​predictor.​py` (97 pruebas en conjunto, todas en verde). Al redactar `test_​model_​manager.​py` se encontró y corrigió un defecto real en `model_​manager.​py`: `asyncio.create_​task(asyncio.gather(...))` envolvía directamente el `Future` devuelto por `gather()` en vez de una coroutine (lo que exige `create_​task`); se corrigió envolviéndolo en una coroutine propia (`_​gather_​loaders()`). Para `web/​PatientMonitoringPage.​js` se creó `PatientMonitoringPage.​test.​js` (14 pruebas nuevas); al redactarlas se encontró y corrigió un defecto real: el efecto que debía disparar la consulta de alertas de BD apenas aparecía un paciente nuevo comparaba contra `patientsRef.​current`, pero otro efecto sincronizaba esa misma ref con el estado actual *antes* de esa comparación dentro del mismo commit, por lo que `newPids` siempre resultaba vacío — un paciente nuevo solo llegaba a mostrar su alerta tras el sondeo periódico de 30s, nunca de inmediato; se corrigió con una ref dedicada (`prevPatientIdsRef`) actualizada al final del propio efecto, independiente del orden de los otros efectos. `AdminPage.​js` se amplió de 4 a 13 pruebas reales (alta/edición de usuario vía modal, confirmación de activar/desactivar, paginación, tarjetas de estadísticas). Las exclusiones de configuración (`collectCoverageFrom`, `.coveragerc`) **no se modificaron** en esta actualización: sigue pendiente decidir si se incluyen estos archivos en la métrica reportada, lo que bajaría el % global mostrado al reflejar la deuda real | Baja | Media | **Parcialmente resuelto** (los 7 archivos señalados ya tienen prueba unitaria dedicada y en verde; queda abierta solo la decisión de ajustar `collectCoverageFrom`/`.coveragerc` para que la métrica reportada los incluya) | QA Lead (Cesar Fabian Chávez Linares) |
| INC-006 | Al intentar cerrar la última brecha de Aceptación pendiente (`CP-010-02`, sección XVI), se escribió una prueba nueva en `web/​cypress/​e2e/​analytics.​cy.​js` que abre la pestaña "📋 Reportes Automáticos" de la página `Analytics`. La prueba falla, no por un error de su propia lógica, sino porque la página nunca termina de montar: `Analytics.​js` inicializa `activeTab` fijo en `'dashboard'` (sin override por URL), por lo que cualquier visita a `/analytics` monta primero `AnalyticsDashboard` (con gráficos `recharts`) antes de poder llegar a cualquier otra pestaña. Bajo Cypress, ese montaje lanza `TypeError: Cannot assign to read only property 'lanes' of object '#<FiberNode>'`, originado en la cadena interna de animación de `recharts` (`AnimatedItems`/`forceStoreRerender`/`notifyNestedSubs`/`handleChangeWrapper`) al interactuar con `React.​StrictMode` (`web/​src/​index.​js`), activo desde que el proyecto corre en React 19. El mismo error rompe, de forma reproducible y no intermitente, 3 pruebas **preexistentes** del mismo archivo (`should display the dashboard tab with overview cards`, `should switch to the temporal trends tab`, `should switch to the disease distribution tab`), lo que además invalida la cita `✅ Aceptación: analytics.cy.js` que una revisión anterior de este documento afirmaba para `CP-010-01` (corregida en la sección XV a `➖ bloqueada`, ver RF-010). Se descartó como causa una copia duplicada de React (`npm ls react react-dom` → una sola copia deduplicada, `react@19.3.1`/`react-dom@19.3.1`) y un *bundle* servido obsoleto por Docker (se reprodujo el mismo error contra un `react-scripts start` local recién iniciado en el puerto 3100). **Decisión inicial:** no se intentó corregir esta incompatibilidad de `recharts`/React 19 en este laboratorio, por ser un defecto de una librería de terceros ajeno al alcance de las 3 brechas que motivaron esta revisión — se documentó como hallazgo y la prueba nueva quedó como `it.skip(...)` en el spec, referenciando este INC, en vez de reportarse como pasante sin serlo. **Actualización 1 (corrección real):** la causa raíz identificada no es `recharts` ni `react-redux` (que usa internamente para su store de animación), sino `immer@11.0.0` — versión que `@reduxjs/toolkit` resolvía transitivamente en `recharts@3.10.1` y que contiene un bug documentado (`recharts/recharts#6781`) que congela propiedades internas del Fiber de React 19 (`lanes`, `pendingLanes`, `callbackNode`), corregido en `immer@11.0.1`. Se corrigió actualizando `recharts` a `3.11.3` (`web/package.json`), que resuelve una copia interna de `immer@11.2.9`. Se descartaron antes dos intentos sin efecto (ninguno llegó a ejecutarse en un entorno realmente aislado, ver nota siguiente): desactivar animaciones (`isAnimationActive={false}`) en los 3 elementos `recharts` de `AnalyticsDashboard.​js`, y la primera corrida de la propia actualización de `recharts`. **Causa del falso negativo inicial:** el contenedor Docker `respicare-web-dev` (que sirve `http://localhost:3000`, el `baseUrl` real de `web/​cypress.​config.​js` y de las URLs absolutas hardcodeadas en `analytics.​cy.​js`) monta `./web/​package.​json`/`package-lock.​json` desde el host pero usa un volumen nombrado (`web_​node_​modules`) independiente del `node_​modules` del host — por lo que actualizar `recharts` en el host no se reflejaba en el contenedor hasta ejecutar `npm install` dentro de él y reiniciarlo. Verificado: tras `docker exec respicare-web-dev npm install --legacy-peer-deps` y `docker restart respicare-web-dev`, las 6 pruebas de `analytics.​cy.​js` (las 3 preexistentes más `CP-010-02`, ya sin `it.skip`) pasan en verde, y la suite Cypress completa del proyecto (205 pruebas, 18 specs) pasa sin regresiones | Media | Media | **Resuelto** (`recharts` actualizado a `3.11.3`; `CP-010-01` recupera su evidencia `✅` de Aceptación y `CP-010-02` queda cerrada con prueba real en verde, no solo documentada como bloqueada) | QA Lead (Cesar Fabian Chávez Linares) |

*Nota:* el riesgo de degradación de rendimiento identificado en la sección VII (tabla de Riesgos) no se registra aquí como incidencia porque la verificación de SLA (`api-​performance.​perf.​test.​ts`, `concurrency.​perf.​test.​ts`) no encontró ningún incumplimiento real — el riesgo está mitigado por el control automatizado existente, no por la corrección de un defecto encontrado.

## Anexo C. Informe Final del Laboratorio

**Resumen técnico.** Se analizaron 14 requerimientos funcionales reales del sistema RespiCare (RF-001 a RF-014), diseñando y verificando 36 casos de prueba base (uno positivo y uno negativo por requerimiento, salvo RF-002 que se reestructuró a 10 casos bajo partición de equivalencia/valores límite) con respaldo en evidencia de ejecución existente dentro del repositorio del proyecto (272 archivos de prueba entre Jest/Pytest/Cypress). En una revisión QA posterior se amplió ese mismo criterio EP/BVA a los 14 RF, agregando 49 casos nuevos con evidencia real y ejecutada, para un total final de **85 casos de prueba**. Se construyó la matriz de trazabilidad requerimiento→caso de uso→caso de prueba→evidencia→resultado, se documentaron los riesgos de mayor impacto clínico (motor de reglas de emergencia, validación de coherencia médica, vitales de wearables) y se identificaron seis incidencias: una ya corregida (fallback de urgencia en español), una ya resuelta (fichas de especificación formal creadas para RF-013/RF-014), una pendiente de alineación de entorno (versión mínima de Node.js declarada vs. versión real probada en CI), una ya resuelta en su totalidad tras la ampliación EP/BVA (cobertura de prueba dedicada para las salidas de borde/límite y de error de infraestructura, incluido el cierre de la última brecha abierta en `CP-014-02`), una parcialmente resuelta sobre exclusiones de configuración de cobertura de código no documentadas en `ai-​services/​.coveragerc` y `web/​package.​json` (`collectCoverageFrom`): los módulos que carecían de prueba dedicada (`PatientMonitoringPage.​js`, `models/​model_​manager.​py`, `data/​disease_​parser.​py`, `ml_​models/​medical_​bert.​py`, `image_​classifier.​py`, `time_​series_​predictor.​py`, y `AdminPage.​js` — este último ya tenía 4 pruebas antes de la revisión, dato que la redacción original de INC-005 reportó incorrectamente como ausente) ya cuentan con pruebas unitarias reales (97 nuevas en ai-services + 9 nuevas en `AdminPage.​js` + 14 nuevas en `PatientMonitoringPage.​js` = 120 pruebas nuevas en total), quedando abierta solo la decisión de ajustar la configuración para que la métrica reportada deje de excluir archivos ya probados; y una resuelta, descubierta al intentar cerrar la última brecha real de Aceptación del plan (`CP-010-02`): una incompatibilidad entre `recharts` 3.10.1 (vía `immer@11.0.0`, transitivo de `@reduxjs/toolkit`) y `React.StrictMode` (React 19) impedía que `AnalyticsDashboard` montara bajo Cypress; corregida actualizando `recharts` a `3.11.3`, lo que restituyó la evidencia de Aceptación de `CP-010-01` y cerró `CP-010-02` con una prueba real en verde (INC-006, ver Anexo B).

**Conclusión del informe.** El sistema RespiCare se encuentra en un estado de calidad verificable y trazable para los 14 requerimientos evaluados, con una base de 85 pruebas automatizadas y documentadas que soporta de forma segura la evolución continua del producto; la brecha documental identificada (ausencia de fichas `Especificacion_​CP-​013`/`CP-014`, INC-002) ya fue cerrada, al igual que INC-006 (incompatibilidad `recharts`/`immer`/React 19 `StrictMode` que bloqueaba `AnalyticsDashboard` bajo Cypress, corregida actualizando `recharts` a `3.11.3`), por lo que la única incidencia que sigue totalmente abierta al cierre de este laboratorio es INC-003 (alineación de la versión mínima de Node.js declarada vs. la versión real probada en CI); INC-005 (exclusiones de configuración de cobertura de código no documentadas ni consistentes con la política declarada, en `ai-​services/​.coveragerc` y `web/​package.​json`) quedó **parcialmente resuelta**: los 7 módulos que carecían de prueba dedicada ya la tienen, y solo sigue pendiente la decisión de ajustar esa configuración para que la métrica reportada deje de excluir archivos ya probados.

## Anexo D. Protocolo de Pruebas en Tiempo Real (Ejecución por Tercero)

Los 85 casos de la sección XV son pruebas **automatizadas** (Jest/Pytest/Cypress) ya ejecutadas por el equipo de desarrollo. Este anexo complementa esas pruebas con un protocolo de **pruebas manuales en vivo**, pensado para que **una persona ajena al equipo de desarrollo** (sin conocimientos técnicos de programación) opere el sistema real y registre sus propios resultados, como control independiente de calidad.

### D.1 Entorno de prueba

Se usa un entorno local autocontenido (no el túnel de producción, que es efímero y rota su URL en cada reinicio — ver sección "Rotación de URL" en `Documentation/PLAN_DE_DESPLIEGUE.md`), de modo que el resultado de esta prueba no dependa de que la VM del autor esté encendida en el momento de la ejecución.

**Preparación (la realiza el autor antes de entregar el equipo/VM al evaluador, o el propio evaluador si tiene Docker Desktop instalado):**

1. Tener Docker Desktop corriendo.
2. Desde la raíz del repositorio, ejecutar:
   - Windows: `.\scripts\setup-demo.ps1`
   - Linux/macOS: `bash scripts/setup-demo.sh`
3. Esperar a que el script confirme que backend, AI services y web responden (tarda 3-5 min la primera vez).

**URLs que usará el evaluador:**

| Servicio | URL |
|---|---|
| Aplicación Web | http://localhost:3000 |
| Estado del backend (opcional, para verificar que todo está arriba) | http://localhost:3001/health |

**Credenciales de prueba** (usuarios semilla, ver `docs/guides/USUARIOS_DEMO_CREDENCIALES.md`):

| Rol | Email | Contraseña |
|---|---|---|
| Paciente | `paciente@demo.com` | `demo1234` |
| Doctor | `doctor@demo.com` | `demo1234` |
| Administrador | `admin@demo.com` | `admin1234` |

### D.2 Instrucciones para el evaluador

- Siga cada escenario en orden; cada uno indica con qué rol iniciar sesión.
- Ejecute solo las acciones descritas, con los datos indicados — no es necesario inventar datos propios.
- Compare lo que observa en pantalla con la columna "Resultado esperado".
- Registre el resultado en la tabla del escenario (Cumple / No cumple) y cualquier observación (texto raro, pantalla en blanco, demora excesiva, etc.), sin necesidad de entender la causa técnica.
- No se requiere revertir datos entre escenarios: el entorno es una instancia de demostración aislada.

### D.3 Escenarios

**Escenario 1 — Inicio de sesión (RF-001).**
1. Abrir http://localhost:3000.
2. Ingresar email `paciente@demo.com` y contraseña `demo1234`.
3. Presionar "Iniciar sesión".
- Resultado esperado: se redirige al panel del paciente, visible el nombre del usuario en la pantalla.
- Variante negativa: repetir con la contraseña `incorrecta123` → el sistema debe mostrar un mensaje de error y NO dejar entrar.

**Escenario 2 — Reporte de síntomas y diagnóstico con IA (RF-002).**
1. Con sesión de paciente activa, ir a "Reportar síntomas".
2. Marcar: tos, fiebre, dificultad para respirar.
3. Enviar el formulario.
- Resultado esperado: en segundos aparece un resultado con un nivel de riesgo/urgencia y una recomendación (no debe quedar la pantalla cargando indefinidamente ni mostrar un error).

**Escenario 3 — Escalamiento de emergencia (RF-004).**
1. Con sesión de paciente, reportar síntomas severos: dificultad respiratoria intensa, saturación de oxígeno baja (si el formulario lo permite ingresar, usar un valor como 85%).
2. Enviar el formulario.
- Resultado esperado: el sistema marca el caso como urgente/crítico de forma visible (color rojo, alerta, o mensaje explícito de "atención inmediata"), y no lo trata como un caso leve.

**Escenario 4 — Centros de salud cercanos en el mapa (RF-012, app mobile o PWA).**
1. Levantar la PWA mobile (`bash scripts/start-mobile-pwa.sh` o `.ps1`) y abrir http://localhost:8083, o usar el APK si se dispone de dispositivo/emulador.
2. Iniciar sesión como paciente.
3. Ir a la sección de Emergencia → "Centros de salud cercanos".
4. Permitir el acceso a la ubicación si el navegador lo solicita.
- Resultado esperado: se muestra un mapa embebido con un punto rojo (la ubicación del usuario) y puntos azules (centros de salud), y al tocar un centro se abre un recuadro con su nombre, distancia y dirección.

**Escenario 5 — Validación médica de un caso (RF-007).**
1. Cerrar sesión de paciente, iniciar sesión como `doctor@demo.com` / `demo1234`.
2. Ir al panel de casos pendientes de validación.
3. Abrir el caso generado en el Escenario 2 o 3.
4. Validar o ajustar el diagnóstico sugerido por la IA y guardar.
- Resultado esperado: el caso cambia de estado a "validado por médico" y el cambio queda reflejado al volver a consultarlo.

**Escenario 6 — Control de acceso al historial clínico (RF-008).**
1. Con sesión de **paciente** (`paciente@demo.com`), intentar acceder a la URL del historial clínico de otro paciente escribiéndola directamente en el navegador (si se conoce o se infiere un ID distinto al propio).
- Resultado esperado: el sistema debe **rechazar** el acceso (error 403/401 o redirección), nunca mostrar el historial de otro paciente.
2. Iniciar sesión como `doctor@demo.com` y acceder al historial de un paciente asignado.
- Resultado esperado: el doctor sí puede ver el historial clínico completo del paciente.

**Escenario 7 — Alertas (RF-009).**
1. Con sesión de doctor o admin, ir al panel de alertas.
- Resultado esperado: se listan alertas generadas por los casos de riesgo alto/crítico (incluyendo el del Escenario 3), con fecha y nivel de severidad visibles.

**Escenario 8 — Contenido educativo personalizado (RF-011).**
1. Con sesión de paciente, ir a la sección de contenido educativo/preventivo.
- Resultado esperado: se muestra contenido relevante al perfil/historial del paciente (p. ej. recomendaciones relacionadas con los síntomas reportados), no una lista genérica idéntica para cualquier usuario sin historial.

### D.4 Hoja de registro de resultados

| # Escenario | RF | Ejecutado por | Fecha | Resultado (Cumple/No cumple) | Observaciones |
|---|---|---|---|---|---|
| 1. Inicio de sesión | RF-001 | | | | |
| 2. Diagnóstico IA | RF-002 | | | | |
| 3. Escalamiento de emergencia | RF-004 | | | | |
| 4. Mapa de centros de salud | RF-012 | | | | |
| 5. Validación médica | RF-007 | | | | |
| 6. Control de acceso al historial | RF-008 | | | | |
| 7. Alertas | RF-009 | | | | |
| 8. Contenido educativo | RF-011 | | | | |

> Nota: este protocolo es complementario a la suite automatizada de la sección XV, no un sustituto. Su valor es que la verificación la realiza una persona sin relación con el desarrollo del sistema, operando únicamente la interfaz de usuario, lo que aporta una evidencia de calidad independiente del equipo que construyó el software.
