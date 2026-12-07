/**
 * E2E Tests for Dashboard (Estado del Sistema)
 * The real Dashboard page is a backend/AI health-check panel (pages/Dashboard.js),
 * not a patient summary dashboard. It requires a STAFF role (doctor/admin) via
 * ProtectedRoute, and renders AlertConsole + AppointmentCalendar.
 */

describe('Dashboard E2E Tests', () => {
  const mockToken = 'mock-jwt-token';
  const mockUserId = '507f1f77bcf86cd799439012';

  // Mock authentication - must be set via onBeforeLoad so it lands on the
  // localhost:3000 origin before the app's JS reads localStorage on mount.
  // The app reads `auth_token`/`auth_user` (see contexts/AuthContext.js), not
  // `token`/`userRole`/`userId`.
  const visitAsDoctor = (url) =>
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
          _id: mockUserId,
          name: 'Dr. María González',
          email: 'doctor@respicare.com',
          role: 'doctor',
        },
      },
    }).as('getProfile');

    cy.intercept('GET', 'http://localhost:3001/health', {
      statusCode: 200,
      body: { status: 'healthy', version: '1.0.0', uptime: 12345 },
    }).as('getBackendHealth');

    cy.intercept('GET', 'http://localhost:8000/api/v1/health', {
      statusCode: 200,
      body: { status: 'healthy', version: '2.0.0', service: 'ai-services' },
    }).as('getAiHealth');

    cy.intercept('GET', '**/api/v1/appointments*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getAppointments');

    visitAsDoctor('http://localhost:3000/dashboard');
  });

  it('should display the system status header', () => {
    cy.wait('@getBackendHealth');
    cy.wait('@getAiHealth');
    cy.contains(/estado del sistema/i).should('be.visible');
  });

  it('should display backend and AI service cards as operational', () => {
    cy.wait('@getBackendHealth');
    cy.wait('@getAiHealth');
    cy.contains(/backend api/i).should('be.visible');
    cy.contains(/ai services/i).should('be.visible');
    cy.contains(/operativo/i).should('be.visible');
  });

  it('should display an unhealthy backend as not available', () => {
    cy.intercept('GET', 'http://localhost:3001/health', {
      statusCode: 200,
      body: { status: 'degraded', version: '1.0.0', uptime: 1 },
    }).as('getBackendHealthDegraded');

    visitAsDoctor('http://localhost:3000/dashboard');
    cy.wait('@getBackendHealthDegraded');
    cy.wait('@getAiHealth');
    cy.contains(/no disponible/i).should('be.visible');
  });

  it('should show a connection error when the backend health check fails', () => {
    cy.intercept('GET', 'http://localhost:3001/health', {
      statusCode: 500,
      body: { status: 'error' },
    }).as('getBackendHealthDown');

    visitAsDoctor('http://localhost:3000/dashboard');
    cy.wait('@getBackendHealthDown');
    cy.contains(/error al conectar/i).should('be.visible');
  });

  it('should refetch service status when clicking the refresh button', () => {
    cy.wait('@getBackendHealth');
    cy.wait('@getAiHealth');
    cy.contains(/actualizar estado/i).click();
    cy.wait('@getBackendHealth');
    cy.wait('@getAiHealth');
  });

  it('should list available API endpoints', () => {
    cy.wait('@getBackendHealth');
    cy.wait('@getAiHealth');
    cy.contains(/endpoints disponibles/i).should('be.visible');
    cy.contains('/api/auth/login').should('be.visible');
  });
});
