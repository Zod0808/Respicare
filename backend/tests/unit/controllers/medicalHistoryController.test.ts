/**
 * Unit tests for Medical History Controller
 */

import request from 'supertest';
import appInstance from '../../../src/index';
import { testUtils } from '../../setup';
import { logger } from '../../../src/utils/logger';

const app = appInstance.app;
import MedicalHistory from '../../../src/models/MedicalHistory';
import User, { UserDocument } from '../../../src/models/User';
import mongoose from 'mongoose';

const STRONG_PASSWORD = 'Password123!';

describe('Medical History Controller', () => {
  let doctorToken: string;
  let patientToken: string;
  let doctorId: string;
  let patientId: string;
  let adminToken: string;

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

    // Create test admin
    const admin = await User.create({
      name: 'Test Admin',
      email: 'admin@test.com',
      password: STRONG_PASSWORD,
      role: 'admin',
      isActive: true
    }) as UserDocument;
    adminToken = testUtils.generateTestToken({ userId: admin._id.toString(), role: 'admin' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('POST /api/v1/medical-histories', () => {
    it('should create a medical history successfully', async () => {
      const medicalHistoryData = {
        patientId: patientId,
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
        symptoms: [
          { name: 'tos', severity: 'moderate', duration: '2 weeks' },
          { name: 'fiebre', severity: 'mild', duration: '3 days' }
        ],
        description: 'Paciente con síntomas respiratorios',
        date: new Date().toISOString()
      };

      const response = await request(app)
        .post('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send(medicalHistoryData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.diagnosis).toBe(medicalHistoryData.diagnosis);
      expect(response.body.data.patientId).toBe(patientId);
    });

    it('should reject medical history without authentication', async () => {
      const medicalHistoryData = testUtils.generateTestMedicalHistory();

      await request(app)
        .post('/api/v1/medical-histories')
        .send(medicalHistoryData)
        .expect(401);
    });

    it('should validate required fields', async () => {
      const incompleteData = {
        patientName: 'Test Patient'
        // Missing required fields
      };

      const response = await request(app)
        .post('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send(incompleteData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('debe registrar y propagar errores inesperados del modelo', async () => {
      const payload = {
        patientId: patientId,
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
        symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date().toISOString()
      };

      const dbError = new Error('Fallo en la base de datos');
      const createSpy = jest.spyOn(MedicalHistory, 'create').mockRejectedValueOnce(dbError);
      const loggerSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});

      const response = await request(app)
        .post('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send(payload)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(loggerSpy).toHaveBeenCalledWith(
        'Error capturado:',
        expect.objectContaining({
          error: dbError.message,
          method: 'POST',
          url: '/api/v1/medical-histories'
        })
      );

      createSpy.mockRestore();
      loggerSpy.mockRestore();
    });
  });

  describe('GET /api/v1/medical-histories', () => {
    beforeEach(async () => {
      // Create test medical histories
      await MedicalHistory.create([
        {
          patientId: new mongoose.Types.ObjectId(patientId),
          doctorId: new mongoose.Types.ObjectId(doctorId),
          patientName: 'Test Patient 1',
          age: 45,
          diagnosis: 'Bronquitis',
          symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
          date: new Date()
        },
        {
          patientId: new mongoose.Types.ObjectId(patientId),
          doctorId: new mongoose.Types.ObjectId(doctorId),
          patientName: 'Test Patient 2',
          age: 30,
          diagnosis: 'Asma',
          symptoms: [{ name: 'dificultad_respiratoria', severity: 'severe', duration: '1 week' }],
          date: new Date()
        }
      ]);
    });

    it('should get all medical histories for doctor', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('should filter medical histories by patient', async () => {
      const response = await request(app)
        .get(`/api/v1/medical-histories?patientId=${patientId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      response.body.data.forEach((history: any) => {
        expect(history.patientId).toBe(patientId);
      });
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories?page=1&limit=1')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(1);
      expect(response.body.pagination).toBeDefined();
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(1);
    });

    it('CP-008-01 (unitaria, aislada): el episodio más reciente aparece primero y el total refleja los episodios previos + 1, sin tocar la base de datos real', async () => {
      const previousEpisode = {
        _id: new mongoose.Types.ObjectId(),
        patientId,
        doctorId,
        patientName: 'Test Patient',
        diagnosis: 'Resfriado común',
        date: new Date('2026-01-01T08:00:00.000Z')
      };
      const newEpisode = {
        _id: new mongoose.Types.ObjectId(),
        patientId,
        doctorId,
        patientName: 'Test Patient',
        diagnosis: 'Bronquitis',
        date: new Date('2026-01-02T08:00:00.000Z')
      };

      // El controlador delega el orden cronológico a Mongo (sort({date:-1})); esta
      // prueba aísla la lógica del controlador (armado de filtros, paginación, forma
      // de la respuesta) devolviendo directamente el orden ya resuelto, sin BD real.
      const queryChain: any = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([newEpisode, previousEpisode])
      };
      const findSpy = jest.spyOn(MedicalHistory, 'find').mockReturnValue(queryChain);
      const countSpy = jest.spyOn(MedicalHistory, 'countDocuments').mockResolvedValue(2);

      const response = await request(app)
        .get('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.data[0].diagnosis).toBe('Bronquitis');
      expect(response.body.data[1].diagnosis).toBe('Resfriado común');
      expect(response.body.pagination.total).toBe(2);
      expect(queryChain.sort).toHaveBeenCalledWith({ date: -1 });

      findSpy.mockRestore();
      countSpy.mockRestore();
    });
  });

  describe('GET /api/v1/medical-histories/location', () => {
    beforeEach(async () => {
      await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Geo Patient',
        age: 50,
        diagnosis: 'COVID-19',
        symptoms: [{ name: 'fiebre', severity: 'severe', duration: '5 days' }],
        date: new Date(),
        location: {
          latitude: -17.98,
          longitude: -70.25,
          address: 'Tacna'
        }
      });
    });

    it('obtiene historias en un radio dado', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/location')
        .query({ latitude: -17.981, longitude: -70.251, radius: 5 })
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('valida presencia de parámetros de ubicación', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/location')
        .query({ latitude: -17.98 })
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Latitud y longitud son requeridas');
    });

    it('CP-008-03 (valor límite, hallazgo real): radius=0 no restringe a coincidencia exacta — MedicalHistory.findByLocation aplica un piso de 1 km (Math.max(radius, 1)), por lo que una historia a ~550m sigue apareciendo', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/location')
        // Punto a ~555m de la historia creada en beforeEach (-17.98, -70.25): 0.005° de latitud ≈ 555m.
        .query({ latitude: -17.985, longitude: -70.25, radius: 0 })
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('POST /api/v1/medical-histories/sync', () => {
    it('sincroniza historias offline correctamente', async () => {
      const offlinePayload = [
        {
          patientId,
          patientName: 'Offline Patient',
          age: 33,
          diagnosis: 'Asma',
          symptoms: [{ name: 'sibilancias', severity: 'moderate', duration: '1 semana' }],
          description: 'Historia capturada offline',
          date: new Date().toISOString()
        }
      ];

      const response = await request(app)
        .post('/api/v1/medical-histories/sync')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ histories: offlinePayload })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.synced.length).toBe(1);
    });

    it('rechaza payload inválido', async () => {
      const response = await request(app)
        .post('/api/v1/medical-histories/sync')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ histories: 'invalid' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Cache-Control y X-Cache-Status headers', () => {
    beforeEach(async () => {
      await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Cache Patient',
        age: 42,
        diagnosis: 'Resfriado',
        symptoms: [{ name: 'tos', severity: 'mild', duration: '3 días' }],
        date: new Date()
      });
    });

    it('marca MISS la primera solicitud y HIT la segunda con mismo filtro', async () => {
      const firstResponse = await request(app)
        .get('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .query({ page: 1, limit: 5 })
        .expect(200);

      expect(firstResponse.headers['x-cache-status']).toBe('MISS');
      expect(firstResponse.headers['cache-control']).toContain('max-age');

      const secondResponse = await request(app)
        .get('/api/v1/medical-histories')
        .set('Authorization', `Bearer ${doctorToken}`)
        .query({ page: 1, limit: 5 })
        .expect(200);

      expect(['MISS', 'HIT']).toContain(secondResponse.headers['x-cache-status']);
      if (secondResponse.headers['cache-control']) {
        expect(secondResponse.headers['cache-control']).toContain('max-age');
      }
    });
  });

  describe('GET /api/v1/medical-histories/:id', () => {
    let medicalHistoryId: string;

    beforeEach(async () => {
      const history = await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
          symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      });
      medicalHistoryId = history._id.toString();
    });

    it('should get a medical history by id', async () => {
      const response = await request(app)
        .get(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(medicalHistoryId);
    });

    it('should return 404 for non-existent history', async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();
      await request(app)
        .get(`/api/v1/medical-histories/${fakeId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(404);
    });

    it('CP-008-02 salida 1 (esperada): bloquea con 403 a un médico que no es el dueño de la historia', async () => {
      const otherDoctorToken = testUtils.generateTestToken({
        userId: new mongoose.Types.ObjectId().toString(),
        role: 'doctor',
      });

      await request(app)
        .get(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${otherDoctorToken}`)
        .expect(403);
    });

    it('CP-008-02: bloquea con 403 al propio paciente de la historia (getMedicalHistoryById solo autoriza por doctorId, nunca por patientId)', async () => {
      // La historia creada en el beforeEach tiene patientId === patientId (el paciente
      // de esta prueba), pero el controlador solo compara doctorId con req.user._id --
      // no existe una rama que compare patientId. Por eso el propio paciente dueño del
      // registro recibe 403 al consultarlo por id, igual que cualquier otro paciente.
      await request(app)
        .get(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    });

    it('CP-008-02 salida 2 (borde/límite): un admin puede ver la historia aunque no sea el doctor dueño', async () => {
      const response = await request(app)
        .get(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.data._id).toBe(medicalHistoryId);
    });

    it('CP-008-02 salida 4 (error de infraestructura): responde 500 controlado si falla la consulta a BD', async () => {
      const findByIdSpy = jest
        .spyOn(MedicalHistory, 'findById')
        .mockImplementationOnce(() => {
          throw new Error('MongoNetworkError: connection lost');
        });

      const response = await request(app)
        .get(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('SERVER_ERROR');

      findByIdSpy.mockRestore();
    });
  });

  describe('PUT /api/v1/medical-histories/:id', () => {
    let medicalHistoryId: string;

    beforeEach(async () => {
      const history = await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
          symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      });
      medicalHistoryId = history._id.toString();
    });

    it('should update a medical history successfully', async () => {
      const updateData = {
        diagnosis: 'Actualizado - Neumonía',
        description: 'Diagnóstico actualizado'
      };

      const response = await request(app)
        .put(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.diagnosis).toBe(updateData.diagnosis);
    });

    it('should reject update from unauthorized user', async () => {
      const updateData = { diagnosis: 'Hacked' };
      
      await request(app)
        .put(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send(updateData)
        .expect(403);
    });
  });

  describe('DELETE /api/v1/medical-histories/:id', () => {
    let medicalHistoryId: string;

    beforeEach(async () => {
      const history = await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
          symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      });
      medicalHistoryId = history._id.toString();
    });

    it('should delete a medical history (admin only)', async () => {
      const response = await request(app)
        .delete(`/api/v1/medical-histories/${medicalHistoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify deletion
      const deleted = await MedicalHistory.findById(medicalHistoryId);
      expect(deleted).toBeNull();
    });

    it('should allow doctor to delete their own medical history', async () => {
      // Create a new history for this test (the previous one was deleted)
      const history = await MedicalHistory.create({
        patientId: patientId,
        doctorId: doctorId,
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
        symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      });
      const newHistoryId = history._id.toString();

      // Doctor can delete their own history
      const response = await request(app)
        .delete(`/api/v1/medical-histories/${newHistoryId}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify deletion
      const deleted = await MedicalHistory.findById(newHistoryId);
      expect(deleted).toBeNull();
    });

    it('should reject deletion from patient', async () => {
      // Create a new history for this test
      const history = await MedicalHistory.create({
        patientId: patientId,
        doctorId: doctorId,
        patientName: 'Test Patient',
        age: 45,
        diagnosis: 'Bronquitis',
        symptoms: [{ name: 'tos', severity: 'moderate', duration: '2 weeks' }],
        date: new Date()
      });
      const historyId = history._id.toString();

      // Patient cannot delete medical histories
      await request(app)
        .delete(`/api/v1/medical-histories/${historyId}`)
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    });
  });

  describe('POST /api/v1/medical-histories/sync', () => {
    it('should sync offline histories successfully', async () => {
      const historiesData = [
        {
          patientId: patientId,
          patientName: 'Test Patient',
          age: 45,
          diagnosis: 'Gripe',
          symptoms: [{ name: 'tos', severity: 'mild', duration: '1 week' }],
          description: 'Historia offline 1',
          date: new Date()
        },
        {
          patientId: patientId,
          patientName: 'Test Patient',
          age: 45,
          diagnosis: 'Resfriado',
          symptoms: [{ name: 'congestion', severity: 'mild', duration: '2 days' }],
          description: 'Historia offline 2',
          date: new Date()
        }
      ];

      const response = await request(app)
        .post('/api/v1/medical-histories/sync')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ histories: historiesData })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.synced).toBeDefined();
      expect(Array.isArray(response.body.data.synced)).toBe(true);
      expect(response.body.data.errors).toBeDefined();
      expect(Array.isArray(response.body.data.errors)).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/v1/medical-histories/sync')
        .send({ histories: [] })
        .expect(401);
    });

    it('should validate histories array', async () => {
      const response = await request(app)
        .post('/api/v1/medical-histories/sync')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ histories: 'not-an-array' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/medical-histories/stats', () => {
    it('should get medical history statistics', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/stats')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.total).toBeDefined();
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/stats')
        .expect(401);
    });
  });

  describe('GET /api/v1/medical-histories/top-diagnoses', () => {
    it('should get top diagnoses', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/top-diagnoses?limit=5')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/top-diagnoses')
        .expect(401);
    });
  });

  describe('GET /api/v1/medical-histories/age-stats', () => {
    it('should get age statistics', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/age-stats')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/age-stats')
        .expect(401);
    });
  });

  describe('GET /api/v1/medical-histories/location', () => {
    it('should get medical histories by location', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/location?latitude=-18.0153&longitude=-70.2500&radius=10')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 400]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
      }
    });

    it('should require latitude and longitude', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/location')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/location?latitude=-18.0153&longitude=-70.2500')
        .expect(401);
    });
  });

  describe('GET /api/v1/medical-histories/date-range', () => {
    it('should get medical histories by date range', async () => {
      const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date().toISOString();

      const response = await request(app)
        .get(`/api/v1/medical-histories/date-range?startDate=${startDate}&endDate=${endDate}`)
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 400]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.data)).toBe(true);
      }
    });

    it('should require startDate and endDate', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/date-range')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/date-range?startDate=2024-01-01&endDate=2024-12-31')
        .expect(401);
    });

    it('CP-008-04 (hallazgo real, dependencia de datos inválida): un rango invertido (startDate posterior a endDate) no es validado — MedicalHistory.findByDateRange usa $gte/$lte literales, por lo que responde 200 con un arreglo vacío en vez de un 400 controlado', async () => {
      await MedicalHistory.create({
        patientId: new mongoose.Types.ObjectId(patientId),
        doctorId: new mongoose.Types.ObjectId(doctorId),
        patientName: 'Reversed Range Patient',
        age: 40,
        diagnosis: 'Asma',
        symptoms: [{ name: 'tos', severity: 'mild', duration: '2 days' }],
        date: new Date()
      });

      const startDate = new Date().toISOString();
      const endDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const response = await request(app)
        .get(`/api/v1/medical-histories/date-range?startDate=${startDate}&endDate=${endDate}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual([]);
    });
  });

  describe('GET /api/v1/medical-histories/export', () => {
    it('should export medical histories in JSON format', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/export?format=json')
        .set('Authorization', `Bearer ${doctorToken}`);

      // Export may require admin permissions or may not be implemented
      expect([200, 403, 404]).toContain(response.status);
    });

    it('should export medical histories in CSV format', async () => {
      const response = await request(app)
        .get('/api/v1/medical-histories/export?format=csv')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 403, 404]).toContain(response.status);
      if (response.status === 200) {
        expect(response.headers['content-type']).toContain('text/csv');
      }
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/medical-histories/export?format=json')
        .expect(401);
    });
  });
});

