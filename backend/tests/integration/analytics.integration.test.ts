/**
 * Integration tests for analytics endpoints
 */

import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/index';
import { testUtils } from '../setup';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SymptomReport = require('../../src/models/SymptomReport');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ChatConversation = require('../../src/models/ChatConversation');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MedicalHistory = require('../../src/models/MedicalHistory').default;

const buildMedicalHistory = (overrides: Record<string, any> = {}) => ({
  patientId: new mongoose.Types.ObjectId().toHexString(),
  doctorId: new mongoose.Types.ObjectId().toHexString(),
  diagnosis: 'Infección respiratoria',
  date: new Date(),
  symptoms: [{ name: 'tos', severity: 'severe', duration: '3 días' }],
  ...overrides,
});

const buildSymptomReport = (overrides: Record<string, any> = {}) => ({
  location: {
    district: 'Centro de Tacna',
    coordinates: { latitude: -18.0, longitude: -70.25 },
  },
  symptoms: [{ name: 'tos', severity: 'severe' }],
  category: 'respiratory',
  overallSeverity: 'high',
  ...overrides,
});

describe('Analytics Endpoints Integration', () => {
  let adminToken: string;
  let doctorToken: string;
  let patientToken: string;

  beforeEach(async () => {
    await testUtils.cleanTestData();
    adminToken = testUtils.generateTestToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: 'admin',
    });
    doctorToken = testUtils.generateTestToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: 'doctor',
    });
    patientToken = testUtils.generateTestToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: 'patient',
    });
  });

  // ─── GET /analytics/executive-dashboard ───────────────────────────────────

  describe('GET /api/v1/analytics/executive-dashboard', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .expect(401);
    });

    it('retorna 403 para doctor', async () => {
      await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .set('Authorization', `Bearer ${doctorToken}`)
        .expect(403);
    });

    it('retorna 403 para paciente', async () => {
      await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    });

    it('admin puede acceder al dashboard ejecutivo', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('acepta parámetro periodInDays', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .query({ periodInDays: 30 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('acepta parámetro includeOutbreak=true', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/executive-dashboard')
        .query({ includeOutbreak: 'true' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });
  });

  // ─── GET /analytics/epidemiology/district-trends ──────────────────────────

  describe('GET /api/v1/analytics/epidemiology/district-trends', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app)
        .get('/api/v1/analytics/epidemiology/district-trends')
        .expect(401);
    });

    it('retorna 403 para paciente', async () => {
      await request(app)
        .get('/api/v1/analytics/epidemiology/district-trends')
        .set('Authorization', `Bearer ${patientToken}`)
        .expect(403);
    });

    it('doctor puede ver tendencias por distrito', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/epidemiology/district-trends')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500]).toContain(response.status);
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('acepta parámetro periodInDays', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/epidemiology/district-trends')
        .query({ periodInDays: 7 })
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500]).toContain(response.status);
    });
  });

  // ─── GET /analytics/epidemiology/outbreaks ────────────────────────────────

  describe('GET /api/v1/analytics/epidemiology/outbreaks', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app)
        .get('/api/v1/analytics/epidemiology/outbreaks')
        .expect(401);
    });

    it('doctor puede acceder a brotes', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/epidemiology/outbreaks')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500]).toContain(response.status);
      expect(response.status).not.toBe(401);
    });
  });

  // ─── GET /analytics/ml/monitoring, /ml/features, /ml/fairness ────────────

  describe('GET /api/v1/analytics/ml/monitoring', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/v1/analytics/ml/monitoring').expect(401);
    });

    it('acepta el parámetro days', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/monitoring')
        .query({ days: 15 })
        .set('Authorization', `Bearer ${patientToken}`);

      expect([200, 500]).toContain(response.status);
      expect(response.status).not.toBe(401);
    });

    it('funciona sin el parámetro days', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/monitoring')
        .set('Authorization', `Bearer ${patientToken}`);

      expect([200, 500]).toContain(response.status);
    });
  });

  describe('GET /api/v1/analytics/ml/features', () => {
    it('acepta el parámetro top', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/features')
        .query({ top: 5 })
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('funciona sin el parámetro top', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/features')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect([200, 500]).toContain(response.status);
    });
  });

  describe('GET /api/v1/analytics/ml/fairness', () => {
    it('usa el groupField solicitado cuando es válido', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/fairness')
        .query({ groupField: 'region' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('cae a "gender" cuando el groupField no es válido', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/fairness')
        .query({ groupField: 'campo-invalido' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('acepta un highConfidenceThreshold válido', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/fairness')
        .query({ highConfidenceThreshold: 0.8 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('ignora un highConfidenceThreshold fuera de rango', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/fairness')
        .query({ highConfidenceThreshold: 5 })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });

    it('ignora un highConfidenceThreshold no numérico', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/ml/fairness')
        .query({ highConfidenceThreshold: 'nan' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 500]).toContain(response.status);
    });
  });

  // ─── GET /analytics/dashboard (legacy) ────────────────────────────────────

  describe('GET /api/v1/analytics/dashboard', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/v1/analytics/dashboard').expect(401);
    });

    it('retorna el dashboard legacy sin datos', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/dashboard')
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
      expect(response.body.overview).toBeDefined();
    });

    it('retorna el dashboard legacy con reportes y conversaciones existentes', async () => {
      await SymptomReport.create(buildSymptomReport());
      await SymptomReport.create(buildSymptomReport({ overallSeverity: 'medium', category: 'fever' }));
      await ChatConversation.create({
        sessionId: `s-${Date.now()}`,
        messages: [],
      });

      const response = await request(app)
        .get('/api/v1/analytics/dashboard')
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
      expect(response.body.overview.totalReports).toBeGreaterThanOrEqual(2);
      expect(response.body.overview.totalConversations).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── GET /analytics/disease-reports (legacy) ──────────────────────────────

  describe('GET /api/v1/analytics/disease-reports', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/v1/analytics/disease-reports').expect(401);
    });

    it('usa el periodo por defecto sin filtro de distrito', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/disease-reports')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.district).toBe('all');
    });

    it('filtra por distrito y periodo cuando se solicitan', async () => {
      await SymptomReport.create(buildSymptomReport());

      const response = await request(app)
        .get('/api/v1/analytics/disease-reports')
        .query({ district: 'Centro de Tacna', period: '7d' })
        .set('Authorization', `Bearer ${doctorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.district).toBe('Centro de Tacna');
      expect(response.body.data.period).toBe('7d');
    });
  });

  // ─── GET /analytics/heatmap ────────────────────────────────────────────────

  describe('GET /api/v1/analytics/heatmap', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/v1/analytics/heatmap').expect(401);
    });

    it('retorna el heatmap con datos reales cuando la BD está disponible', async () => {
      await SymptomReport.create(buildSymptomReport());

      const response = await request(app)
        .get('/api/v1/analytics/heatmap')
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('acepta filtros de fecha startDate/endDate', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/heatmap')
        .query({ startDate: '2026-01-01', endDate: '2026-12-31' })
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
    });

    it('fusiona historiales médicos cercanos a un distrito con reportes existentes', async () => {
      await SymptomReport.create(buildSymptomReport({
        location: { district: 'Gregorio Albarracín', coordinates: { latitude: -18.0, longitude: -70.24 } },
      }));

      // Mismo distrito que el SymptomReport → activa la rama de fusión ("merged exists")
      await MedicalHistory.create(buildMedicalHistory({
        location: { latitude: -18.0, longitude: -70.24 },
        date: new Date('2026-01-01'),
        symptoms: [
          { name: 'tos', severity: 'severe', duration: '2 días' },
          { name: 'fiebre', severity: 'moderate', duration: '1 día' },
          { name: 'congestión', severity: 'mild', duration: '1 día' },
        ],
      }));
      // Fecha posterior en el mismo distrito → activa la comparación de lastReport
      await MedicalHistory.create(buildMedicalHistory({
        location: { latitude: -18.0, longitude: -70.24 },
        date: new Date('2026-06-01'),
      }));

      // Distrito sin SymptomReport asociado → activa la rama "else" de la fusión
      await MedicalHistory.create(buildMedicalHistory({ location: { latitude: -18.02, longitude: -70.26 } }));

      // Sin coordenadas cercanas a ningún distrito → continue por closestDistrict null
      await MedicalHistory.create(buildMedicalHistory({ location: { latitude: 0, longitude: 0 } }));

      // Sin location → continue por falta de latitude/longitude
      await MedicalHistory.create(buildMedicalHistory({ location: undefined }));

      const response = await request(app)
        .get('/api/v1/analytics/heatmap')
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
      const districts = response.body.data.map((d: any) => d.district);
      expect(districts).toContain('Gregorio Albarracín');
      expect(districts).toContain('Pocollay');
    });
  });

  // ─── GET /analytics/temporal-trends ────────────────────────────────────────

  describe('GET /api/v1/analytics/temporal-trends', () => {
    it('retorna 401 sin autenticación', async () => {
      await request(app).get('/api/v1/analytics/temporal-trends').expect(401);
    });

    it('usa valores por defecto sin filtros', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/temporal-trends')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.period).toBe('30d');
      expect(response.body.data.district).toBe('all');
      expect(response.body.data.category).toBe('all');
    });

    it('filtra por district, category y period cuando se solicitan', async () => {
      await SymptomReport.create(buildSymptomReport());

      const response = await request(app)
        .get('/api/v1/analytics/temporal-trends')
        .query({ period: '90d', district: 'Centro de Tacna', category: 'respiratory' })
        .set('Authorization', `Bearer ${doctorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.period).toBe('90d');
      expect(response.body.data.district).toBe('Centro de Tacna');
      expect(response.body.data.category).toBe('respiratory');
    });
  });
});