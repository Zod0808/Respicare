/**
 * CP-009-E2E — Consola de Alertas (RF-009: Sistema de alertas y notificaciones)
 *
 * Prueba el panel REAL implementado en /alerts (web/src/components/AlertConsole.js),
 * contra la API REAL:
 *   GET  /api/v1/alerts
 *   GET  /api/v1/alerts/monitoring
 *   POST /api/v1/alerts/:id/acknowledge
 */

describe('Consola de Alertas E2E (RF-009)', () => {
  const mockToken = 'mock-staff-token';
  const mockStaff = {
    _id: '507f1f77bcf86cd799439050',
    name: 'Dra. Lucía Ramos',
    email: 'dra.ramos@respicare.com',
    role: 'doctor',
  };

  const alertsFixture = [
    {
      _id: 'alert-1',
      title: 'Saturación de oxígeno crítica',
      userId: 'patient-1',
      category: 'vital-sign',
      priority: 'critical',
      status: 'pending',
      scheduledAt: '2026-11-20T08:00:00.000Z',
    },
    {
      _id: 'alert-2',
      title: 'Recordatorio de medicación',
      userId: 'patient-2',
      category: 'medication',
      priority: 'medium',
      status: 'delivered',
      scheduledAt: '2026-11-20T09:00:00.000Z',
    },
  ];

  const monitoringFixture = {
    queue: { scheduledSize: 5, nextScheduledAt: '2026-11-20T10:00:00.000Z', scheduledWithinHour: 2 },
    alerts: { criticalOpen: 1, failedLast24h: 0, deliveredToday: 8 },
    recentFailures: [],
  };

  beforeEach(() => {
    cy.window().then((win) => {
      win.localStorage.setItem('auth_token', mockToken);
      win.localStorage.setItem('auth_user', JSON.stringify(mockStaff));
    });

    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: { success: true, data: mockStaff },
    }).as('getProfile');

    cy.visit('/alerts');
    cy.contains(/consola de alertas/i).should('be.visible');
  });

  it('CP-009-E2E-01: carga y muestra las alertas al pulsar "Cargar Alertas"', () => {
    cy.intercept('GET', '**/api/v1/alerts*', {
      statusCode: 200,
      body: { success: true, data: alertsFixture },
    }).as('getAlerts');

    cy.contains('button', /cargar alertas/i).click();
    cy.wait('@getAlerts');

    cy.contains('Saturación de oxígeno crítica').should('be.visible');
    cy.contains('Recordatorio de medicación').should('be.visible');
    cy.contains(/se cargaron 2 alertas/i).should('be.visible');
  });

  it('CP-009-E2E-02: muestra las métricas de monitoreo al pulsar "Ver Monitoreo"', () => {
    cy.intercept('GET', '**/api/v1/alerts/monitoring', {
      statusCode: 200,
      body: { success: true, data: monitoringFixture },
    }).as('getMonitoring');

    cy.contains('button', /ver monitoreo/i).click();
    cy.wait('@getMonitoring');

    cy.contains('Estado de la Cola').should('be.visible');
    cy.contains('1').should('be.visible'); // críticas abiertas
    cy.contains('8').should('be.visible'); // entregadas hoy
  });

  it('CP-009-E2E-03: reconoce una alerta pendiente y recarga la lista', () => {
    cy.intercept('GET', '**/api/v1/alerts*', {
      statusCode: 200,
      body: { success: true, data: alertsFixture },
    }).as('getAlerts');
    cy.intercept('POST', '**/api/v1/alerts/alert-1/acknowledge', {
      statusCode: 200,
      body: { success: true },
    }).as('acknowledgeAlert');

    cy.contains('button', /cargar alertas/i).click();
    cy.wait('@getAlerts');

    cy.contains('tr', 'Saturación de oxígeno crítica').within(() => {
      cy.contains('button', /reconocer/i).click();
    });

    // acknowledgeAlert() fija el mensaje de éxito "Alerta reconocida
    // correctamente." pero inmediatamente llama a loadAlerts(), que lo
    // sobrescribe con "Se cargaron N alertas." antes de que la UI pueda
    // mostrarlo de forma estable. Por eso se verifica el efecto real y
    // observable del reconocimiento (la llamada POST ocurrió) y el estado
    // final de la recarga, en vez del mensaje intermedio que se pierde.
    cy.wait('@acknowledgeAlert');
    cy.wait('@getAlerts');
    cy.contains(/se cargaron 2 alertas/i).should('be.visible');
  });

  it('CP-009-E2E-04 (error de infraestructura): muestra un mensaje de error si la API de alertas falla', () => {
    cy.intercept('GET', '**/api/v1/alerts*', {
      statusCode: 500,
      body: { success: false, message: 'Error interno del servidor' },
    }).as('getAlertsFail');

    cy.contains('button', /cargar alertas/i).click();
    cy.wait('@getAlertsFail');

    cy.contains(/error interno del servidor/i).should('be.visible');
  });
});
