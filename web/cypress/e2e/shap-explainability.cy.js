/**
 * CP-006-E2E — Explicabilidad de la IA / SHAP (RF-006: Explicabilidad)
 *
 * Prueba el panel REAL implementado en /analytics, pestaña "Explicabilidad
 * IA" (web/src/components/ShapDashboard.js), contra la API REAL:
 *   GET /api/v1/analytics/ml/monitoring
 *   GET /api/v1/analytics/ml/features
 *   GET /api/v1/analytics/ml/fairness
 */

describe('Explicabilidad IA (SHAP) E2E Tests (RF-006)', () => {
  const mockToken = 'mock-staff-token';
  const mockStaff = {
    _id: '507f1f77bcf86cd799439080',
    name: 'Dra. Carmen Soto',
    email: 'dra.soto@respicare.com',
    role: 'admin',
  };

  const monitoringFixture = {
    distributions: {
      diseases: { Bronquitis: 30, Asma: 20, Gripe: 15 },
      urgency_levels: { low: 40, medium: 20, critical: 5 },
    },
    quality_metrics: {
      high_confidence_rate: 62.5,
      medium_confidence_rate: 28.3,
      low_confidence_rate: 9.2,
    },
    summary: { avg_confidence: 0.81, median_confidence: 0.85, total_predictions: 65 },
  };

  const featuresFixture = {
    top_features: [
      { feature_name: 'fiebre_severity', positive: 0.42, negative: -0.05, shap_abs: 0.47, count: 30, avg_contribution: 0.3 },
      { feature_name: 'tos_duration', positive: 0.21, negative: -0.1, shap_abs: 0.31, count: 25, avg_contribution: 0.15 },
    ],
    friendly_factors: [
      { description: 'Fiebre alta sostenida', count: 18 },
      { description: 'Tos con flema prolongada', count: 11 },
    ],
  };

  const fairnessFixture = {
    femenino: { avg_confidence: 0.8, high_confidence_rate: 0.6, count: 35 },
    masculino: { avg_confidence: 0.82, high_confidence_rate: 0.65, count: 30 },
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

  // ShapDashboard dispara sus 3 fetches apenas se monta (al hacer clic en la
  // pestaña). Si ese clic ocurriera en el beforeEach, competiría contra los
  // cy.intercept declarados dentro de cada it(), y la petición real podría
  // salir antes de que el stub de ese test exista. Por eso el clic se hace
  // en cada test, después de registrar sus propios intercepts.
  const openShapTab = () => cy.contains('button', /explicabilidad ia/i).should('be.visible').click();

  it('CP-006-E2E-01: muestra las métricas de confianza y contribuciones SHAP', () => {
    cy.intercept('GET', '**/api/v1/analytics/ml/monitoring*', {
      statusCode: 200,
      body: { success: true, data: monitoringFixture },
    }).as('getMonitoring');
    cy.intercept('GET', '**/api/v1/analytics/ml/features*', {
      statusCode: 200,
      body: { success: true, data: featuresFixture },
    }).as('getFeatures');
    cy.intercept('GET', '**/api/v1/analytics/ml/fairness*', {
      statusCode: 200,
      body: { success: true, data: fairnessFixture },
    }).as('getFairness');

    openShapTab();
    cy.wait(['@getMonitoring', '@getFeatures', '@getFairness']);

    cy.contains(/explicabilidad de la ia/i).should('be.visible');
    cy.contains('81.0%').should('be.visible'); // promedio de confianza
    cy.contains('65').should('be.visible'); // predicciones totales
    cy.contains('Fiebre alta sostenida').should('be.visible');
  });

  it('CP-006-E2E-02: recalcula la equidad al cambiar el grupo de equidad seleccionado', () => {
    cy.intercept('GET', '**/api/v1/analytics/ml/monitoring*', {
      statusCode: 200,
      body: { success: true, data: monitoringFixture },
    }).as('getMonitoring');
    cy.intercept('GET', '**/api/v1/analytics/ml/features*', {
      statusCode: 200,
      body: { success: true, data: featuresFixture },
    }).as('getFeatures');
    cy.intercept('GET', '**/api/v1/analytics/ml/fairness*', (req) => {
      req.reply({ statusCode: 200, body: { success: true, data: fairnessFixture } });
    }).as('getFairness');

    openShapTab();
    cy.wait(['@getMonitoring', '@getFeatures', '@getFairness']);

    cy.get('select').eq(1).select('Rango de edad');

    // React.StrictMode (activo en index.js) invoca el efecto de carga inicial
    // dos veces en desarrollo, por lo que puede quedar una segunda petición
    // duplicada con groupField=gender encolada antes de la generada por este
    // cambio de selector. Se drena hasta encontrar la que corresponde a
    // age_band, en vez de asumir que es la siguiente petición en llegar.
    const waitForFairnessGroup = (groupField) =>
      cy.wait('@getFairness').then((interception) => {
        if (interception.request.url.includes(`groupField=${groupField}`)) {
          return interception;
        }
        return waitForFairnessGroup(groupField);
      });

    waitForFairnessGroup('age_band').its('request.url').should('include', 'groupField=age_band');
  });

  it('CP-006-E2E-03 salida 4 (error de infraestructura): muestra un mensaje de error si falla el servicio de ML', () => {
    cy.intercept('GET', '**/api/v1/analytics/ml/monitoring*', { statusCode: 500 }).as('getMonitoringFail');
    cy.intercept('GET', '**/api/v1/analytics/ml/features*', { statusCode: 500 }).as('getFeaturesFail');
    cy.intercept('GET', '**/api/v1/analytics/ml/fairness*', { statusCode: 500 }).as('getFairnessFail');

    openShapTab();
    cy.wait(['@getMonitoringFail', '@getFeaturesFail', '@getFairnessFail']);

    cy.get('.shap-error').should('be.visible');
    cy.contains('button', /reintentar/i).should('be.visible');
  });
});
