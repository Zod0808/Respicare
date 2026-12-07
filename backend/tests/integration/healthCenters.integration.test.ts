/**
 * Integration tests for health center search endpoint (RF-012)
 */

import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../src/index';
import { testUtils } from '../setup';
import HealthCenterModel from '../../src/models/HealthCenter';

describe('Health Centers Endpoints Integration', () => {
  let authToken: string;

  beforeEach(async () => {
    await testUtils.cleanTestData();

    authToken = testUtils.generateTestToken({
      userId: new mongoose.Types.ObjectId().toHexString(),
      role: 'patient',
    });

    await HealthCenterModel.create([
      {
        name: 'Hospital Cercano',
        type: 'hospital',
        address: 'Av. Bolognesi 1801',
        district: 'Tacna',
        hasEmergencyServices: true,
        hasRespiratoryCare: true,
        location: { type: 'Point', coordinates: [-70.2444, -18.0114] },
      },
      {
        name: 'Posta Lejana',
        type: 'posta_medica',
        address: 'Sector Alto',
        district: 'Alto de la Alianza',
        hasEmergencyServices: false,
        hasRespiratoryCare: false,
        location: { type: 'Point', coordinates: [-70.35, -18.10] },
      },
    ]);
  });

  it('rechaza la petición sin autenticación', async () => {
    await request(app).get('/api/v1/health-centers/nearby?latitude=-18.0114&longitude=-70.2444').expect(401);
  });

  it('rechaza coordenadas faltantes', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it('retorna centros de salud cercanos ordenados por distancia', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby?latitude=-18.0114&longitude=-70.2444&maxDistanceKm=5')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].name).toBe('Hospital Cercano');
    expect(response.body.data[0]).toHaveProperty('distanceKm');
  });

  it('filtra por atención respiratoria', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby?latitude=-18.0114&longitude=-70.2444&maxDistanceKm=50&respiratoryOnly=true')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(response.body.data.every((c: any) => c.hasRespiratoryCare)).toBe(true);
  });

  it('CP-012-01 salida 2 (borde/límite): acepta una coordenada exactamente en el límite válido (lat=90, lng=180) sin confundirla con "fuera de rango"', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby?latitude=90&longitude=180')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('CP-012-02 salida 2 (borde/límite): rechaza con 400 una coordenada apenas fuera del límite válido (lat=90.0001), no solo valores groseramente inválidos', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby?latitude=90.0001&longitude=-70.2444')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });

  it('CP-012-02 salida 4 (error de infraestructura): una coordenada no numérica es interceptada por la validación de entrada (400), nunca provoca un 500 no controlado al intentar parsearla', async () => {
    const response = await request(app)
      .get('/api/v1/health-centers/nearby?latitude=abc&longitude=-70.2444')
      .set('Authorization', `Bearer ${authToken}`)
      .expect(400);

    expect(response.body.success).toBe(false);
  });
});
