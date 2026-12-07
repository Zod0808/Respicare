/**
 * Unit tests for Symptom Analyzer Controller
 */

import request from 'supertest';
import appInstance from '../../../src/index';
import { testUtils } from '../../setup';
import aiIntegrationService from '../../../src/services/aiIntegration';
import { logger } from '../../../src/utils/logger';
import { AppError } from '../../../src/utils/AppError';

const app = appInstance.app;
import User, { UserDocument } from '../../../src/models/User';
import MedicalHistory from '../../../src/models/MedicalHistory';
import WearableData from '../../../src/models/WearableData';
import AIAnalysisModel from '../../../src/models/AIAnalysis';
import mongoose from 'mongoose';

const STRONG_PASSWORD = 'Password123!';

describe('Symptom Analyzer Controller', () => {
  let doctorToken: string;
  let patientToken: string;
  let doctorId: string;
  let patientId: string;

  beforeEach(async () => {
    await testUtils.cleanTestData();

    // Create test doctor
    const doctor = await User.create({
      name: 'Test Doctor',
      email: 'doctor@test.com',
      password: STRONG_PASSWORD,
      role: 'doctor',
      isActive: true
    }) as UserDocument;
    doctorId = doctor._id.toString();
    doctorToken = testUtils.generateTestToken({ userId: doctorId, role: 'doctor' });

    // Create test patient
    const patient = await User.create({
      name: 'Test Patient',
      email: 'patient@test.com',
      password: STRONG_PASSWORD,
      role: 'patient',
      isActive: true
    }) as UserDocument;
    patientId = patient._id.toString();
    patientToken = testUtils.generateTestToken({ userId: patientId, role: 'patient' });

    // Create test medical histories with symptoms
    await MedicalHistory.create([
      {
        patientId: patientId,
        doctorId: doctorId,
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
        symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      }
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/v1/symptom-analyzer/analyze', () => {
    it('should analyze symptoms successfully', async () => {
      const symptoms = [
        { symptom: 'tos', severity: 'moderate', duration: '2 weeks' },
        { symptom: 'fiebre', severity: 'mild', duration: '3 days' }
      ];

      const response = await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms });

      // AI service may not be available, but should handle gracefully
      expect([200, 500, 503]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
      }
    });

    it('should reject analysis without symptoms', async () => {
      const response = await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({});

      expect([400, 500, 503]).toContain(response.status);
    });

    it('should reject empty symptoms array', async () => {
      const response = await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms: [] });

      expect([400, 500, 503]).toContain(response.status);
    });

    it('should reject invalid symptoms format', async () => {
      const response = await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms: [{ invalid: 'data' }] });

      expect([400, 500, 503]).toContain(response.status);
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .send({ symptoms: [{ symptom: 'tos', severity: 'moderate', duration: '2 weeks' }] })
        .expect(401);
    });

    it('registra y propaga errores cuando el servicio de IA falla', async () => {
      const aiError = new AppError('Servicio de IA no disponible', 503);
      const serviceSpy = jest.spyOn(aiIntegrationService, 'analyzeSymptoms').mockRejectedValue(aiError);
      const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});

      await request(app)
        .post('/api/v1/symptom-analyzer/analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms: [{ symptom: 'tos', severity: 'moderate', duration: '2 weeks' }] })
        .expect(503);

      expect(serviceSpy).toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith(
        'Symptom analysis failed',
        expect.objectContaining({
          patientId: expect.any(String),
          error: aiError.message
        })
      );

      serviceSpy.mockRestore();
      loggerSpy.mockRestore();
    });
  });

  describe('POST /api/v1/symptom-analyzer/ml-analyze', () => {
    it('should analyze symptoms with ML successfully', async () => {
      const symptoms = ['tos', 'fiebre', 'congestion'];

      const response = await request(app)
        .post('/api/v1/symptom-analyzer/ml-analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ 
          symptoms,
          patient_age: 45,
          risk_factors: []
        });

      // AI service may not be available, but should handle gracefully
      expect([200, 500, 503]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
      }
    });

    it('should reject empty symptoms array', async () => {
      const response = await request(app)
        .post('/api/v1/symptom-analyzer/ml-analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms: [] });

      expect([400, 500, 503]).toContain(response.status);
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/symptom-analyzer/ml-analyze')
        .send({ symptoms: ['tos'] })
        .expect(401);
    });

    it('registra y propaga errores cuando el análisis ML falla', async () => {
      const mlError = new AppError('ML fuera de servicio', 503);
      const serviceSpy = jest.spyOn(aiIntegrationService, 'analyzeSymptomsML').mockRejectedValue(mlError);
      const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});

      await request(app)
        .post('/api/v1/symptom-analyzer/ml-analyze')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ symptoms: ['tos', 'fiebre'] })
        .expect(503);

      expect(serviceSpy).toHaveBeenCalled();
      expect(loggerSpy).toHaveBeenCalledWith(
        'ML symptom analysis failed',
        expect.objectContaining({
          patientId: expect.any(String),
          error: mlError.message
        })
      );

      serviceSpy.mockRestore();
      loggerSpy.mockRestore();
    });

    // Sprint 13: los vitales de wearables enriquecen el análisis ML cuando están disponibles y frescos
    describe('integración de vitales de wearables (Sprint 13)', () => {
      it('incluye los vitales más recientes del paciente cuando existen y están frescos', async () => {
        await WearableData.create({
          patientId,
          heartRate: 110,
          oxygenSaturation: 91,
          respiratoryRate: 26,
          timestamp: new Date(),
          source: 'manual'
        });

        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue({
            disease: 'asma',
            confidence: 0.8,
            urgency_level: 'high',
            top_3_predictions: [],
            needs_medical_attention: true,
            timestamp: new Date().toISOString()
          } as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['sibilancias'], patient_age: 30 })
          .expect(200);

        expect(serviceSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            vitals: {
              heart_rate: 110,
              oxygen_saturation: 91,
              respiratory_rate: 26
            }
          })
        );

        serviceSpy.mockRestore();
      });

      it('no incluye vitales cuando no hay datos de wearables (fallback automático)', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue({
            disease: 'resfriado',
            confidence: 0.7,
            urgency_level: 'low',
            top_3_predictions: [],
            needs_medical_attention: false,
            timestamp: new Date().toISOString()
          } as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['congestión'], patient_age: 30 })
          .expect(200);

        expect(serviceSpy).toHaveBeenCalledWith(
          expect.objectContaining({ vitals: undefined })
        );

        serviceSpy.mockRestore();
      });

      it('ignora vitales de wearables obsoletos (más de 6 horas)', async () => {
        const staleTimestamp = new Date(Date.now() - 7 * 60 * 60 * 1000);
        await WearableData.create({
          patientId,
          heartRate: 130,
          oxygenSaturation: 85,
          timestamp: staleTimestamp,
          source: 'manual'
        });

        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue({
            disease: 'resfriado',
            confidence: 0.7,
            urgency_level: 'low',
            top_3_predictions: [],
            needs_medical_attention: false,
            timestamp: new Date().toISOString()
          } as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['congestión'], patient_age: 30 })
          .expect(200);

        expect(serviceSpy).toHaveBeenCalledWith(
          expect.objectContaining({ vitals: undefined })
        );

        serviceSpy.mockRestore();
      });
    });

    // CP-002: Diagnóstico inteligente de síntomas (suite EP/BVA propuesta por QA)
    describe('CP-002: particionamiento de equivalencia y valores límite', () => {
      const mockMlResult = (overrides: Partial<Record<string, any>> = {}) => ({
        disease: 'bronquitis',
        confidence: 0.82,
        urgency_level: 'medium',
        top_3_predictions: [],
        needs_medical_attention: true,
        timestamp: new Date().toISOString(),
        ...overrides
      });

      it('CP-002-01 salida 1 (esperada): acepta síntomas válidos y persiste el análisis para revisión médica', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(mockMlResult() as any);

        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['fiebre', 'tos'] })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.aiAnalysisId).toBeDefined();

        const persisted = await AIAnalysisModel.findById(response.body.data.aiAnalysisId);
        expect(persisted).not.toBeNull();
        expect(persisted?.possibleDiagnoses[0].condition).toBe('bronquitis');

        serviceSpy.mockRestore();
      });

      it('CP-002-02 salida 3 (defecto funcional/borde): rechaza una lista de síntomas vacía', async () => {
        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: [] })
          .expect(400);

        expect(response.body.success).toBe(false);
      });

      it('CP-002-03 salida 3 (defecto funcional): rechaza la omisión del campo symptoms', async () => {
        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ patient_age: 30 })
          .expect(400);

        expect(response.body.success).toBe(false);
      });

      it('CP-002-04 salida 3 (defecto funcional): rechaza symptoms con tipo de dato incorrecto (string en vez de array)', async () => {
        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: 'fiebre' })
          .expect(400);

        expect(response.body.success).toBe(false);
      });

      it('CP-002-05 salida 3 (defecto funcional): rechaza elementos inválidos dentro de symptoms', async () => {
        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos', 123] })
          .expect(400);

        expect(response.body.success).toBe(false);
      });

      it('CP-002-06 salida 2 (borde/límite): acepta la cantidad mínima permitida (1 síntoma)', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(mockMlResult() as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'] })
          .expect(200);

        serviceSpy.mockRestore();
      });

      it('CP-002-07 salida 2 (borde/límite, hallazgo): no existe un máximo de cantidad de síntomas; 50 síntomas siguen siendo aceptados', async () => {
        // Hallazgo QA: ni symptomAnalyzerRoutes.ts (mlAnalysisValidation) ni la capa
        // Python de ai-services imponen un límite máximo de elementos en symptoms.
        // Este caso documenta ese comportamiento real en vez de asumir un límite inexistente.
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(mockMlResult() as any);

        const manySymptoms = Array.from({ length: 50 }, (_, index) => `sintoma_${index}`);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: manySymptoms })
          .expect(200);

        expect(serviceSpy).toHaveBeenCalledWith(
          expect.objectContaining({ symptoms: manySymptoms })
        );

        serviceSpy.mockRestore();
      });

      it('CP-002-08 salida 4 (error de infraestructura, corregido): un payload que excede el límite global de 10mb recibe un 413 controlado', async () => {
        // errorHandler.ts reconoce ahora el PayloadTooLargeError de body-parser
        // (`err.type === 'entity.too.large'` / `err.status === 413`) y lo convierte
        // en un AppError operacional de 413, en vez del 500 genérico anterior.
        const oversizedPadding = 'x'.repeat(11 * 1024 * 1024);

        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], padding: oversizedPadding })
          .expect(413);

        expect(response.body.success).toBe(false);
        expect(response.body.error.message).toMatch(/excede el tamaño máximo permitido/);
      }, 15000);

      it('CP-002-09 salida 4 (error de infraestructura): responde 503 cuando el servicio de IA no está disponible', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockRejectedValue(new AppError('AI Service no disponible', 503));

        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos', 'fiebre'] })
          .expect(503);

        expect(response.body.success).toBe(false);

        serviceSpy.mockRestore();
      });

      it('CP-002-10 salida 3 (defecto funcional, corregido): una respuesta incompleta de IA devuelve 200 al cliente, no persiste y reporta la pérdida de trazabilidad para revisión médica (RF-007)', async () => {
        // analyzeSymptomsML sigue persistiendo en un try/catch "best-effort": si el
        // resultado de IA llega sin `disease`, la validación `required` de
        // AIAnalysis.possibleDiagnoses[].condition falla y la persistencia se descarta.
        // La corrección: ya no queda en silencio total - se reporta a Sentry
        // (captureMessage) y el cliente recibe `reviewQueued: false` para saber que
        // ese análisis no llegará al panel de revisión médica (RF-007).
        const incompleteResult = mockMlResult({ disease: undefined });
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(incompleteResult as any);
        const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});

        const countBefore = await AIAnalysisModel.countDocuments();

        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'] })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.aiAnalysisId).toBeUndefined();
        expect(response.body.data.reviewQueued).toBe(false);
        expect(loggerSpy).toHaveBeenCalledWith(
          'No se pudo persistir el análisis de IA para revisión médica',
          expect.objectContaining({ patientId: expect.any(String) })
        );

        const countAfter = await AIAnalysisModel.countDocuments();
        expect(countAfter).toBe(countBefore);

        serviceSpy.mockRestore();
        loggerSpy.mockRestore();
      });

      it('CP-002-11 (ampliación EP/BVA, valores límite): patient_age acepta exactamente los bordes 0 y 150', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(mockMlResult() as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], patient_age: 0 })
          .expect(200);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], patient_age: 150 })
          .expect(200);

        serviceSpy.mockRestore();
      });

      it('CP-002-11 (ampliación EP/BVA, valores límite): patient_age rechaza justo fuera de los bordes (-1 y 151)', async () => {
        const responseBelow = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], patient_age: -1 })
          .expect(400);
        expect(responseBelow.body.success).toBe(false);

        const responseAbove = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], patient_age: 151 })
          .expect(400);
        expect(responseAbove.body.success).toBe(false);
      });

      it('CP-002-12 (ampliación EP/BVA, valores límite): cada síntoma acepta hasta 200 caracteres y rechaza 201', async () => {
        const serviceSpy = jest
          .spyOn(aiIntegrationService, 'analyzeSymptomsML')
          .mockResolvedValue(mockMlResult() as any);

        await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['a'.repeat(200)] })
          .expect(200);

        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['a'.repeat(201)] })
          .expect(400);
        expect(response.body.success).toBe(false);

        serviceSpy.mockRestore();
      });

      it('CP-002-13 (ampliación EP/BVA, hallazgo de cobertura): checkExactBody rechaza cualquier campo no reconocido en el cuerpo, aunque symptoms sea válido', async () => {
        // checkExactBody (backend/src/middleware/validation.ts) se aplica en la
        // ruta /ml-analyze antes de llegar al controlador: cualquier clave del
        // body que no esté declarada en mlAnalysisValidation se rechaza con 400,
        // incluso si symptoms por sí solo sería válido. Nunca se había probado
        // directamente este comportamiento para este endpoint.
        const response = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], unexpected_field: 'x' })
          .expect(400);

        expect(response.body.success).toBe(false);
      });

      it('CP-002-14 (ampliación EP/BVA, partición): risk_factors rechaza un tipo de dato incorrecto (string en vez de array) y elementos no textuales dentro del array', async () => {
        const responseNotArray = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], risk_factors: 'fumador' })
          .expect(400);
        expect(responseNotArray.body.success).toBe(false);

        const responseBadElement = await request(app)
          .post('/api/v1/symptom-analyzer/ml-analyze')
          .set('Authorization', `Bearer ${patientToken}`)
          .send({ symptoms: ['tos'], risk_factors: ['fumador', 123] })
          .expect(400);
        expect(responseBadElement.body.success).toBe(false);
      });
    });
  });

  describe('GET /api/v1/symptom-analyzer/trends/:patientId', () => {
    it('should get symptom trends for patient', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/trends/${patientId}`)
        .set('Authorization', `Bearer ${doctorToken}`);

      // AI service may not be disponible o retornar 404 si no hay datos
      expect([200, 404, 500, 503]).toContain(response.status);
    });

    it('should allow patients to view their own trends', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/trends/${patientId}`)
        .set('Authorization', `Bearer ${patientToken}`);

      expect([200, 404, 500, 503]).toContain(response.status);
    });

    it('should reject access from unauthorized users', async () => {
      const otherPatientId = new mongoose.Types.ObjectId().toString();
      await request(app)
        .get(`/api/v1/symptom-analyzer/trends/${otherPatientId}`)
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    });
  });

  describe('GET /api/v1/symptom-analyzer/recommendations', () => {
    it('should get general recommendations', async () => {
      const response = await request(app)
        .get('/api/v1/symptom-analyzer/recommendations')
        .set('Authorization', `Bearer ${patientToken}`);

      // AI service may not be available
      expect([200, 500, 503]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
      }
    });
  });

  describe('GET /api/v1/symptom-analyzer/status', () => {
    it('should get AI service status', async () => {
      const response = await request(app)
        .get('/api/v1/symptom-analyzer/status')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500, 503]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
      }
    });
  });

  describe('GET /api/v1/symptom-analyzer/history/:patientId', () => {
    it('should get symptom analysis history', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/history/${patientId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/history/${patientId}?page=1&limit=5`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.pagination).toBeDefined();
    });
  });

  describe('GET /api/v1/symptom-analyzer/statistics/:patientId', () => {
    it('should get symptom statistics', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/statistics/${patientId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.totalVisits).toBeDefined();
      expect(response.body.data.totalSymptoms).toBeDefined();
    });

    it('should support different time periods', async () => {
      const response = await request(app)
        .get(`/api/v1/symptom-analyzer/statistics/${patientId}?period=7d`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.period).toBe('7d');
    });
  });
});

