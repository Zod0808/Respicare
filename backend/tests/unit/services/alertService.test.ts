/**
 * CP-009 | Sistema de Alertas y Notificaciones (RF-009)
 * Tipo   : Prueba Unitaria - AlertService
 *
 * Entorno de prueba:
 *   Framework : Jest (mocks de Alert model, notificationService y cacheService)
 *   Alcance   : alertService.ts - createAlert, dispatchAlert, acknowledgeAlert,
 *               getAlertSummary, processAlert
 *
 * Que se verifica:
 *   [1] createAlert crea alerta critica y la despacha inmediatamente
 *   [2] createAlert programa recordatorio de medicamento en cola (urgencia no critica)
 *   [3] createAlert programa seguimiento medico con canales preferidos del usuario
 *   [4] dispatchAlert despacha de inmediato cuando la urgencia es critica
 *   [5] dispatchAlert encola cuando la urgencia no es critica
 *   [6] acknowledgeAlert marca la alerta como reconocida y limpia la cache asociada
 *   [7] getAlertSummary retorna resumen desde cache si esta disponible
 *   [8] getAlertSummary consulta el modelo cuando no hay cache y almacena el resultado
 *   [9] processAlert delega el procesamiento al notificationService
 */
import alertService from '../../../src/services/alertService';
import { notificationService } from '../../../src/services/notificationService';
import AlertModel from '../../../src/models/Alert';
import {
  invalidateCacheByPattern,
  getCachedValue,
  setCachedValue,
  CACHE_NAMESPACES,
  TEN_MINUTES,
} from '../../../src/services/cacheService';

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.mock('../../../src/services/cacheService', () => ({
  invalidateCacheByPattern: jest.fn(),
  getCachedValue: jest.fn(),
  setCachedValue: jest.fn(),
  CACHE_NAMESPACES: {
    ALERTS: 'alerts',
    ALERT_SUMMARY: 'alertSummary',
  },
  TEN_MINUTES: 600,
}));

jest.mock('../../../src/services/notificationService', () => ({
  notificationService: {
    dispatchAlert: jest.fn(),
    queueAlert: jest.fn(),
    processPendingAlerts: jest.fn(),
  },
}));

jest.mock('../../../src/models/Alert', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
    findById: jest.fn(),
    find: jest.fn(),
    getDashboardMetrics: jest.fn(),
  },
}));

const buildAlertDocument = (overrides: Partial<any> = {}) => ({
  id: 'alert-123',
  userId: 'user-1',
  markAsAcknowledged: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('alertService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createCriticalSymptomAlert', () => {
    it('debería crear una alerta crítica y despacharla inmediatamente', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);
      (notificationService.dispatchAlert as jest.Mock).mockResolvedValue({
        alertId: fakeAlert.id,
        status: 'delivered',
      });

      const result = await alertService.createCriticalSymptomAlert({
        userId: 'user-1',
        symptomName: 'Dificultad respiratoria',
        severity: 'critical',
        metadata: { score: 0.92 },
      });

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          category: 'critical_symptom',
          priority: 'critical',
          status: 'pending',
          trigger: expect.objectContaining({
            source: 'symptom_analysis',
            metadata: expect.objectContaining({
              symptomName: 'Dificultad respiratoria',
              severity: 'critical',
            }),
          }),
        })
      );
      expect(notificationService.dispatchAlert).toHaveBeenCalledWith(fakeAlert);
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(`${CACHE_NAMESPACES.ALERTS}:*`);
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(
        `${CACHE_NAMESPACES.ALERT_SUMMARY}:*`
      );
      expect(result).toBe(fakeAlert);
    });

    it('CP-009-01 salida 2 (borde/límite): severity en el extremo inferior (low) aún se despacha de inmediato con prioridad baja', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);
      (notificationService.dispatchAlert as jest.Mock).mockResolvedValue({ status: 'delivered' });

      await alertService.createCriticalSymptomAlert({
        userId: 'user-1',
        symptomName: 'Tos leve',
        severity: 'low',
      });

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ priority: 'low', status: 'pending' })
      );
      // createCriticalSymptomAlert siempre despacha de inmediato (autoDispatch=true
      // en persistAlert), sin importar la severidad — incluso en el extremo
      // inferior de la escala no se degrada a un envío programado/encolado.
      expect(notificationService.dispatchAlert).toHaveBeenCalledWith(fakeAlert);
    });

    it('CP-009-01 salida 4 (error de infraestructura): la alerta queda persistida en BD aunque el canal de notificación falle', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);
      (notificationService.dispatchAlert as jest.Mock).mockRejectedValue(
        new Error('Push/socket channel down')
      );

      // persistAlert() no envuelve la llamada a dispatchAlert en un try/catch,
      // por lo que el fallo del canal de notificación se propaga como rechazo —
      // pero ocurre DESPUÉS de que AlertModel.create() ya persistió la alerta.
      await expect(
        alertService.createCriticalSymptomAlert({
          userId: 'user-1',
          symptomName: 'Dificultad respiratoria',
          severity: 'critical',
        })
      ).rejects.toThrow('Push/socket channel down');

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'critical_symptom', priority: 'critical', status: 'pending' })
      );
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(`${CACHE_NAMESPACES.ALERTS}:*`);
    });
  });

  describe('createCriticalSymptomAlert — CP-009-02 (hallazgo: deduplicación no implementada)', () => {
    it('dos llamadas con el mismo episodio crean dos documentos de alerta independientes (sin deduplicación)', async () => {
      const firstAlert = buildAlertDocument({ id: 'alert-1' });
      const secondAlert = buildAlertDocument({ id: 'alert-2' });
      (AlertModel.create as jest.Mock)
        .mockResolvedValueOnce(firstAlert)
        .mockResolvedValueOnce(secondAlert);
      (notificationService.dispatchAlert as jest.Mock).mockResolvedValue({ status: 'delivered' });

      const payload = {
        userId: 'user-1',
        patientId: 'episode-1',
        symptomName: 'Dificultad respiratoria',
        severity: 'critical' as const,
      };

      const first = await alertService.createCriticalSymptomAlert(payload);
      const second = await alertService.createCriticalSymptomAlert(payload);

      // AlertService no consulta si ya existe una alerta activa para el mismo
      // patientId/episodio antes de crear una nueva: cada llamada invoca
      // AlertModel.create() de forma incondicional. No existe ningún método de
      // deduplicación (ni ventana de tiempo) en alertService.ts, alertController.ts
      // ni en el modelo Alert — se confirma que CP-009-02, tal como está descrito
      // en el plan de pruebas, no corresponde a una funcionalidad implementada.
      expect(AlertModel.create).toHaveBeenCalledTimes(2);
      expect(first).toBe(firstAlert);
      expect(second).toBe(secondAlert);
    });
  });

  describe('scheduleMedicationReminder', () => {
    it('debería programar un recordatorio de medicamento y enviarlo a la cola', async () => {
      const scheduleTime = new Date(Date.now() + 60_000);
      const fakeAlert = buildAlertDocument({ scheduledAt: scheduleTime });
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);

      const result = await alertService.scheduleMedicationReminder({
        userId: 'user-1',
        medicationName: 'Salbutamol',
        dosage: '2 inhalaciones',
        scheduleTime,
      });

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'medication_reminder',
          status: 'scheduled',
          scheduledAt: scheduleTime,
        })
      );
      expect(notificationService.queueAlert).toHaveBeenCalledWith(fakeAlert, scheduleTime);
      expect(result).toBe(fakeAlert);
    });
  });

  describe('scheduleFollowUpAlert', () => {
    it('debería programar un seguimiento médico con canales preferidos', async () => {
      const followUpDate = new Date(Date.now() + 3600_000);
      const fakeAlert = buildAlertDocument({ scheduledAt: followUpDate });
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);

      const result = await alertService.scheduleFollowUpAlert({
        userId: 'user-1',
        doctorId: 'doctor-1',
        patientId: 'patient-1',
        followUpDate,
        reason: 'Control de tratamiento',
        preferredChannel: ['email'],
      });

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'follow_up',
          channels: ['email'],
          status: 'scheduled',
          scheduledAt: followUpDate,
        })
      );
      expect(notificationService.queueAlert).toHaveBeenCalledWith(fakeAlert, followUpDate);
      expect(result).toBe(fakeAlert);
    });
  });

  describe('notifyDoctorForCriticalCase', () => {
    it('debería despachar inmediatamente cuando la urgencia es crítica', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);

      await alertService.notifyDoctorForCriticalCase({
        doctorId: 'doctor-1',
        patientId: 'patient-1',
        summary: 'Paciente con saturación baja',
        urgency: 'critical',
        triggeredBy: 'symptom_analysis',
      });

      expect(AlertModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'doctor_notification',
          priority: 'critical',
          status: 'pending',
        })
      );
      expect(notificationService.dispatchAlert).toHaveBeenCalledWith(fakeAlert);
    });

    it('debería despachar manualmente cuando la urgencia no es crítica', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.create as jest.Mock).mockResolvedValue(fakeAlert);

      await alertService.notifyDoctorForCriticalCase({
        doctorId: 'doctor-1',
        patientId: 'patient-1',
        summary: 'Seguimiento de evolución',
        urgency: 'medium',
        triggeredBy: 'follow_up_rule',
      });

      expect(notificationService.dispatchAlert).toHaveBeenCalledWith(fakeAlert);
    });
  });

  describe('acknowledgeAlert', () => {
    it('debería marcar una alerta como reconocida y limpiar la caché', async () => {
      const fakeAlert = buildAlertDocument();
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      const result = await alertService.acknowledgeAlert(fakeAlert.id, fakeAlert.userId);

      expect(AlertModel.findById).toHaveBeenCalledWith(fakeAlert.id);
      expect(fakeAlert.markAsAcknowledged).toHaveBeenCalledTimes(1);
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(
        `${CACHE_NAMESPACES.ALERTS}:${fakeAlert.userId}*`
      );
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(
        `${CACHE_NAMESPACES.ALERT_SUMMARY}:*`
      );
      expect(result).toBe(fakeAlert);
    });

    it('CP-009-03 (hallazgo real, sin cobertura previa): lanza 404 cuando la alerta no existe', async () => {
      (AlertModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        alertService.acknowledgeAlert('alert-inexistente', 'user-1')
      ).rejects.toThrow('La alerta no existe');
    });

    it('CP-009-03 (partición de permisos): lanza 403 cuando el usuario no es dueño ni tiene rol privilegiado', async () => {
      const fakeAlert = buildAlertDocument({ userId: 'user-dueño' });
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      await expect(
        alertService.acknowledgeAlert(fakeAlert.id, 'user-intruso', { actorRole: 'patient' })
      ).rejects.toThrow('No tiene permisos para reconocer esta alerta');
      expect(fakeAlert.markAsAcknowledged).not.toHaveBeenCalled();
    });

    it('CP-009-03 (partición de permisos): un doctor puede reconocer una alerta aunque no sea el dueño', async () => {
      const fakeAlert = buildAlertDocument({ userId: 'user-dueño' });
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      await alertService.acknowledgeAlert(fakeAlert.id, 'doctor-9', { actorRole: 'doctor' });

      expect(fakeAlert.markAsAcknowledged).toHaveBeenCalledWith('doctor-9', undefined);
    });
  });

  describe('resolveAlert (sin cobertura previa — primera prueba de este método)', () => {
    const buildResolvableAlert = (overrides: Partial<any> = {}) => ({
      id: 'alert-456',
      userId: 'user-1',
      markAsResolved: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    });

    it('CP-009-04: el dueño de la alerta puede resolverla y se invalida la caché', async () => {
      const fakeAlert = buildResolvableAlert();
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      const result = await alertService.resolveAlert(fakeAlert.id, fakeAlert.userId, {
        notes: 'Síntomas resueltos tras seguimiento',
      });

      expect(fakeAlert.markAsResolved).toHaveBeenCalledWith(
        fakeAlert.userId,
        'Síntomas resueltos tras seguimiento'
      );
      expect(invalidateCacheByPattern).toHaveBeenCalledWith(
        `${CACHE_NAMESPACES.ALERTS}:${fakeAlert.userId}*`
      );
      expect(result).toBe(fakeAlert);
    });

    it('CP-009-04: lanza 404 cuando la alerta no existe', async () => {
      (AlertModel.findById as jest.Mock).mockResolvedValue(null);

      await expect(
        alertService.resolveAlert('alert-inexistente', 'user-1')
      ).rejects.toThrow('La alerta no existe');
    });

    it('CP-009-04 (partición de permisos): lanza 403 cuando el usuario no es dueño ni admin/doctor', async () => {
      const fakeAlert = buildResolvableAlert({ userId: 'user-dueño' });
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      await expect(
        alertService.resolveAlert(fakeAlert.id, 'user-intruso', { actorRole: 'patient' })
      ).rejects.toThrow('No tiene permisos para resolver esta alerta');
      expect(fakeAlert.markAsResolved).not.toHaveBeenCalled();
    });

    it('CP-009-04 (partición de permisos): un admin puede resolver la alerta de otro usuario', async () => {
      const fakeAlert = buildResolvableAlert({ userId: 'user-dueño' });
      (AlertModel.findById as jest.Mock).mockResolvedValue(fakeAlert);

      await alertService.resolveAlert(fakeAlert.id, 'admin-1', { actorRole: 'admin' });

      expect(fakeAlert.markAsResolved).toHaveBeenCalledWith('admin-1', undefined);
    });
  });

  describe('getAlertsForUser (sin cobertura previa — primera prueba de este método)', () => {
    const buildQueryChain = (resolvedValue: any[]) => {
      const exec = jest.fn().mockResolvedValue(resolvedValue);
      const limit = jest.fn().mockReturnValue({ exec });
      const sort = jest.fn().mockReturnValue({ limit });
      return { sort, limit, exec };
    };

    it('CP-009-05: sin filtros, consulta solo por userId y aplica orden descendente + límite fijo de 200', async () => {
      const chain = buildQueryChain([]);
      (AlertModel.find as jest.Mock).mockReturnValue(chain);

      await alertService.getAlertsForUser('user-1');

      expect(AlertModel.find).toHaveBeenCalledWith({ userId: 'user-1' });
      expect(chain.sort).toHaveBeenCalledWith({ createdAt: -1 });
      expect(chain.limit).toHaveBeenCalledWith(200);
    });

    it('CP-009-05 (partición EP): un arreglo vacío en status/category/priority no agrega la cláusula $in (longitud 0 es falsy)', async () => {
      const chain = buildQueryChain([]);
      (AlertModel.find as jest.Mock).mockReturnValue(chain);

      await alertService.getAlertsForUser('user-1', { status: [], category: [], priority: [] });

      expect(AlertModel.find).toHaveBeenCalledWith({ userId: 'user-1' });
    });

    it('CP-009-05 (partición EP): status/category/priority no vacíos se traducen en cláusulas $in independientes', async () => {
      const chain = buildQueryChain([]);
      (AlertModel.find as jest.Mock).mockReturnValue(chain);

      await alertService.getAlertsForUser('user-1', {
        status: ['pending', 'acknowledged'],
        category: ['critical_symptom'] as any,
        priority: ['high', 'critical'],
      });

      expect(AlertModel.find).toHaveBeenCalledWith({
        userId: 'user-1',
        status: { $in: ['pending', 'acknowledged'] },
        category: { $in: ['critical_symptom'] },
        priority: { $in: ['high', 'critical'] },
      });
    });

    it('CP-009-05 (valor límite): solo "from" sin "to" agrega únicamente $gte al rango de fechas', async () => {
      const chain = buildQueryChain([]);
      (AlertModel.find as jest.Mock).mockReturnValue(chain);
      const from = new Date('2026-01-01');

      await alertService.getAlertsForUser('user-1', { from });

      expect(AlertModel.find).toHaveBeenCalledWith({
        userId: 'user-1',
        createdAt: { $gte: from },
      });
    });

    it('CP-009-05 (valor límite): solo "to" sin "from" agrega únicamente $lte al rango de fechas', async () => {
      const chain = buildQueryChain([]);
      (AlertModel.find as jest.Mock).mockReturnValue(chain);
      const to = new Date('2026-01-31');

      await alertService.getAlertsForUser('user-1', { to });

      expect(AlertModel.find).toHaveBeenCalledWith({
        userId: 'user-1',
        createdAt: { $lte: to },
      });
    });
  });

  describe('getDashboardSummary', () => {
    it('debería devolver el resumen desde la caché cuando está disponible', async () => {
      const cachedSummary = { cached: true };
      (getCachedValue as jest.Mock).mockResolvedValueOnce(cachedSummary);

      const summary = await alertService.getDashboardSummary();

      expect(getCachedValue).toHaveBeenCalledWith(`${CACHE_NAMESPACES.ALERT_SUMMARY}:global`);
      expect(AlertModel.getDashboardMetrics).not.toHaveBeenCalled();
      expect(summary).toBe(cachedSummary);
    });

    it('debería consultar el modelo cuando no hay caché y almacenar el resultado', async () => {
      const generatedSummary = { byStatus: [], byCategory: [], byPriority: [] };
      (getCachedValue as jest.Mock).mockResolvedValueOnce(null);
      (AlertModel.getDashboardMetrics as jest.Mock).mockResolvedValueOnce(generatedSummary);

      const summary = await alertService.getDashboardSummary();

      expect(AlertModel.getDashboardMetrics).toHaveBeenCalledTimes(1);
      expect(setCachedValue).toHaveBeenCalledWith(
        `${CACHE_NAMESPACES.ALERT_SUMMARY}:global`,
        generatedSummary,
        TEN_MINUTES
      );
      expect(summary).toBe(generatedSummary);
    });
  });

  describe('processPendingAlerts', () => {
    it('debería delegar el procesamiento al notificationService', async () => {
      const expected = { processed: 3, delivered: 2, failed: 1 };
      (notificationService.processPendingAlerts as jest.Mock).mockResolvedValueOnce(expected);

      const result = await alertService.processPendingAlerts(25);

      expect(notificationService.processPendingAlerts).toHaveBeenCalledWith(25);
      expect(result).toBe(expected);
    });
  });
});

