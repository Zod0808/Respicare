# Diccionario de Datos — RespiCare

## 1. Información General

| Campo | Detalle |
|:---|:---|
| **Nombre del proyecto** | RespiCare — Sistema Web y Móvil para la Detección de Enfermedades Respiratorias en Tacna |
| **Institución / Asignatura** | Universidad Privada de Tacna (EPIS) — Construcción de Software II |
| **Docente** | Mag. Ricardo Eduardo Valcárcel Alvarado |
| **Responsables** | Chávez Linares, Cesar Fabian y Paja de la Cruz, Piero Alexander — equipo de desarrollo |
| **Fecha** | 13 de diciembre de 2026 |
| **Versión del documento** | 1.0.0 |
| **Motor de base de datos** | MongoDB (documental) vía Mongoose ODM |
| **Fuente** | `backend/src/models/` (20 esquemas Mongoose, 18 en TypeScript y 2 en JavaScript) |

Este documento amplía el resumen de 4 colecciones de FD04 §10.1 a las **20 colecciones reales** definidas en el código del backend. Cada colección se describe con su propósito, campos (tipo/obligatoriedad/restricciones/valor por defecto), índices, relaciones y métodos relevantes, extraídos directamente de los esquemas Mongoose vigentes.

### Notas generales

- MongoDB/Mongoose deriva el nombre de la colección a partir del primer argumento de `mongoose.model('Nombre', Schema)`, pluralizándolo y pasándolo a minúsculas (p. ej. `User` → `users`, `AIAnalysis` → `aianalyses`).
- Todos los esquemas que declaran `{ timestamps: true }` agregan automáticamente `createdAt` y `updatedAt` (tipo `Date`); estos campos no se listan de nuevo en cada tabla salvo que tengan un comportamiento especial.
- Los campos marcados **"Cifrado"** se almacenan cifrados en reposo con AES-256-GCM mediante `applyFieldEncryption()` (`backend/src/utils/encryption.ts`) y se descifran de forma transparente al leer el documento.
- `_id` (tipo `ObjectId`) es la clave primaria implícita de toda colección y no se repite en cada tabla.

## 2. Mapa de colecciones

| # | Colección (Mongoose) | Modelo / Archivo | Requerimiento | Cifrado de campos |
|---|---|---|---|---|
| 1 | `users` | `User.ts` | RF-001 | Sí |
| 2 | `medicalhistories` | `MedicalHistory.ts` | RF-008 | Sí |
| 3 | `aianalyses` | `AIAnalysis.ts` | RF-007 | Parcial (recomendaciones anidadas, manual) |
| 4 | `alerts` | `Alert.ts` | RF-009 | Sí |
| 5 | `appointments` | `Appointment.ts` | Adicional (citas) | Sí |
| 6 | `wearabledata` | `WearableData.ts` | RF-014 | No aplica (solo métricas numéricas) |
| 7 | `labresults` | `LabResult.ts` | Adicional (laboratorio) | Sí (`notes`) |
| 8 | `prescriptions` | `Prescription.ts` | Adicional (recetas) | Sí |
| 9 | `referrals` | `Referral.ts` | Adicional (referidos) | **No** (ver nota) |
| 10 | `healthcenters` | `HealthCenter.ts` | RF-012 | No (datos públicos) |
| 11 | `educationalcontents` | `EducationalContent.ts` | RF-011 | No (contenido público) |
| 12 | `auditlogs` | `AuditLog.ts` | Transversal | No |
| 13 | `automaticreports` | `AutomaticReport.ts` | RF-010 | No (datos agregados) |
| 14 | `chatconversations` | `ChatConversation.js` | Adicional (chatbot) | No |
| 15 | `consentlogs` | `ConsentLog.ts` | Adicional (DSR/GDPR) | No |
| 16 | `educationalcontentviews` | `EducationalContentView.ts` | RF-011 | No |
| 17 | `informedconsents` | `InformedConsent.ts` | Adicional (DSR) | Sí |
| 18 | `institutionalapiclients` | `InstitutionalApiClient.ts` | RF-013 | No (hash, no cifrado) |
| 19 | `institutionalauditlogs` | `InstitutionalAuditLog.ts` | RF-013 | No |
| 20 | `mlexperiments` | `MLExperiment.ts` | Transversal (MLOps) | No |
| 21 | `symptomreports` | `SymptomReport.js` | RF-002 | No |

> **Nota sobre `referrals`:** el archivo importa `applyFieldEncryption` pero nunca lo invoca; los campos clínicos `reason` y `clinicalNotes` quedan sin cifrar en reposo, a diferencia de modelos equivalentes (`Prescription.diagnosis`, `InformedConsent.description`). Se documenta como hallazgo real, no como comportamiento esperado.

## 3. `users`

**Propósito:** cuentas de pacientes, médicos y administradores (RF-001).

| Campo | Tipo | Obligatorio | Restricciones / Enum | Default |
|---|---|---|---|---|
| name | String | Sí | maxlength 100 | — (Cifrado) |
| email | String | Sí | único, lowercase, formato email | — |
| password | String | Sí | minlength 8, `select:false` | — (hash bcrypt) |
| role | String | No | `patient`, `doctor`, `admin` | `patient` |
| avatar | String | No | — | `null` (Cifrado) |
| phone | String | No | formato E.164 | `null` (Cifrado) |
| isActive | Boolean | No | — | `true` |
| lastLogin | Date | No | — | `null` |
| failedLoginAttempts | Number | No | `select:false` | `0` |
| lockUntil | Date | No | `select:false` | `null` |
| dataConsentAcceptedAt | Date | No | — | `null` |

**Índices:** `email` (único, implícito), `role`, `isActive`, `createdAt` (desc).
**Hooks:** `pre('save')` hashea `password` con bcrypt (`BCRYPT_ROUNDS`, default 12); `pre('findOneAndUpdate')` actualiza `lastLogin`.
**Métodos de instancia:** `comparePassword()`, `toJSON()` (oculta `password`/`__v`).
**Métodos estáticos:** `findByEmail`, `findActive`, `findByRole`, `getUserStats`.
**Virtuals:** `fullName`, `stats` (conteo de `MedicalHistory` por `doctorId`).

## 4. `medicalhistories`

**Propósito:** historia clínica electrónica cronológica (RF-008).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId | String | Sí | — | — |
| doctorId | String | Sí | — | — |
| patientName | String | No | maxlength 100 (denormalizado) | — (Cifrado) |
| age | Number | No | 0–150 | — |
| diagnosis | String | Sí | maxlength 200 | — (Cifrado) |
| symptoms | [SymptomSchema] | No | máx. 20 elementos | `[]` |
| description | String | No | maxlength 1000 | — (Cifrado) |
| date | Date | Sí | — | — |
| location.latitude/longitude | Number | No | lat −90..90, lon −180..180 | — |
| location.address | String | No | maxlength 200 | — (Cifrado) |
| geoLocation | GeoJSON Point | No | `[2dsphere]`, derivado de `location` en `pre('save')` | — |
| images | [String] | No | — | — |
| audioNotes | String | No | — | — (Cifrado) |
| isOffline | Boolean | No | — | `false` |
| syncStatus | String | No | `pending`, `synced`, `error` | `pending` |

**Subdocumento `SymptomSchema`:** `name` (req., maxlength 100), `severity` (req., `mild`/`moderate`/`severe`), `duration` (req.), `description` (maxlength 500).
**Índices:** `patientId`, `doctorId`, `date` (desc), `syncStatus`, `isOffline`, `location.lat/lon`, texto (`diagnosis`+`patientName`+`description`), `geoLocation` (2dsphere), compuestos `patientId+date`, `doctorId+date`, `doctorId+syncStatus+isOffline+date`, `date+diagnosis`, `date+symptoms.severity`, `date+age`, `doctorId+patientId+date`.
**Hooks:** `pre('save')`, `pre('findOneAndUpdate')`, `pre('insertMany')` recalculan `geoLocation` desde `location`.
**Métodos estáticos:** `findByPatient`, `findByDoctor`, `findByDateRange`, `findByLocation` (geoespacial con fallback por grados), `getStats`, `getTopDiagnoses`, `getAgeStats`.

## 5. `aianalyses`

**Propósito:** análisis/predicción de IA sobre un paciente y su revisión por el médico (RF-007).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId | String | No | índice | — |
| medicalHistoryId | String | No | — | — |
| symptoms | [SymptomSchema] | Sí | 1–50 elementos | — |
| possibleDiagnoses | [PossibleDiagnosisSchema] | Sí | 1–10 elementos | — |
| urgency | String | Sí | `low`/`medium`/`high`/`critical` | — |
| confidence | Number | Sí | 0–100 | — |
| timestamp | Date | Sí | — | `Date.now` |
| review | AIAnalysisReviewSchema | No | subdocumento (ver abajo) | — |

**Subdocumento `possibleDiagnoses[]`:** `condition` (req., maxlength 200), `probability` (req., 0–100), `recommendations` [String] (req., maxlength 500 c/u, **cifradas de forma manual** con prefijo `"enc:"` vía hooks `pre('save')`/`pre('findOneAndUpdate')` y descifradas en `post('find')`/`post('findOne')`/`post('save')`, ya que `applyFieldEncryption` no soporta arrays de subdocumentos).
**Subdocumento `review`:** `status` (`pending`/`approved`/`rejected`/`adjusted`), `doctorId`, `doctorName` (req.), `comments` (maxlength 2000), `adjustedDiagnosis` (maxlength 200), `adjustedUrgency`, `signature` (req.: `signatureData`, `signatureMethod` [`digital`/`typed`/`click_to_sign`], `signedAt`), `reviewedAt`.
**Índices:** `medicalHistoryId`, `urgency`, `confidence` (desc), `timestamp` (desc), `createdAt` (desc), compuesto `urgency+confidence`, `timestamp+urgency`, `timestamp+confidence`, `createdAt+urgency+confidence`, `patientId`, `review.status+createdAt`.
**Métodos de instancia:** `approve()`, `reject()`, `adjust()` — cada uno asigna `review` con firma electrónica y persiste.
**Métodos estáticos:** `findPendingReview`, `findByMedicalHistory`, `findByUrgency`, `findCritical`, `findByConfidenceRange`, `getStats`, `getTopDiagnoses`, `getAnalysisByPeriod`, `getTopRecommendations` (agregación en memoria porque las recomendaciones están cifradas con IV aleatorio y no son agrupables en el servidor de BD).
**Virtuals:** `urgencyText`, `confidenceText`, `topDiagnosis`.

## 6. `alerts`

**Propósito:** motor de alertas multicanal del sistema (RF-009).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| userId | String | Sí | índice | — |
| patientId / doctorId | String | No | índice | — |
| title | String | Sí | maxlength 140 | — (Cifrado) |
| message | String | Sí | maxlength 2000 | — (Cifrado) |
| category | String | Sí | 11 valores: `critical_symptom`, `medication_reminder`, `follow_up`, `doctor_notification`, `system`, `emergency`, `consent`, `laboratory`, `referral`, `ai_analysis`, `health_authority` | — |
| channels | [String] | No | `in_app`/`push`/`email`/`sms`, ≥1 elemento | `['push','in_app']` |
| priority | String | No | `low`/`medium`/`high`/`critical` | `medium` |
| status | String | No | 8 valores (`pending`…`expired`) | `pending` |
| trigger | AlertTriggerSchema | No | `source` (12 valores), `referenceId`, `metadata` (Mixed) | — |
| tags | [String] | No | — | `[]` |
| scheduledAt / dispatchedAt / acknowledgedAt / resolvedAt / expiresAt | Date | No | índice en `scheduledAt`/`expiresAt` | — |
| acknowledgedBy / resolvedBy | String | No | — | — |
| acknowledgedNotes / resolution / lastError | String | No | maxlength 2000 | — (Cifrado) |
| retries | Number | No | ≥0 | `0` |
| priorityWeight | Number | No | 1–5, calculado desde `priority` | `2` |

**Índices:** `status+scheduledAt+priorityWeight`, `category+status`, `createdAt` (desc), `tags`, más los índices simples de `userId/patientId/doctorId/category/priority/status/scheduledAt/expiresAt/priorityWeight`.
**Virtuals de compatibilidad:** `type`/`severity` (campos legacy, mapeados a `category`/`priority` en `pre('validate')`).
**Métodos de instancia:** `isDue()`, `markAsDispatched()`, `markAsFailed()`, `markAsAcknowledged()`, `markAsResolved()`.
**Métodos estáticos:** `findDueAlerts`, `getDashboardMetrics`.

## 7. `appointments`

**Propósito:** citas médicas (funcionalidad adicional, no tiene RF específico documentado).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId / doctorId | String | Sí | índice | — |
| createdBy | String | Sí (autocompletado desde `doctorId`) | — | — |
| scheduledAt | Date | Sí | índice, alias `date` | — |
| type | String | No | `consultation`/`follow_up`/`emergency`/`diagnostic`/`treatment`/`telemedicine` | `consultation` |
| durationMinutes | Number | No | 15–240 | `30` |
| status | String | No | `scheduled`/`completed`/`cancelled`/`rescheduled`/`no_show` | `scheduled` |
| reason | String | No | maxlength 240 | — (Cifrado) |
| notes | String | No | maxlength 2000 | — (Cifrado) |
| location.type | String | No | `virtual`/`in_person` | `in_person` |
| location.address / location.meetingLink | String | No | — | — (Cifrado) |
| reminderMinutesBefore | Number | No | 5–1440 | `60` |
| reminderSentAt | Date | No | — | — |
| rescheduledFrom | String | No | — | — |
| cancellationReason | String | No | maxlength 500 | — (Cifrado) |
| metadata | Mixed | No | — | — |

**Índices:** `doctorId+scheduledAt`, `patientId+scheduledAt`, `status+scheduledAt`.
**Virtual:** `endAt` (calculado desde `scheduledAt` + `durationMinutes`).
**Métodos de instancia:** `cancel()`, `markCompleted()`, `reschedule()`.
**Métodos estáticos:** `isSlotAvailable` (detección de solapamiento vía `$expr`), `findByDoctor`, `findByPatient`, `findUpcomingWithin`.

## 8. `wearabledata`

**Propósito:** métricas de dispositivos vestibles como apoyo de validación clínica (RF-014).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId | ObjectId (ref `User`) | Sí | índice | — |
| heartRate | Number | No | 0–300 (BPM) | — |
| oxygenSaturation | Number | No | 0–100 (%) | — |
| steps | Number | No | ≥0 | — |
| distance | Number | No | ≥0 (metros) | — |
| respiratoryRate | Number | No | 0–100 (rpm) | — |
| sleepHours | Number | No | 0–24 | — |
| timestamp | Date | Sí | índice | — |
| source | String | Sí | `apple_health`/`google_fit`/`manual`/`android_sensor` | — |
| syncedAt | Date | No | — | `Date.now` |

**Índices:** `patientId+timestamp` (desc), `timestamp` (desc).
**Relación:** `patientId` referencia `users`.

## 9. `labresults`

**Propósito:** resultados de exámenes de laboratorio.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId | String | Sí | índice | — |
| testName | String | Sí | — | — |
| testCode | String | No | código LOINC, índice | — |
| category | String | No | `hematology`/`biochemistry`/`microbiology`/`imaging`/`pulmonary`/`other` | — |
| value | Mixed | No | string o number | — |
| unit | String | No | — | — |
| referenceRange.low/high/text | Number/String | No | — | — |
| status | String | Sí | 8 valores clínicos+flujo (`normal`…`cancelled`) | `normal` |
| date | Date | Sí | índice | `Date.now` |
| laboratoryId / laboratoryName / orderId | String | No | — | — |
| notes | String | No | — | — (Cifrado) |
| flagged | Boolean | No | índice | `false` |
| reviewedBy / reviewedAt | String/Date | No | — | — |
| metadata | Mixed | No | — | `{}` |

**Índices:** `patientId+date`, `patientId+testCode+date`, `patientId+status+date`, `flagged+reviewedBy`.
**Métodos de instancia:** `isAbnormal()`, `isCritical()`, `markAsReviewed()`, `flagForReview()`.
**Métodos estáticos:** `findByPatient`, `findAbnormal`, `findCritical`, `findByTestCode`, `getLatestByTestCode`.

## 10. `prescriptions`

**Propósito:** recetas médicas con validación de interacciones farmacológicas.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId / doctorId | String | Sí | — | — |
| diagnosis | String | No | maxlength 2000 | — (Cifrado) |
| observations | String | No | maxlength 4000 | — (Cifrado) |
| medications | [MedicationSchema] | No | 1–20 elementos | — |
| interactions | [InteractionSchema] | No | — | `[]` |
| status | String | No | `draft`/`pending_validation`/`active`/`completed`/`cancelled`/`rejected` | `pending_validation` |
| validatedBy / validatedAt | String/Date | No | — | — |
| validationNotes | String | No | — | — (Cifrado) |

**Subdocumento `medications[]`:** `name`, `dosage` (req.), `form`, `frequencyPerDay` (req., 1–12), `durationDays` (req., 1–365), `startDate`, `instructions`/`notes` (maxlength 1000), `reminderTimes` [String], `smartDosage.recommended/rationale`.
**Subdocumento `interactions[]`:** `medicationA`/`medicationB` (req.), `severity` (req., `minor`/`moderate`/`major`/`contraindicated`), `description`, `source`.
**Índices:** `patientId+createdAt` (desc), `doctorId+createdAt` (desc).
**Métodos de instancia:** `markCompleted()`, `cancel()`, `addValidation()`.
**Métodos estáticos:** `findByPatient`, `findByDoctor`.

## 11. `referrals`

**Propósito:** referencias/derivaciones médicas entre doctores o especialidades.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId / patientName | String | Sí | índice en `patientId` | — |
| referringDoctorId / referringDoctorName | String | Sí | índice en `referringDoctorId` | — |
| referredToDoctorId / referredToDoctorName / referredToSpecialty | String | No | índice en `referredToDoctorId` | — |
| referralType | String | Sí | `consultation`/`specialist`/`diagnostic`/`treatment`/`follow_up`/`emergency` | — |
| priority | String | No | `low`/`medium`/`high`/`urgent` | `medium` |
| status | String | No | `pending`/`accepted`/`rejected`/`in_progress`/`completed`/`cancelled` | `pending` |
| reason | String | Sí | maxlength 1000 | — **(sin cifrar, ver nota §2)** |
| clinicalNotes | String | No | maxlength 5000 | — **(sin cifrar, ver nota §2)** |
| requestedDate / acceptedDate / completedDate | Date | No | — | `requestedDate` default `Date.now` |
| appointmentId / medicalHistoryId | String | No | — | — |
| attachments | [String] | No | — | — |
| metadata | Mixed | No | — | — |

**Índices:** `patientId+status`, `referringDoctorId+status`, `referredToDoctorId+status`, `referralType+status`, `priority+status`, `createdAt` (desc).
**Métodos de instancia:** `accept()`, `reject()`, `complete()`, `cancel()` — cada uno valida la transición de `status` y lanza error si es inválida.
**Métodos estáticos:** `findByPatient`, `findByReferringDoctor`, `findByReferredDoctor`, `findPending`, `findOverdue` (>7 días sin aceptar).

## 12. `healthcenters`

**Propósito:** directorio geolocalizado de centros de salud (RF-012).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| name | String | Sí | maxlength 200 | — |
| type | String | Sí | `hospital`/`centro_salud`/`posta_medica`/`clinica` | — |
| address | String | Sí | maxlength 300 | — |
| district | String | Sí | maxlength 100 | — |
| phone | String | No | maxlength 30 | — |
| hasEmergencyServices / hasRespiratoryCare / isActive | Boolean | No | — | `false`/`false`/`true` |
| location | GeoJSON Point | Sí | `coordinates` validado en rango lon/lat | `type:'Point'` |

**Índices:** `location` (2dsphere), `district`, `isActive`.
**Métodos estáticos:** `findNearby()` — usa `$geoNear` con filtros opcionales (`type`, `respiratoryOnly`, `limit`).

## 13. `educationalcontents`

**Propósito:** contenido educativo preventivo personalizado (RF-011).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| title | String | Sí | maxlength 150 | — |
| summary | String | Sí | maxlength 300 | — |
| content | String | Sí | — | — |
| category | String | Sí | `asma`/`epoc`/`covid19`/`influenza`/`neumonia`/`prevencion`/`general` | — |
| targetConditions | [String] | No | normalizado a minúsculas; `[]` = visible para cualquier perfil | `[]` |
| targetAgeRange.min/max | Number | No | 0–150 | — |
| tags / imageUrl | — | No | — | — |
| isActive | Boolean | No | índice | — |
| viewCount | Number | No | ≥0 | `0` |

**Índices:** `isActive+category`, texto (`title`+`summary`+`content`), `targetConditions`.
**Métodos de instancia:** `incrementViewCount()`.
**Métodos estáticos:** `findRelevantFor({ conditions, age })` — filtra por condición y rango de edad del paciente.

## 14. `auditlogs`

**Propósito:** bitácora transversal de peticiones HTTP de la aplicación.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| userId | String | No | índice | — |
| method / route | String | Sí | índice en `route` | — |
| statusCode | Number | Sí | — | — |
| ip | String | Sí | — | — |
| userAgent / payloadHash | String | No | — | — |
| redactedPayload | Object | No | — | — |
| createdAt | Date | No | índice (desc), **sin `updatedAt`** (no usa `{timestamps:true}`) | `Date.now` |

**Índices:** `createdAt` (desc).

## 15. `automaticreports`

**Propósito:** reportes periódicos (RF-010) con métricas agregadas y detección de anomalías.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| reportType | String | Sí | `daily`/`weekly`/`monthly` | — |
| period.startDate/endDate | Date | Sí | — | — |
| status | String | No | `pending`/`generating`/`completed`/`failed`/`exported` | `pending` |
| metrics.* | Number/Array | No | pacientes, doctores, historias, alertas (y críticas), citas (y completadas), análisis de IA, confianza promedio, top diagnósticos, categorías de síntomas, distribución por distrito, métricas de crecimiento | `0` por campo numérico |
| anomalies[] | Array | No | `metric`, `value`, `expectedRange.min/max`, `severity`, `description`, `detectedAt` | — |
| filePath / exportFormat / exportedAt | — | No | `pdf`/`csv`/`json` | — |
| generatedBy / generatedAt | String/Date | No | — | `Date.now` |

**Índices:** `reportType+period.startDate` (desc), `status+generatedAt` (desc), `period.startDate+period.endDate`.
**Métodos estáticos:** `findByType`, `findByDateRange`, `findLatestByType`, `getReportStats`.

## 16. `chatconversations`

**Propósito:** historial de conversaciones del chatbot de IA (JavaScript/CommonJS, no TypeScript).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| sessionId | String | Sí | único, índice | — |
| userId | String | No | índice (anónimo si ausente) | — |
| messages[] | [MessageSchema] | No | `role` (`user`/`bot`), `content`, `timestamp`, `metadata` (urgencia, confianza, enfermedades/síntomas detectados) | `[]` |
| userInfo.name/email/phone/age/gender | — | No | — (sin cifrar) | — |
| location.district/city/country | — | No | — | `city:'Tacna'`, `country:'Perú'` |
| metadata.userAgent/ipAddress/language/source | — | No | `source`: `web`/`mobile` | `language:'es'`, `source:'web'` |
| summary.* | — | No | contadores de mensajes, enfermedades/síntomas detectados, `highestUrgency`, `averageConfidence` | `highestUrgency:'low'` |
| status | String | No | `active`/`completed`/`abandoned` | `active` |
| requiresFollowUp / followUpNotes | Boolean/String | No | — | — |
| startedAt / lastActivityAt / completedAt | Date | No | — | `Date.now` |

**Índices:** `sessionId+createdAt`, `userId+createdAt`, `status`, `summary.highestUrgency`.
**Virtuals:** `duration`, `messageCount`.
**Métodos de instancia:** `addMessage()` (actualiza resumen y urgencia máxima), `complete()`.
**Métodos estáticos:** `getRecent`, `getByUser`, `getUrgent`, `getStatistics`.

## 17. `consentlogs`

**Propósito:** registro de consentimiento de usuarios (GDPR/HIPAA-style).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| userId | String | Sí | índice | — |
| consents[] | Array | No | `id`, `accepted`, `timestamp` (todos req.) | — |
| version | String | Sí | — | `'1.0'` |
| ipAddress / userAgent | String | No | — | — |
| timestamp | Date | Sí | — | `Date.now` |
| revokedAt / revokedReason | Date/String | No | maxlength 500 | — |

**Índices:** `userId+timestamp` (desc), `timestamp` (desc).
**Métodos estáticos:** `getLatestConsent`, `revokeConsent` (actualización masiva de consentimientos activos).

## 18. `educationalcontentviews`

**Propósito:** métrica de consumo del módulo educativo (vistas por usuario).

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| userId | String | Sí | índice | — |
| contentId | ObjectId (ref `EducationalContent`) | Sí | índice | — |
| consultedAt | Date | No | índice | `Date.now` |

**Índices:** `userId+consultedAt` (desc). Sin `{timestamps:true}` (solo `consultedAt`).
**Relación:** `contentId` referencia `educationalcontents`.

## 19. `informedconsents`

**Propósito:** consentimiento informado formal con firma electrónica multi-rol.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId / patientName / doctorId / doctorName | String | Sí | índice en `patientId`/`doctorId` | — |
| consentType | String | Sí | `procedure`/`treatment`/`surgery`/`research`/`data_sharing`/`photography`/`video_recording`/`other`, índice | — |
| title | String | Sí | maxlength 200 | — |
| description | String | Sí | maxlength 5000 | — (Cifrado) |
| procedureDetails | String | No | maxlength 10000 | — (Cifrado) |
| risks / benefits / alternatives | [String] | No | — | — |
| status | String | No | `draft`/`pending_signature`/`signed`/`revoked`/`expired`, índice | `draft` |
| version / language | String | No | — | `'1.0'` / `'es'` |
| signatures[] | [ElectronicSignatureSchema] | No | — | `[]` |
| patientSignature / doctorSignature / witnessSignature / guardianSignature | ElectronicSignatureSchema | No | `signerRole`, `signatureData`, `signatureMethod` (`digital`/`biometric`/`click_to_sign`/`typed`), `signedAt`, `ipAddress`, `userAgent`, `certificateHash` | — |
| presentedAt / signedAt / expiresAt / revokedAt | Date | No | — | — |
| revokedReason | String | No | maxlength 1000 | — (Cifrado) |
| appointmentId / medicalHistoryId / procedureId / attachments | — | No | — | — |

**Índices:** `patientId+status`, `doctorId+status`, `consentType+status`, `signedAt` (desc), `createdAt` (desc).
**Métodos de instancia:** `addSignature()` (asigna firma al campo según `signerRole`; si es `patient`, marca `status:'signed'`), `revoke()`, `isSigned()`, `isExpired()`, `canBeSigned()`.
**Métodos estáticos:** `findByPatient`, `findByDoctor`, `findPendingSignatures`, `findExpired`, `findSignedByPatient`.

## 20. `institutionalapiclients`

**Propósito:** consumidores externos autorizados de la API de interoperabilidad institucional (RF-013: MINSA/DIRESA/SINADEF), con modelo de autenticación independiente de JWT.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| name | String | Sí | maxlength 150 | — |
| keyPrefix | String | Sí | único, índice (`rcinst_` + 7 hex) | — |
| keyHash | String | Sí | hash bcrypt (10 rounds) de la API key | — |
| scopes | [String] | No | `epidemiological:read`/`health-centers:write`/`alerts:write`, ≥1 elemento | `[]` |
| isActive | Boolean | No | — | `true` |
| lastUsedAt | Date | No | — | — |

**Métodos de instancia:** `verifyKey()` (bcrypt.compare).
**Métodos estáticos:** `hashKey()`, `generateKey()` (genera key aleatoria con `crypto.randomBytes(32)`).

## 21. `institutionalauditlogs`

**Propósito:** bitácora dedicada del tráfico institucional (RF-013), independiente de `auditlogs` para permitir auditoría externa separada.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| clientId / clientName | String | No | índice en `clientId` | — |
| method / path | String | Sí | — | — |
| statusCode | Number | Sí | — | — |
| success | Boolean | Sí | índice | — |
| ip / errorMessage | String | No | — | — |
| createdAt | Date | No (automático) | índice (desc); `{timestamps:{createdAt:true, updatedAt:false}}` | — |

**Índices:** `clientId`, `success`, `createdAt` (desc).

## 22. `mlexperiments`

**Propósito:** bitácora de experimentos de Machine Learning (RL, Federated Learning, AutoML, entrenamiento, predicción) para auditoría y debugging del microservicio de IA.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| experimentId | String | Sí | único, índice | — |
| experimentType | String | Sí | `rl_session`/`fl_round`/`automl_pipeline`/`prediction`/`training`/`evaluation`, índice | — |
| modelName / modelVersion | String | Sí/No | índice en `modelName` | — |
| status | String | Sí | `pending`/`running`/`completed`/`failed`/`cancelled`, índice | `pending` |
| metadata / inputs / outputs / results | Mixed | No | estructura libre (userId, patientId, sessionId, roundNumber, hiperparámetros, métricas: accuracy/precision/recall/f1/loss) | `{}` |
| logs[] | [LogEntrySchema] | No | `timestamp`, `level` (`info`/`warning`/`error`/`debug`), `message`, `data` | `[]` |
| errors[] | [ErrorEntrySchema] | No | `timestamp`, `error`, `stack`, `context` | `[]` |
| performance.startTime/endTime/durationMs/cpuUsage/memoryUsage/gpuUsage | — | startTime req. | — | `startTime: Date.now` |

**Índices:** `experimentType+status`, `modelName+createdAt` (desc), `metadata.userId`, `metadata.sessionId`, `metadata.roundNumber`, `performance.startTime` (desc), `status+createdAt` (desc), compuestos `experimentType+status+createdAt`, `modelName+status+performance.startTime`.
**Virtual:** `duration`.
**Métodos de instancia:** `addLog()`, `addError()` (marca `status:'failed'`), `complete()`.
**Métodos estáticos:** `findByExperimentId`, `findByType`, `findByStatus`, `findBySession`, `findByModel`, `getExperimentStats`.

## 23. `symptomreports`

**Propósito:** reportes comunitarios de síntomas con geolocalización para vigilancia epidemiológica (RF-002), JavaScript/CommonJS.

| Campo | Tipo | Obligatorio | Restricciones | Default |
|---|---|---|---|---|
| patientId | String | No | índice (reporte anónimo permitido) | — |
| location.district | String | Sí | enum fijo de 8 distritos de Tacna: Centro de Tacna, Gregorio Albarracín, Ciudad Nueva, Pocollay, Alto de la Alianza, Calana, Pachia, Boca del Río | — |
| location.coordinates.latitude | Number | Sí | −18.1 a −17.8 (bounding box de Tacna) | — |
| location.coordinates.longitude | Number | Sí | −70.3 a −70.1 (bounding box de Tacna) | — |
| location.address | String | No | — | — |
| symptoms[] | Array | No | `name` (req.), `severity` (req., `mild`/`moderate`/`severe`), `duration.value`/`duration.unit` (`hours`/`days`/`weeks`) | — |
| category | String | Sí | `respiratory`/`fever`/`pain`/`digestive`/`fatigue`/`neurological` | — |
| overallSeverity | String | Sí | `low`/`medium`/`high` | `low` |
| suspectedDisease | String | No | `asma`/`neumonia`/`bronquitis`/`covid19`/`gripe`/`epoc`/`resfriado`/`unknown` | `unknown` |
| temperature | Number | No | 35–42 (°C) | — |
| oxygenSaturation | Number | No | 0–100 | — |
| hasPreexistingConditions | Boolean | No | — | — |
| preexistingConditions[] | [String] | No | — | — |
| contactInfo.phone/email | String | No | — (sin cifrar) | — |
| status | String | No | `pending`/`reviewed`/`urgent`/`resolved` | `pending` |
| medicalAttentionRequired/Received | Boolean | No | — | — |
| notes | String | No | — | — |
| reportedBy | String | No | `patient`/`family`/`healthcare_worker`/`anonymous` | `anonymous` |
| source | String | No | `web`/`mobile`/`phone`/`hospital` | `web` |
| isAnonymous | Boolean | No | — | — |
| reportedAt | Date | No | índice | `Date.now` |

**Índices:** `location.district+createdAt` (desc), `overallSeverity+createdAt` (desc), `category`, `status`, `createdAt` (desc).
**Virtuals:** `daysSinceReport`, `riskLevel`.
**Métodos de instancia:** `calculateSeverity()` (reglas por conteo de síntomas severos/moderados, puede forzar `medicalAttentionRequired:true`).
**Métodos estáticos:** `getByDistrict`, `getAggregatedByDistrict` (agregación geográfica con clasificación de severidad por distrito).

## 24. Relaciones entre colecciones

Al no usar `$lookup`/referencias de Mongoose de forma sistemática (la mayoría de relaciones son por convención de nombre de campo, no `ref` declarado), el modelo es mayormente desnormalizado. Las referencias explícitas (`ref:`) encontradas son:

| Colección origen | Campo | Colección destino |
|---|---|---|
| `wearabledata` | `patientId` | `users` |
| `educationalcontentviews` | `contentId` | `educationalcontents` |

El resto de relaciones (`patientId`, `doctorId`, `medicalHistoryId`, `appointmentId`, etc.) son **IDs por convención** (strings) sin `ref` declarado ni integridad referencial impuesta por Mongoose — la consistencia se gestiona a nivel de aplicación (controllers/services).
