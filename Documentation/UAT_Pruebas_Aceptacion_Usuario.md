# Pruebas de Aceptación de Usuario (UAT) — RespiCare

## 1. Ficha técnica

| Campo | Detalle |
|---|---|
| **Proyecto** | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| **Tipo de documento** | UAT (User Acceptance Testing) |
| **Definición aplicada** | La ejecutan usuarios finales o sus representantes, operando flujos de trabajo reales sobre el sistema real — **no** demos guionizadas ni scripts automatizados |
| **Elaborado por** | Chávez Linares, Cesar Fabian |
| **Fecha de elaboración** | 2026-12-09 |
| **Estado del documento** | Protocolo definido y listo para ejecución; evidencia complementaria de satisfacción ya recopilada (sección 4); ejecución formal de los escenarios de la sección 3 por representantes médicos/pacientes reales **pendiente de registro** a la fecha de este documento |

## 2. Por qué este documento no es lo mismo que "Actividad 7" del Plan de Pruebas

`Documentation/laboratorios/Lab02_Plan_de_Pruebas_RespiCare.md` (sección XIII) llama "Pruebas de Aceptación" a 11 suites de Cypress (`web/cypress/e2e/`). Esas suites son automatizadas y guionizadas: verifican que la interfaz responde correctamente, pero las ejecuta el equipo de desarrollo contra código, no un usuario final contra un flujo de trabajo real. Son evidencia de **calidad técnica (QA)**, no de **aceptación de usuario**.

El mismo documento incluye un Anexo D ("Protocolo de Pruebas en Tiempo Real — Ejecución por Tercero") pensado para que una persona ajena al equipo opere la interfaz manualmente. Este UAT reutiliza esos 8 escenarios como base (sección 3.1) y los **extiende** con 3 escenarios que el Anexo D no cubre (chatbot clínico, dashboard ejecutivo, wearables) y con el marco de roles y acta de cierre que un UAT formal requiere y que el Anexo D no define.

## 3. Protocolo de ejecución

### 3.1 Roles / representantes

| Rol | Quién lo representa | Corresponde a |
|---|---|---|
| Paciente real | Persona con o sin antecedente de enfermedad respiratoria, sin relación con el desarrollo del sistema | Rol **PAC** de `Documentation/ENCUESTA_VALIDACION.md` |
| Médico/representante clínico | Profesional de salud (idealmente neumólogo o médico general) o, en su defecto, un representante informado del área de salud | Rol **SAL** de `Documentation/ENCUESTA_VALIDACION.md` |
| Administrador/representante institucional | Persona que revisa reportes e indicadores ejecutivos, sin necesariamente operar el resto del sistema | — |

### 3.2 Entorno y credenciales

Igual que el Anexo D de `Lab02_Plan_de_Pruebas_RespiCare.md`: entorno local autocontenido (`scripts/setup-demo.sh` / `.ps1`), no el túnel de producción (rota de URL en cada reinicio). Usuarios semilla en `docs/guides/USUARIOS_DEMO_CREDENCIALES.md`.

### 3.3 Escenarios (flujos de trabajo reales, sin guion técnico)

Los escenarios 1–8 son los definidos en el Anexo D de `Lab02_Plan_de_Pruebas_RespiCare.md` (sección D.3) y se ejecutan igual, con un representante real en lugar de "una persona ajena al equipo": inicio de sesión (RF-001), reporte de síntomas y diagnóstico con IA (RF-002), escalamiento de emergencia (RF-004), centros de salud en el mapa (RF-012), validación médica de un caso (RF-007), control de acceso al historial clínico (RF-008), alertas (RF-009), contenido educativo personalizado (RF-011).

**Escenario 9 — Chatbot clínico (RF-002, chatbot multimodal).**
1. Con sesión de paciente, abrir el chatbot clínico y describir en lenguaje natural un síntoma (p. ej. "tengo tos seca desde hace 3 días y me cuesta respirar al subir escaleras").
- Resultado esperado: el chatbot responde en el mismo idioma, con una orientación relacionada al síntoma descrito, sin quedar en un estado de carga indefinido ni repetir una respuesta genérica no relacionada.

**Escenario 10 — Dashboard ejecutivo / reportes epidemiológicos (RF-010).**
1. Con sesión de administrador, abrir el dashboard ejecutivo y el reporte de distribución de casos por distrito.
- Resultado esperado: el reporte muestra indicadores (casos, tendencias) de forma legible para un perfil no técnico.
- **Nota de riesgo conocido:** `Lab02_Plan_de_Pruebas_RespiCare.md` (`CP-010-01`) documenta un defecto confirmado: el esquema real no registra `location.district`, por lo que la distribución por distrito siempre cae en un único grupo "Desconocido". Se espera que el evaluador confirme o refute esta observación en vivo.

**Escenario 11 — Monitoreo de wearables (RF-014).**
1. Con sesión de paciente, revisar la sección de signos vitales sincronizados desde un dispositivo wearable (o datos de demostración si no hay dispositivo físico disponible).
- Resultado esperado: se muestran valores de signos vitales con una marca de tiempo reciente y, si corresponde, una señal de validación clínica asociada al diagnóstico de IA.

### 3.4 Hoja de registro de resultados

| # Escenario | RF | Rol ejecutor | Nombre del evaluador | Fecha | Resultado (Aceptado / Aceptado con observaciones / Rechazado) | Observaciones |
|---|---|---|---|---|---|---|
| 1. Inicio de sesión | RF-001 | Paciente | | | | |
| 2. Diagnóstico IA | RF-002 | Paciente | | | | |
| 3. Escalamiento de emergencia | RF-004 | Paciente | | | | |
| 4. Mapa de centros de salud | RF-012 | Paciente | | | | |
| 5. Validación médica | RF-007 | Médico/representante clínico | | | | |
| 6. Control de acceso al historial | RF-008 | Paciente + Médico | | | | |
| 7. Alertas | RF-009 | Médico/Administrador | | | | |
| 8. Contenido educativo | RF-011 | Paciente | | | | |
| 9. Chatbot clínico | RF-002 | Paciente | | | | |
| 10. Dashboard ejecutivo | RF-010 | Administrador | | | | |
| 11. Wearables | RF-014 | Paciente | | | | |

### 3.5 Verificación técnica preliminar (smoke test técnico — NO es UAT, no sustituye la sección 3.4)

Esta subsección registra una verificación técnica de los 11 flujos, ejecutada por el equipo de desarrollo directamente contra la API del sistema desplegado (no por un usuario final ni representante real, y sin guion de Cypress). Confirma que el flujo backend/IA responde correctamente; **no reemplaza la ejecución por representantes reales de la sección 3.4**, que sigue pendiente.

| # Escenario | RF | Resultado técnico | Fecha | Observaciones técnicas |
|---|---|---|---|---|
| 1. Inicio de sesión | RF-001 | OK | 2026-12-15 | Login verificado para los 3 roles (paciente, médico, admin) |
| 2. Diagnóstico IA | RF-002 | OK | 2026-12-15 | `POST /api/v1/symptom-analyzer/analyze` responde con clasificación real del servicio de IA |
| 3. Escalamiento de emergencia | RF-004 | OK | 2026-12-15 | Endpoint de emergencias responde correctamente |
| 4. Mapa de centros de salud | RF-012 | OK | 2026-12-15 | Solo el endpoint `/nearby` (con lat/long) está implementado; no existe un índice plano |
| 5. Validación médica | RF-007 | OK | 2026-12-15 | Revisión de análisis IA (`/api/v1/ai-analysis/pending`) verificada |
| 6. Control de acceso al historial | RF-008 | OK | 2026-12-15 | RBAC correcto: paciente sin permiso recibe 403 como se espera |
| 7. Alertas | RF-009 | OK | 2026-12-15 | — |
| 8. Contenido educativo | RF-011 | OK | 2026-12-15 | — |
| 9. Chatbot clínico | RF-002 | OK | 2026-12-15 | `chat-conversations` responde en el mismo idioma con orientación relacionada al síntoma |
| 10. Dashboard ejecutivo | RF-010 | OK con observación | 2026-12-15 | Se confirma el defecto conocido `CP-010-01`: `location.district` no existe en el esquema real, la distribución cae en "Desconocido" |
| 11. Wearables | RF-014 | OK | 2026-12-15 | Vitales sincronizados visibles con marca de tiempo |

**Hallazgo adicional (fuera de los 11 escenarios, pero descubierto en esta verificación):** el endpoint de exportación RGPD/DSR (`GET /api/v1/dsr/export/:userId`) devolvía error 500 para todo usuario, incluyendo administradores con permiso válido, por falta de la variable de entorno `ANONYMIZATION_SALT` en el stack Docker desplegado. Corregido y verificado (commit `0941d619`).

## 4. Evidencia complementaria ya recopilada (satisfacción, no sustituye la ejecución de escenarios)

`Documentation/ENCUESTA_VALIDACION.md` ya recogió una encuesta real a **50 personas** (2026-06-15 a 2026-07-10, Google Forms autoadministrado), incluyendo personal de salud (rol SAL). Resultado: media de aceptación de **4,63/5** (sección 5.1), con el personal de salud validando el sistema "con puntaje máximo en aceptación, confianza en la IA y valoración general" (conclusión 8 de ese documento).

Esta encuesta es evidencia real de **satisfacción/percepción** con representantes de usuario real, pero no es un UAT funcional: no registra qué escenario ejecutó cada persona, con qué datos, ni si el flujo se completó sin errores. Se cita aquí como evidencia complementaria, no como sustituto de la sección 3.4.

## 5. Veredicto

**Parcial.** Existe evidencia real de satisfacción de usuario (sección 4) y un protocolo de ejecución listo (sección 3), pero **no hay, a la fecha de este documento, un registro de ejecución de los 11 escenarios de la sección 3.4 por representantes reales**. El estado honesto es "protocolo definido, pendiente de ejecución", no "aprobado" — se señala explícitamente en vez de asumirse cumplido, siguiendo el mismo criterio de `Lab02_Plan_de_Pruebas_RespiCare.md`.

## 6. Acta de aceptación de usuario

A completar al ejecutar la sección 3.4:

| Campo | Valor |
|---|---|
| Representante de usuarios finales (nombre y firma) | _____________________ |
| Rol representado | _____________________ |
| Fecha de ejecución | _____________________ |
| Resultado global | ☐ Aceptado &nbsp;&nbsp; ☐ Aceptado con observaciones &nbsp;&nbsp; ☐ Rechazado |
| Revisor / Scrum Master | Mag. Alberto Johnatan Flor Rodríguez |
| Firma del revisor | _____________________ |
