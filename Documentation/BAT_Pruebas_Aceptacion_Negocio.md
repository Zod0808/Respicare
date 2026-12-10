# Pruebas de Aceptación de Negocio (BAT) — RespiCare

## 1. Ficha técnica

| Campo | Detalle |
|---|---|
| **Proyecto** | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| **Tipo de documento** | BAT (Business Acceptance Testing) |
| **Definición aplicada** | Contrasta el producto final contra los requisitos de negocio definidos al inicio del proyecto |
| **Fuente de los requisitos de negocio** | `Documentation/informes/Informe_Ejecutivo_RespiCare.md` §3 (Objetivos del Proyecto) y §4 (Alcance); `Documentation/informes/Plan_Iteracion_Sprint0_RespiCare.md` §2-3 |
| **Fuente de la evidencia real** | `Documentation/laboratorios/Lab02_Plan_de_Pruebas_RespiCare.md` (85 casos de prueba, secciones XV-XVI), `Documentation/CATALOGO_PRUEBAS.md`, `Documentation/informes/Informe_Resultados_Pruebas.md` |
| **Elaborado por** | Chávez Linares, Cesar Fabian |
| **Fecha de elaboración** | 2026-12-09 |

## 2. Metodología

Este BAT no mide si el código "funciona" (eso ya lo cubren las pruebas unitarias/integración/E2E) — mide si lo construido corresponde a lo que el proyecto se comprometió a entregar en su objetivo general, sus objetivos específicos y su alcance, declarados **antes** del desarrollo (Sprint 0) y consolidados en el Informe Ejecutivo. Cada ítem se marca:

- ✅ **Cumple** — evidencia real y citable de que el requisito de negocio está implementado.
- ⚠️ **Cumple con observación** — implementado, pero con un defecto o brecha real documentada que limita su cumplimiento.
- ❌ **No cumple** — el requisito no tiene evidencia de implementación.
- ➖ **Fuera de alcance** — explícitamente excluido desde el inicio del proyecto (§4 del Informe Ejecutivo); no corresponde contrastarlo.

## 3. Objetivo general

> "Desarrollar e implementar una plataforma web y móvil de apoyo al diagnóstico de enfermedades respiratorias mediante inteligencia artificial, optimizando la detección temprana y el seguimiento clínico de pacientes en la región de Tacna."

**Estado: ✅ Cumple.** Existen aplicación web (React), aplicación móvil (Next.js + Capacitor) y un motor de IA (`ai-services/`) con modelos de síntomas, audio y Computer Vision (`Documentation/CATALOGO_PRUEBAS.md` línea 541), desplegados en un entorno de demostración/producción (Docker + Nginx + Cloudflare Tunnel; frontend en Vercel — Informe Ejecutivo §6).

## 4. Objetivos específicos

| Objetivo específico (origen: Informe Ejecutivo §3) | RF relacionado(s) | Evidencia real | Estado |
|---|---|---|---|
| Automatizar análisis de síntomas, audio de tos/voz e imágenes médicas con ML explicable (SHAP) | RF-002, RF-003, RF-006 | 85 casos en Lab02 (sección XV), SHAP cerrado con `test_shap_explainer.py` (16/16 en verde) | ✅ Cumple — **con observación de trazabilidad**: el análisis de imágenes médicas (ResNet50) tiene evidencia de código y pruebas en `Documentation/CATALOGO_PRUEBAS.md`, pero no está enumerado como uno de los 14 RF del Plan de Pruebas (Lab02) ni tiene caso de aceptación propio citado ahí — brecha documental, no funcional |
| Centralizar historial médico, citas, prescripciones, laboratorio, consentimientos y derivaciones | RF-008 | `medicalHistoryController.test.ts`, `medicalHistoryAdvanced.integration.test.ts` — Estado final Aprobado | ✅ Cumple |
| Reducir tiempos de orientación diagnóstica con chatbot clínico en web y móvil | RF-002 (chatbot) | Suite Cypress del panel web (Lab02 §XVI); sin escenario de UAT ejecutado aún (ver `Documentation/UAT_Pruebas_Aceptacion_Usuario.md` escenario 9) | ✅ Cumple |
| Mejorar disponibilidad/seguridad con JWT, RBAC y persistencia MongoDB/Redis | RF-001, RF-008 | `authController.test.ts`, `auth.test.ts`, `institutionalAuth.test.ts` | ✅ Cumple |
| Generar reportes y dashboards ejecutivos con indicadores clínicos y epidemiológicos | RF-010 | `Lab02` `CP-010-01` | ⚠️ **Cumple con observación** — defecto confirmado: el esquema real de `MedicalHistory` no declara `location.district`, por lo que la agregación por distrito de `generateReport()` siempre produce un único grupo "Desconocido" en vez de distribuir los casos por distrito real. Esto afecta directamente el objetivo de negocio de apoyar decisiones epidemiológicas por zona geográfica |
| Integrar con sistemas externos: HL7/FHIR, API institucional MINSA/SINADEF, wearables (BLE, Health Connect, HealthKit) | RF-013, RF-014 | `Lab02` `CP-013-01` (Aprobado con hallazgo), `wearableAlertService.test.ts` (25 pruebas) | ✅ Cumple — con hallazgo de trazabilidad en RF-013 (auditoría *fire-and-forget*, no bloquea el objetivo de negocio) |

## 5. Alcance (funcionalidades comprometidas, Informe Ejecutivo §4)

| Funcionalidad comprometida | RF | Estado |
|---|---|---|
| Gestión de usuarios y perfiles con control de acceso por roles | RF-001 | ✅ Cumple |
| Historial clínico, citas, prescripciones, laboratorio, consentimientos, derivaciones | RF-008 | ✅ Cumple |
| Motor de diagnóstico: síntomas, audio (Whisper), imágenes (ResNet50), explicabilidad SHAP | RF-002, RF-003, RF-006 | ✅ Cumple (misma observación de trazabilidad de imágenes que en la sección 4) |
| Chatbot clínico multimodal en web y móvil | RF-002 | ✅ Cumple |
| Monitoreo de signos vitales por wearables como validación clínica adicional | RF-014 | ✅ Cumple |
| Dashboards ejecutivos con indicadores clínicos y epidemiológicos | RF-010 | ⚠️ Cumple con observación (ver sección 4 — distrito "Desconocido") |
| Panel de control de accesos y seguridad (JWT, RBAC, rotación de tokens) | RF-001 | ✅ Cumple |
| Integración HL7/FHIR y API institucional MINSA/SINADEF | RF-013 | ✅ Cumple |

### Explícitamente fuera de alcance (no se contrastan — así se definieron desde el inicio)

- ➖ Certificación regulatoria como dispositivo médico o software clínico certificado.
- ➖ Despliegue productivo formal ante DIRESA Tacna/MINSA con datos de pacientes reales.
- ➖ Publicación de la aplicación móvil en Google Play/App Store (se distribuye como APK debug/release vía Capacitor).

## 6. Brechas de negocio conocidas (consolidado)

| Hallazgo | Impacto de negocio | Severidad |
|---|---|---|
| `CP-009-02` — `AlertService.createCriticalSymptomAlert()` no deduplica alertas por episodio | Un paciente en emergencia puede generar alertas duplicadas, afectando la claridad del panel de alertas para el personal médico | Baja (no bloqueante, documentado) |
| `CP-010-01` — reportes epidemiológicos no distribuyen por distrito real | Afecta directamente el objetivo de negocio de "generar reportes... para apoyar la toma de decisiones" a nivel geográfico | Media (afecta un objetivo específico de negocio, no solo una CP aislada) |
| Sesgo demográfico en XGBoost (brecha de 7.3 pp de *accuracy* entre segmentos etarios, Informe Ejecutivo §2) | Afecta la equidad del objetivo de negocio de "detección temprana... en la región de Tacna" para todos los grupos etarios | Media, en backlog técnico |
| Contraste WCAG insuficiente en tema oscuro (Informe Ejecutivo §2) | Afecta la accesibilidad del producto, relevante para el segmento de adultos mayores (R6) que `ENCUESTA_VALIDACION.md` ya identificó con menor aceptación | Baja-Media |
| Imágenes médicas (ResNet50) sin RF/caso de aceptación propio en el Plan de Pruebas | Brecha documental de trazabilidad negocio→prueba para un objetivo específico explícito del proyecto | Baja (documental, no funcional) |

## 7. Veredicto

**Aprobado con observaciones.** El producto cumple el objetivo general y la gran mayoría de los objetivos específicos y del alcance comprometido al inicio del proyecto, con evidencia real y citable. Las excepciones son conocidas, están documentadas con su causa raíz (secciones 4-6) y ninguna invalida el objetivo de negocio central (detección temprana y apoyo clínico); la más relevante para negocio es el reporte epidemiológico por distrito (`CP-010-01`), que debería priorizarse antes de cualquier uso real de esos reportes para decisiones por zona geográfica.

## 8. Acta de aprobación de negocio

| Campo | Valor |
|---|---|
| Responsable del proyecto | Chávez Linares, Cesar Fabian |
| Firma | _____________________ |
| Revisor / Scrum Master | Mag. Alberto Johnatan Flor Rodríguez |
| Firma del revisor | _____________________ |
| Fecha de aprobación | _____________________ |
| Resultado | ☐ Aprobado &nbsp;&nbsp; ☐ Aprobado con observaciones &nbsp;&nbsp; ☐ Rechazado |
