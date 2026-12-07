/**
 * CP-014-E2E — Monitoreo de Wearables (RF-014: Integración con wearables)
 *
 * Prueba el panel REAL implementado en /analytics, pestaña "Monitoreo
 * Wearables" (web/src/components/PatientMonitoringReport.js), contra la API
 * REAL:
 *   GET /api/v1/wearables/metrics
 *   GET /api/v1/wearables/data
 *
 * Nota histórica: una versión anterior de este spec visitaba rutas
 * inexistentes (/wearables, /wearables/trends, /wearables/history) y
 * autenticaba con claves de localStorage ('token'/'userRole') que
 * AuthContext nunca lee (usa 'auth_token'/'auth_user'), por lo que fallaba
 * el 100% de sus pruebas. No existe un dashboard de wearables propio del
 * paciente en el cliente web — el único consumidor web real de estos datos
 * es este panel de monitoreo (uso clínico/staff) dentro de Analytics.
 */

describe('Monitoreo de Wearables E2E Tests (RF-014)', () => {
  const mockToken = 'mock-staff-token';
  const mockStaff = {
    _id: '507f1f77bcf86cd799439060',
    name: 'Dr. Iván Quispe',
    email: 'dr.quispe@respicare.com',
    role: 'doctor',
  };

  const metricsFixture = {
    heartRate: { current: 72, average: 74, min: 60, max: 88 },
    oxygenSaturation: { current: 97, average: 96.5, min: 93, max: 99 },
    respiratoryRate: { current: 16, average: 15, min: 12, max: 19 },
    activity: { steps: 5234, distance: 3800 },
  };

  const historyFixture = Array.from({ length: 5 }, (_, i) => ({
    timestamp: new Date(Date.now() - i * 3600 * 1000).toISOString(),
    heartRate: 70 + i,
    oxygenSaturation: 96 + (i % 2),
    respiratoryRate: 15 + (i % 3),
  }));

  beforeEach(() => {
    cy.window().then((win) => {
      win.localStorage.setItem('auth_token', mockToken);
      win.localStorage.setItem('auth_user', JSON.stringify(mockStaff));
    });

    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: { success: true, data: mockStaff },
    }).as('getProfile');

    // Analytics abre por defecto en la pestaña "Dashboard", que llama de
    // inmediato a /analytics/dashboard con el token simulado. Si esa llamada
    // no se intercepta, llega al backend real, responde 401, y el
    // interceptor global de axios (AuthContext) cierra la sesión y navega a
    // /login — lo que hace "desaparecer" el botón de la pestaña a mitad del
    // clic. Se stubea para que la pestaña por defecto cargue sin tocar el
    // backend real.
    cy.intercept('GET', '**/api/v1/analytics/dashboard*', {
      statusCode: 200,
      body: { success: true, data: {} },
    }).as('getDashboard');

    cy.visit('/analytics');
  });

  // PatientMonitoringReport dispara sus fetches apenas se monta (al hacer
  // clic en la pestaña). Si ese clic ocurriera en el beforeEach, competiría
  // contra los cy.intercept declarados dentro de cada it(), y la petición
  // real podría salir antes de que el stub de ese test exista. Por eso el
  // clic se hace en cada test, después de registrar sus propios intercepts.
  const openWearablesTab = () => cy.contains('button', /monitoreo wearables/i).should('be.visible').click();

  it('CP-014-E2E-01: muestra los signos vitales en tiempo real desde /wearables/metrics y /wearables/data', () => {
    cy.intercept('GET', '**/api/v1/wearables/metrics*', {
      statusCode: 200,
      body: { success: true, data: { metrics: metricsFixture } },
    }).as('getMetrics');
    cy.intercept('GET', '**/api/v1/wearables/data*', {
      statusCode: 200,
      body: { success: true, data: historyFixture },
    }).as('getHistory');

    openWearablesTab();
    cy.wait(['@getMetrics', '@getHistory']);

    cy.contains(/monitor de salud del paciente/i).should('be.visible');
    cy.contains('72').should('be.visible'); // ritmo cardíaco actual
    cy.contains('97').should('be.visible'); // saturación de oxígeno actual
    cy.contains(/5[.,]?234|5234/).should('be.visible'); // pasos del día
  });

  it('CP-014-E2E-02 salida 4 (error de infraestructura): muestra un mensaje de error si el backend de wearables no responde', () => {
    cy.intercept('GET', '**/api/v1/wearables/metrics*', { statusCode: 500 }).as('getMetricsFail');
    cy.intercept('GET', '**/api/v1/wearables/data*', { statusCode: 500 }).as('getHistoryFail');

    openWearablesTab();
    cy.wait(['@getMetricsFail', '@getHistoryFail']);

    cy.contains(/error al cargar los datos de monitoreo/i).should('be.visible');
  });

  it('CP-014-E2E-03: refresca los datos al pulsar "Actualizar"', () => {
    cy.intercept('GET', '**/api/v1/wearables/metrics*', {
      statusCode: 200,
      body: { success: true, data: { metrics: metricsFixture } },
    }).as('getMetrics');
    cy.intercept('GET', '**/api/v1/wearables/data*', {
      statusCode: 200,
      body: { success: true, data: historyFixture },
    }).as('getHistory');

    openWearablesTab();
    cy.wait(['@getMetrics', '@getHistory']);
    cy.contains('button', /actualizar/i).click();
    cy.wait(['@getMetrics', '@getHistory']);

    cy.contains(/actualizado/i).should('be.visible');
  });
});
