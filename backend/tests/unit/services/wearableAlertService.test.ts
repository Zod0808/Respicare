/**
 * CP-014 | Coherencia e integración de vitales de wearables (RF-014)
 * Tipo   : Prueba Unitaria - wearableAlertService
 *
 * Entorno de prueba:
 *   Framework : Jest (mock de Alert model y logger)
 *   Alcance   : wearableAlertService.ts - checkThresholdsAndAlert()
 *
 * Que se verifica:
 *   [1] Particiones y valores límite de heartRate / spO2 / respiratoryRate
 *       contra THRESHOLDS (critical, high, low, criticalLow)
 *   [2] Cooldown de 5 min evita alertas duplicadas para el mismo paciente+métrica+nivel
 *   [3] CP-014-02 salida 4 (hallazgo real, INC-004): si AlertModel.create() falla,
 *       el error se registra en logs pero NO se relanza ni se quita la alerta del
 *       arreglo retornado — la falla de persistencia se traga silenciosamente.
 */

jest.mock('../../../src/models/Alert', () => ({
  __esModule: true,
  default: {
    create: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { checkThresholdsAndAlert } from '../../../src/services/wearableAlertService';
import AlertModel from '../../../src/models/Alert';
import { logger } from '../../../src/utils/logger';

const mockedCreate = AlertModel.create as jest.Mock;

const reading = (overrides: Partial<{ heartRate: number; oxygenSaturation: number; respiratoryRate: number }>) => ({
  timestamp: new Date().toISOString(),
  ...overrides,
});

describe('wearableAlertService.checkThresholdsAndAlert', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreate.mockResolvedValue(undefined);
  });

  describe('heartRate: particiones y valores límite', () => {
    it('CP-014-03-01 (borde): hr = 130 (límite exacto de criticalHigh, comparación ">=") dispara critical', async () => {
      const result = await checkThresholdsAndAlert('p1', reading({ heartRate: 130 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'heartRate' }));
    });

    it('CP-014-03-02 (valores límite): hr = 129 (un punto por debajo del límite crítico) dispara high, no critical', async () => {
      const result = await checkThresholdsAndAlert('p2', reading({ heartRate: 129 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'heartRate' }));
    });

    it('CP-014-03-03 (borde): hr = 100 (límite exacto de "high", comparación estricta ">") NO dispara ninguna alerta', async () => {
      const result = await checkThresholdsAndAlert('p3', reading({ heartRate: 100 }));
      expect(result).toHaveLength(0);
    });

    it('CP-014-03-04 (valores límite): hr = 101 (un punto por encima del límite "high") dispara high', async () => {
      const result = await checkThresholdsAndAlert('p4', reading({ heartRate: 101 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'heartRate' }));
    });

    it('CP-014-03-05 (borde): hr = 40 (límite exacto de criticalLow, comparación "<=") dispara critical', async () => {
      const result = await checkThresholdsAndAlert('p5', reading({ heartRate: 40 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'heartRate' }));
    });

    it('CP-014-03-06 (valores límite): hr = 41 (un punto por encima de criticalLow) dispara high (rango "lowHigh")', async () => {
      const result = await checkThresholdsAndAlert('p6', reading({ heartRate: 41 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'heartRate' }));
    });

    it('CP-014-03-07 (borde): hr = 50 (límite exacto de highLow, comparación estricta "<") NO dispara ninguna alerta', async () => {
      const result = await checkThresholdsAndAlert('p7', reading({ heartRate: 50 }));
      expect(result).toHaveLength(0);
    });

    it('CP-014-03-08 (flujo válido): hr = 75 dentro de rango normal NO dispara alerta', async () => {
      const result = await checkThresholdsAndAlert('p8', reading({ heartRate: 75 }));
      expect(result).toHaveLength(0);
    });
  });

  describe('spO2: particiones y valores límite', () => {
    it('CP-014-04-01 (borde): spo2 = 90 (límite exacto, comparación estricta "<" en critical) cae en "high", no en critical', async () => {
      const result = await checkThresholdsAndAlert('p9', reading({ oxygenSaturation: 90 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'spO2' }));
    });

    it('CP-014-04-02 (valores límite): spo2 = 89 (un punto por debajo del límite) dispara critical', async () => {
      const result = await checkThresholdsAndAlert('p10', reading({ oxygenSaturation: 89 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'spO2' }));
    });

    it('CP-014-04-03 (borde): spo2 = 94 (límite exacto superior, comparación estricta "<") NO dispara alerta', async () => {
      const result = await checkThresholdsAndAlert('p11', reading({ oxygenSaturation: 94 }));
      expect(result).toHaveLength(0);
    });

    it('CP-014-04-04 (valores límite): spo2 = 93 (un punto por debajo del límite superior) dispara high', async () => {
      const result = await checkThresholdsAndAlert('p12', reading({ oxygenSaturation: 93 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'spO2' }));
    });
  });

  describe('respiratoryRate: particiones y valores límite', () => {
    it('CP-014-05-01 (borde): rr = 30 (límite exacto de criticalHigh, comparación ">=") dispara critical', async () => {
      const result = await checkThresholdsAndAlert('p13', reading({ respiratoryRate: 30 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'respiratoryRate' }));
    });

    it('CP-014-05-02 (valores límite): rr = 29 (un punto por debajo del límite crítico) dispara high', async () => {
      const result = await checkThresholdsAndAlert('p14', reading({ respiratoryRate: 29 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'respiratoryRate' }));
    });

    it('CP-014-05-03 (borde): rr = 25 (límite exacto de "high", comparación ">=") dispara high', async () => {
      const result = await checkThresholdsAndAlert('p15', reading({ respiratoryRate: 25 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'respiratoryRate' }));
    });

    it('CP-014-05-04 (borde): rr = 24 (un punto por debajo del límite "high") NO dispara ninguna alerta', async () => {
      const result = await checkThresholdsAndAlert('p16', reading({ respiratoryRate: 24 }));
      expect(result).toHaveLength(0);
    });

    it('CP-014-05-05 (borde): rr = 10 (límite exacto de criticalLow, comparación "<=") dispara critical', async () => {
      const result = await checkThresholdsAndAlert('p17', reading({ respiratoryRate: 10 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'respiratoryRate' }));
    });

    it('CP-014-05-06 (borde): rr = 12 (límite exacto de highLow, comparación "<=") dispara high', async () => {
      const result = await checkThresholdsAndAlert('p18', reading({ respiratoryRate: 12 }));
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'high', metric: 'respiratoryRate' }));
    });

    it('CP-014-05-07 (valores límite): rr = 13 (un punto por encima del límite highLow) NO dispara ninguna alerta', async () => {
      const result = await checkThresholdsAndAlert('p19', reading({ respiratoryRate: 13 }));
      expect(result).toHaveLength(0);
    });
  });

  describe('Reglas de negocio: múltiples métricas y cooldown', () => {
    it('CP-014-06-01 (combinación de reglas): lectura con hr, spo2 y rr simultáneamente fuera de rango genera una alerta por cada métrica', async () => {
      const result = await checkThresholdsAndAlert(
        'p20',
        reading({ heartRate: 135, oxygenSaturation: 85, respiratoryRate: 32 })
      );

      expect(result).toHaveLength(3);
      expect(result.map((a) => a.metric).sort()).toEqual(['heartRate', 'respiratoryRate', 'spO2']);
    });

    it('CP-014-06-02 (dependencia de datos faltante): lectura sin ninguna métrica numérica no dispara ninguna alerta ni llama a AlertModel.create', async () => {
      const result = await checkThresholdsAndAlert('p21', reading({}));

      expect(result).toHaveLength(0);
      expect(mockedCreate).not.toHaveBeenCalled();
    });

    it('CP-014-06-03 (reglas de negocio — cooldown): dos lecturas críticas consecutivas del mismo paciente y métrica dentro de la ventana de 5 min solo generan una alerta', async () => {
      const first = await checkThresholdsAndAlert('p22', reading({ heartRate: 135 }));
      const second = await checkThresholdsAndAlert('p22', reading({ heartRate: 135 }));

      expect(first).toHaveLength(1);
      expect(second).toHaveLength(0);
    });

    it('CP-014-06-04 (reglas de negocio — cooldown por paciente): el cooldown es independiente por paciente; otro paciente con la misma métrica crítica sí dispara alerta', async () => {
      await checkThresholdsAndAlert('p23', reading({ heartRate: 135 }));
      const otherPatient = await checkThresholdsAndAlert('p24', reading({ heartRate: 135 }));

      expect(otherPatient).toHaveLength(1);
    });
  });

  describe('CP-014-02 salida 4 (hallazgo real, INC-004): fallo de persistencia en AlertModel.create', () => {
    it('la alerta disparada se mantiene en el arreglo retornado y el error se registra en logs, pero no se relanza ni bloquea la respuesta', async () => {
      mockedCreate.mockRejectedValueOnce(new Error('Mongo write timeout'));

      const result = await checkThresholdsAndAlert('p25', reading({ heartRate: 135 }));

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(expect.objectContaining({ level: 'critical', metric: 'heartRate' }));
      expect(logger.error).toHaveBeenCalledWith(
        'Error creando alerta de wearable en BD',
        expect.objectContaining({ patientId: 'p25' })
      );
    });

    it('un fallo de persistencia en una métrica no impide que las demás métricas de la misma lectura se guarden correctamente', async () => {
      mockedCreate.mockRejectedValueOnce(new Error('Mongo write timeout')).mockResolvedValueOnce(undefined);

      const result = await checkThresholdsAndAlert('p26', reading({ heartRate: 135, oxygenSaturation: 85 }));

      expect(result).toHaveLength(2);
      expect(mockedCreate).toHaveBeenCalledTimes(2);
      expect(logger.error).toHaveBeenCalledTimes(1);
    });
  });
});
