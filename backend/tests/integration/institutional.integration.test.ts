/**
 * Integration tests for the institutional interoperability API (Sprint 13)
 * Consumed by MINSA/DIRESA Tacna and SINADEF via API key (X-API-Key header).
 */

import request from 'supertest';
import app from '../../src/index';
import { testUtils } from '../setup';
import InstitutionalApiClient, { InstitutionalApiScope } from '../../src/models/InstitutionalApiClient';
import InstitutionalAuditLog from '../../src/models/InstitutionalAuditLog';
import UserModel from '../../src/models/User';
import AlertModel from '../../src/models/Alert';
import HealthCenterModel from '../../src/models/HealthCenter';
import { logger } from '../../src/utils/logger';

describe('Institutional API Integration', () => {
  const createClient = async (scopes: InstitutionalApiScope[]) => {
    const { key, keyPrefix } = InstitutionalApiClient.generateKey();
    const keyHash = await InstitutionalApiClient.hashKey(key);
    await InstitutionalApiClient.create({
      name: 'MINSA DIRESA Tacna',
      keyPrefix,
      keyHash,
      scopes,
      isActive: true,
    });
    return key;
  };

  beforeEach(async () => {
    await testUtils.cleanTestData();
  });

  describe('Autenticación por API key', () => {
    it('retorna 401 sin header X-API-Key', async () => {
      await request(app).get('/api/v1/institutional/epidemiological-export').expect(401);
    });

    it('retorna 401 con una API key inválida', async () => {
      await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .set('X-API-Key', 'rcinst_no-existe-0000000000000000000000000000000000000000000000000000')
        .expect(401);
    });

    it('retorna 401 cuando el cliente está inactivo', async () => {
      const { key, keyPrefix } = InstitutionalApiClient.generateKey();
      const keyHash = await InstitutionalApiClient.hashKey(key);
      await InstitutionalApiClient.create({
        name: 'Cliente inactivo',
        keyPrefix,
        keyHash,
        scopes: ['epidemiological:read'],
        isActive: false,
      });

      await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .set('X-API-Key', key)
        .expect(401);
    });

    it('retorna 403 cuando el cliente no tiene el scope requerido', async () => {
      const key = await createClient(['alerts:write']);

      await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .set('X-API-Key', key)
        .expect(403);
    });
  });

  describe('Rate limiting institucional (institutionalRateLimiter)', () => {
    it('CP-013-01 salida 2 (borde/límite): admite exactamente las 100 solicitudes de la ventana y rechaza la 101 con 429, sin bloquear por error la última solicitud válida del periodo', async () => {
      const key = await createClient(['epidemiological:read']);

      for (let i = 1; i <= 100; i += 1) {
        await request(app)
          .get('/api/v1/institutional/epidemiological-export')
          .set('X-API-Key', key)
          .expect(200);
      }

      const response = await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .set('X-API-Key', key)
        .expect(429);

      expect(response.body.success).toBe(false);
    }, 60000);
  });

  describe('GET /api/v1/institutional/epidemiological-export', () => {
    it('retorna la exportación epidemiológica agregada con scope válido', async () => {
      const key = await createClient(['epidemiological:read']);

      const response = await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .set('X-API-Key', key)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(
        expect.objectContaining({
          source: 'RespiCare',
          coverage: 'Tacna',
          districtTrends: expect.any(Array),
          outbreakAlerts: expect.any(Array),
        })
      );
    });

    it('CP-013-03 (valores límite): days=0 y days=-5 no son rechazados — getEpidemiologicalExport los trata como falsy/≤0 y recurre silenciosamente al valor por defecto de 30 días', async () => {
      const key = await createClient(['epidemiological:read']);

      const zeroResponse = await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .query({ days: 0 })
        .set('X-API-Key', key)
        .expect(200);
      expect(zeroResponse.body.data.periodDays).toBe(30);

      const negativeResponse = await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .query({ days: -5 })
        .set('X-API-Key', key)
        .expect(200);
      expect(negativeResponse.body.data.periodDays).toBe(30);
    });

    it('CP-013-03 (valor válido): days=15 sí se respeta y queda reflejado en periodDays', async () => {
      const key = await createClient(['epidemiological:read']);

      const response = await request(app)
        .get('/api/v1/institutional/epidemiological-export')
        .query({ days: 15 })
        .set('X-API-Key', key)
        .expect(200);

      expect(response.body.data.periodDays).toBe(15);
    });
  });

  describe('POST /api/v1/institutional/health-centers/sync', () => {
    it('crea centros de salud nuevos con scope válido', async () => {
      const key = await createClient(['health-centers:write']);

      const response = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({
          centers: [
            {
              name: 'Posta Médica de Prueba',
              type: 'posta_medica',
              address: 'Calle Falsa 123',
              district: 'Tacna',
              latitude: -18.0114,
              longitude: -70.2444,
            },
          ],
        })
        .expect(200);

      expect(response.body.data).toEqual(
        expect.objectContaining({ created: 1, updated: 0, errors: [] })
      );
    });

    it('CP-013-04 (partición inválida, hallazgo real): un type fuera del enum rechaza el lote COMPLETO con 400 en la capa Joi (healthCenterSchema), a diferencia de un campo obligatorio ausente (name/address/district), que sí es tolerado por Joi y reportado como error por registro en el servicio — un centro válido en el mismo lote nunca llega a crearse', async () => {
      const key = await createClient(['health-centers:write']);

      const response = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({
          centers: [
            {
              name: 'Centro Con Tipo Inválido',
              type: 'clinica_privada_no_registrada',
              address: 'Calle X 1',
              district: 'Tacna',
              latitude: -18.0,
              longitude: -70.24,
            },
            {
              name: 'Centro Válido 2',
              type: 'hospital',
              address: 'Av. Y 2',
              district: 'Tacna',
              latitude: -18.01,
              longitude: -70.24,
            },
          ],
        })
        .expect(400);

      expect(response.body.success).toBe(false);

      const stored = await HealthCenterModel.findOne({ name: 'Centro Válido 2' });
      expect(stored).toBeNull();
    });

    it('CP-013-05 (regla de negocio — upsert): sincronizar el mismo centro (name+district) dos veces actualiza en vez de duplicar', async () => {
      const key = await createClient(['health-centers:write']);
      const center = {
        name: 'Centro Idempotente',
        type: 'posta_medica',
        address: 'Dirección original',
        district: 'Tacna',
        latitude: -18.01,
        longitude: -70.24,
      };

      const first = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({ centers: [center] })
        .expect(200);
      expect(first.body.data).toEqual(expect.objectContaining({ created: 1, updated: 0 }));

      const second = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({ centers: [{ ...center, address: 'Dirección actualizada' }] })
        .expect(200);
      expect(second.body.data).toEqual(expect.objectContaining({ created: 0, updated: 1 }));

      const stored = await HealthCenterModel.findOne({ name: center.name, district: center.district });
      expect(stored?.address).toBe('Dirección actualizada');
    });

    it('reporta errores por registro sin bloquear el lote', async () => {
      const key = await createClient(['health-centers:write']);

      const response = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({
          centers: [
            { name: 'Incompleto' },
            {
              name: 'Centro Válido',
              type: 'centro_salud',
              address: 'Av. Siempre Viva 742',
              district: 'Tacna',
              latitude: -18.01,
              longitude: -70.24,
            },
          ],
        })
        .expect(200);

      expect(response.body.data.created).toBe(1);
      expect(response.body.data.errors).toHaveLength(1);
    });

    it('retorna 400 cuando "centers" está vacío', async () => {
      const key = await createClient(['health-centers:write']);

      await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({ centers: [] })
        .expect(400);
    });

    it('CP-013-01 salida 4 (hallazgo): si falla el registro de auditoría tras una sincronización exitosa, la respuesta ya fue 200 y los datos ya quedaron persistidos — el fallo de auditoría solo se registra en logs, nunca revierte ni bloquea la sincronización', async () => {
      const key = await createClient(['health-centers:write']);
      const auditCreateSpy = jest
        .spyOn(InstitutionalAuditLog, 'create')
        .mockRejectedValueOnce(new Error('Mongo write timeout') as never);
      const loggerErrorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined as any);

      const response = await request(app)
        .post('/api/v1/institutional/health-centers/sync')
        .set('X-API-Key', key)
        .send({
          centers: [
            {
              name: 'Centro Sincronizado Pese a Falla de Auditoría',
              type: 'centro_salud',
              address: 'Av. Siempre Viva 742',
              district: 'Tacna',
              latitude: -18.01,
              longitude: -70.24,
            },
          ],
        })
        .expect(200);

      expect(response.body.data).toEqual(expect.objectContaining({ created: 1 }));

      const persisted = await HealthCenterModel.findOne({
        name: 'Centro Sincronizado Pese a Falla de Auditoría',
      });
      expect(persisted).not.toBeNull();

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(loggerErrorSpy).toHaveBeenCalledWith(
        'No se pudo escribir el log de auditoría institucional',
        expect.objectContaining({ error: 'Mongo write timeout' })
      );

      auditCreateSpy.mockRestore();
      loggerErrorSpy.mockRestore();
    });
  });

  describe('POST /api/v1/institutional/alerts', () => {
    it('distribuye la alerta a doctores y admins activos', async () => {
      const key = await createClient(['alerts:write']);

      await UserModel.create({
        name: 'Dr. Activo',
        email: 'doctor.activo@example.com',
        password: 'Password123!',
        role: 'doctor',
        isActive: true,
      });
      await UserModel.create({
        name: 'Admin Inactivo',
        email: 'admin.inactivo@example.com',
        password: 'Password123!',
        role: 'admin',
        isActive: false,
      });

      const response = await request(app)
        .post('/api/v1/institutional/alerts')
        .set('X-API-Key', key)
        .send({
          title: 'Brote respiratorio regional',
          message: 'Aumento de casos de IRA en Tacna según vigilancia epidemiológica MINSA',
          priority: 'high',
          district: 'Tacna',
        })
        .expect(201);

      expect(response.body.data).toEqual(expect.objectContaining({ distributedTo: 1 }));

      const alerts = await AlertModel.find({ category: 'health_authority' });
      expect(alerts).toHaveLength(1);
      expect(alerts[0].trigger?.source).toBe('external_health_authority');
    });

    it('retorna 400 cuando falta title o message', async () => {
      const key = await createClient(['alerts:write']);

      await request(app)
        .post('/api/v1/institutional/alerts')
        .set('X-API-Key', key)
        .send({ title: 'Solo título' })
        .expect(400);
    });
  });
});
