/**
 * E2E Tests for the Analytics page (pages/Analytics.js).
 * It's a tabbed container; the "dashboard" tab mounts AnalyticsDashboard
 * (GET /analytics/dashboard, /analytics/ml/monitoring, /ml/experiments),
 * the "trends" tab mounts TemporalTrends (GET /analytics/temporal-trends),
 * and the "diseases" tab mounts DiseaseReports (GET /analytics/disease-reports).
 */

describe('Analytics E2E Tests', () => {
  const mockToken = 'mock-jwt-token';

  // Mock authentication - must be set via onBeforeLoad so it lands on the
  // localhost:3000 origin before the app's JS reads localStorage on mount.
  // The app reads `auth_token`/`auth_user` (see contexts/AuthContext.js).
  const visitAsAdmin = (url) =>
    cy.visit(url, {
      onBeforeLoad(win) {
        win.localStorage.setItem('auth_token', mockToken);
      },
    });

  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          _id: '123',
          name: 'Admin Sistema',
          email: 'admin@respicare.com',
          role: 'admin',
        },
      },
    }).as('getProfile');

    cy.intercept('GET', '**/api/v1/analytics/dashboard', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          overview: {
            totalReports: 100,
            recentReports: 15,
            urgentReports: 4,
            totalConversations: 50,
          },
          distributions: { severity: [], category: [] },
          topDistricts: [],
        },
      },
    }).as('getDashboard');

    cy.intercept('GET', '**/api/v1/analytics/ml/monitoring*', {
      statusCode: 200,
      body: { success: true, data: {} },
    }).as('getMlMonitoring');

    cy.intercept('GET', '**/api/v1/ml/experiments*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getMlExperiments');

    visitAsAdmin('http://localhost:3000/analytics');
  });

  it('should display the analytics page header', () => {
    cy.contains(/centro de análisis y reportes/i).should('be.visible');
  });

  it('should display the dashboard tab with overview cards', () => {
    cy.wait('@getDashboard');
    cy.contains(/dashboard de análisis avanzado/i).should('be.visible');
    cy.contains('Total Reportes').should('be.visible');
    cy.contains('100').should('be.visible');
  });

  it('should switch to the temporal trends tab', () => {
    cy.wait('@getDashboard');

    cy.intercept('GET', '**/api/v1/analytics/temporal-trends*', {
      statusCode: 200,
      body: { success: true, data: {} },
    }).as('getTrends');

    cy.contains(/tendencias temporales/i).click();
    cy.wait('@getTrends');
    cy.contains(/evolución de síntomas respiratorios/i).should('be.visible');
  });

  it('should switch to the disease distribution tab', () => {
    cy.wait('@getDashboard');

    cy.intercept('GET', '**/api/v1/analytics/disease-reports*', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          chatDiseaseAnalysis: [
            { _id: 'Bronquitis', count: 30, avgConfidence: 0.9, avgUrgency: 2 },
            { _id: 'Asma', count: 20, avgConfidence: 0.8, avgUrgency: 1 },
          ],
        },
      },
    }).as('getDiseaseReports');

    cy.contains(/🦠 Enfermedades/).click();
    cy.wait('@getDiseaseReports');
    cy.contains(/reportes por tipo de enfermedad/i).should('be.visible');
    cy.contains('Bronquitis').should('be.visible');
  });

  it('should show an error state when the dashboard request fails', () => {
    cy.intercept('GET', '**/api/v1/analytics/dashboard', {
      statusCode: 500,
      body: { success: false, message: 'Internal error' },
    }).as('getDashboardError');

    visitAsAdmin('http://localhost:3000/analytics');
    cy.wait('@getDashboardError');
    cy.contains(/no se pudieron cargar los datos del dashboard/i).should('be.visible');
  });
});
