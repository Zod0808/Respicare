import { healthCenterService } from '../../../src/services/healthCenterService';
import { AppError } from '../../../src/utils/AppError';

jest.mock('../../../src/models/HealthCenter', () => ({
  __esModule: true,
  default: {
    findNearby: jest.fn(),
  },
}));

const HealthCenterModel = require('../../../src/models/HealthCenter').default;

const buildCenterResult = (overrides: Partial<any> = {}) => ({
  center: {
    _id: 'center-1',
    name: 'Hospital de Prueba',
    type: 'hospital',
    address: 'Av. Siempre Viva 123',
    district: 'Tacna',
    phone: '(052) 411000',
    hasEmergencyServices: true,
    hasRespiratoryCare: true,
    location: { type: 'Point', coordinates: [-70.2444, -18.0114] },
  },
  distanceMeters: 1234,
  ...overrides,
});

describe('HealthCenterService', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('rechaza coordenadas faltantes o no numéricas', async () => {
    await expect(
      healthCenterService.findNearby({ latitude: NaN, longitude: -70.24 })
    ).rejects.toThrow(AppError);
  });

  it('rechaza latitude fuera de rango', async () => {
    await expect(
      healthCenterService.findNearby({ latitude: 95, longitude: -70.24 })
    ).rejects.toThrow(AppError);
  });

  it('rechaza longitude fuera de rango', async () => {
    await expect(
      healthCenterService.findNearby({ latitude: -18.01, longitude: -200 })
    ).rejects.toThrow(AppError);
  });

  it('convierte maxDistanceKm a metros al consultar el modelo', async () => {
    HealthCenterModel.findNearby.mockResolvedValue([buildCenterResult()]);

    await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
      maxDistanceKm: 10,
    });

    expect(HealthCenterModel.findNearby).toHaveBeenCalledWith(
      -70.2444,
      -18.0114,
      10000,
      { type: undefined, respiratoryOnly: undefined, limit: undefined }
    );
  });

  it('CP-012-01 salida 4 (error de infraestructura): si falla la consulta geoespacial, el error se propaga en vez de devolverse como una lista vacía/sin ordenar', async () => {
    HealthCenterModel.findNearby.mockRejectedValue(
      new Error('MongoServerError: $geoNear operation timed out')
    );

    await expect(
      healthCenterService.findNearby({ latitude: -18.0114, longitude: -70.2444 })
    ).rejects.toThrow('MongoServerError: $geoNear operation timed out');
  });

  it('mapea los resultados a la forma esperada por el cliente', async () => {
    HealthCenterModel.findNearby.mockResolvedValue([buildCenterResult()]);

    const results = await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
    });

    expect(results).toEqual([
      {
        id: 'center-1',
        name: 'Hospital de Prueba',
        type: 'hospital',
        address: 'Av. Siempre Viva 123',
        district: 'Tacna',
        phone: '(052) 411000',
        hasEmergencyServices: true,
        hasRespiratoryCare: true,
        location: { latitude: -18.0114, longitude: -70.2444 },
        distanceKm: 1.23,
      },
    ]);
  });

  it('CP-012-03 (valor por defecto): usa 5km cuando no se especifica maxDistanceKm', async () => {
    HealthCenterModel.findNearby.mockResolvedValue([]);

    await healthCenterService.findNearby({ latitude: -18.0114, longitude: -70.2444 });

    expect(HealthCenterModel.findNearby).toHaveBeenCalledWith(
      -70.2444,
      -18.0114,
      5000,
      { type: undefined, respiratoryOnly: undefined, limit: undefined }
    );
  });

  it('CP-012-03 (hallazgo real, ampliación EP/BVA): maxDistanceKm=0 no se rechaza — el servicio lo satura a un piso de 0.1km (100m) en vez de lanzar un error de validación', async () => {
    // La ruta (healthCenterRoutes.ts) valida maxDistanceKm con isFloat({min:0.1}),
    // pero el propio servicio tiene una segunda defensa independiente
    // (`Math.max(maxDistanceKm, 0.1)`) que nunca se ejercita si solo se llega
    // por la ruta: llamando al servicio directamente (como lo haría cualquier
    // otro consumidor interno que no pase por esa validación), un valor de 0
    // o negativo no lanza AppError — se satura silenciosamente a 100m.
    HealthCenterModel.findNearby.mockResolvedValue([]);

    await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
      maxDistanceKm: 0,
    });

    expect(HealthCenterModel.findNearby).toHaveBeenCalledWith(
      -70.2444,
      -18.0114,
      100,
      { type: undefined, respiratoryOnly: undefined, limit: undefined }
    );
  });

  it('CP-012-03 (valor límite): maxDistanceKm negativo también se satura al piso de 0.1km en vez de rechazarse', async () => {
    HealthCenterModel.findNearby.mockResolvedValue([]);

    await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
      maxDistanceKm: -50,
    });

    expect(HealthCenterModel.findNearby).toHaveBeenCalledWith(
      -70.2444,
      -18.0114,
      100,
      { type: undefined, respiratoryOnly: undefined, limit: undefined }
    );
  });

  it('CP-012-03 (partición de filtros): type, respiratoryOnly y limit se propagan juntos al modelo', async () => {
    HealthCenterModel.findNearby.mockResolvedValue([]);

    await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
      type: 'hospital',
      respiratoryOnly: true,
      limit: 5,
    });

    expect(HealthCenterModel.findNearby).toHaveBeenCalledWith(
      -70.2444,
      -18.0114,
      5000,
      { type: 'hospital', respiratoryOnly: true, limit: 5 }
    );
  });

  it('CP-012-04 (hallazgo real, ampliación EP/BVA): distanceKm pierde precisión de redondeo en un valor límite por error de coma flotante', async () => {
    // Math.round((1005/1000)*100)/100 debería dar 1.01 (redondeo half-up de
    // 1.005), pero 1005/1000*100 produce 100.49999999999999 en IEEE 754 (no
    // 100.5 exacto), por lo que Math.round lo trunca a 100 → distanceKm=1 en
    // vez de 1.01. Es un defecto real y reproducible en la fórmula de
    // redondeo usada por el servicio, no un error de la prueba.
    HealthCenterModel.findNearby.mockResolvedValue([
      buildCenterResult({ distanceMeters: 1005 }),
    ]);

    const results = await healthCenterService.findNearby({
      latitude: -18.0114,
      longitude: -70.2444,
    });

    expect(results[0].distanceKm).toBe(1);
    expect(results[0].distanceKm).not.toBe(1.01);
  });
});
