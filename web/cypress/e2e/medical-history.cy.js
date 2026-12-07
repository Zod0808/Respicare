/**
 * E2E Tests for the Medical History page (pages/MedicalHistoryPage.js).
 * Single read-only route at "/medical-history" (no sub-routes), paginated
 * from GET /medical-histories. Doctors/admins see a table; patients see cards.
 */

describe('Medical History Page E2E Tests', () => {
  const mockToken = 'mock-jwt-token';

  const mockRecords = [
    {
      _id: '507f1f77bcf86cd799439013',
      patientName: 'Juan Pérez',
      primaryDiagnosis: 'Bronquitis',
      visitType: 'Consulta',
      visitDate: '2026-01-10T10:00:00.000Z',
      status: 'active',
    },
    {
      _id: '507f1f77bcf86cd799439014',
      patientName: 'Ana Torres',
      primaryDiagnosis: 'Asma',
      visitType: 'Seguimiento',
      visitDate: '2026-01-05T10:00:00.000Z',
      status: 'resolved',
    },
  ];

  // Mock authentication - must be set via onBeforeLoad so it lands on the
  // localhost:3000 origin before the app's JS reads localStorage on mount.
  // The app reads `auth_token`/`auth_user` (see contexts/AuthContext.js), not
  // `token`/`userRole`/`userId`.
  const visitAs = (url, token = mockToken) =>
    cy.visit(url, {
      onBeforeLoad(win) {
        win.localStorage.setItem('auth_token', token);
      },
    });

  describe('as a doctor', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: {
          success: true,
          data: { _id: '1', name: 'Dr. María González', email: 'doctor@respicare.com', role: 'doctor' },
        },
      }).as('getProfile');
    });

    it('should display the medical history table', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: mockRecords, total: mockRecords.length },
      }).as('getHistories');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getHistories');

      cy.contains(/historias médicas/i).should('be.visible');
      cy.contains('Juan Pérez').should('be.visible');
      cy.contains('Bronquitis').should('be.visible');
      cy.contains('Ana Torres').should('be.visible');
    });

    it('should display an empty state when there are no records', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: [], total: 0 },
      }).as('getEmptyHistories');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getEmptyHistories');

      cy.contains(/no se encontraron historias médicas/i).should('be.visible');
    });

    it('should display an error message when the request fails', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 500,
        body: { success: false },
      }).as('getHistoriesError');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getHistoriesError');

      cy.contains(/error al cargar historias médicas/i).should('be.visible');
    });

    it('should paginate when there are more records than the page size', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: mockRecords, total: 25 },
      }).as('getHistoriesPage1');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getHistoriesPage1');

      cy.contains(/página 1 de 3/i).should('be.visible');

      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: mockRecords, total: 25 },
      }).as('getHistoriesPage2');

      cy.contains(/siguiente/i).click();
      cy.wait('@getHistoriesPage2');
      cy.contains(/página 2 de 3/i).should('be.visible');
    });
  });

  describe('as a patient', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: {
          success: true,
          data: { _id: '2', name: 'Juan Pérez', email: 'juan.perez@example.com', role: 'patient' },
        },
      }).as('getProfile');
    });

    it('should display own medical history as cards', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: [mockRecords[0]], total: 1 },
      }).as('getOwnHistories');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getOwnHistories');

      cy.contains(/mi historial médico/i).should('be.visible');
      cy.contains('Bronquitis').should('be.visible');
    });

    it('should display an empty state message when no records exist yet', () => {
      cy.intercept('GET', '**/api/v1/medical-histories*', {
        statusCode: 200,
        body: { success: true, data: [], total: 0 },
      }).as('getNoHistories');

      visitAs('http://localhost:3000/medical-history');
      cy.wait('@getNoHistories');

      cy.contains(/aún no tienes historias médicas registradas/i).should('be.visible');
    });
  });
});
