/**
 * E2E Tests for Navigation (components/Navbar.js).
 * The navbar shows a "Chatbot" link for everyone, a "Mi Salud" dropdown for
 * patients, and "Dashboard"/"Monitoreo" links plus "Analítica"/"Clínica"
 * dropdowns for staff (doctor/admin); "Admin" is admin-only.
 */

describe('Navigation E2E Tests', () => {
  const mockToken = 'mock-jwt-token';

  // Generic catch-all so navigating into any protected route doesn't 401
  // against the real dev backend (which would trigger an auto-logout via the
  // global axios interceptor in AuthContext). Defined first so later,
  // more specific intercepts (e.g. auth/profile) take precedence.
  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/**', { statusCode: 200, body: { success: true, data: [] } }).as('genericApiGet');
    cy.intercept('GET', 'http://localhost:3001/health', { statusCode: 200, body: { status: 'healthy' } });
    cy.intercept('GET', 'http://localhost:8000/api/v1/health', { statusCode: 200, body: { status: 'healthy' } });
  });

  const visitAs = (url, role) => {
    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: { success: true, data: { _id: '1', name: 'Test User', email: 'user@respicare.com', role } },
    }).as('getProfile');

    cy.visit(url, {
      onBeforeLoad(win) {
        win.localStorage.setItem('auth_token', mockToken);
      },
    });
    cy.wait('@getProfile');
  };

  describe('as staff (doctor)', () => {
    beforeEach(() => visitAs('http://localhost:3000/dashboard', 'doctor'));

    it('should navigate to the dashboard and mark it active', () => {
      cy.contains('.nav-link', 'Dashboard').click();
      cy.url().should('include', '/dashboard');
      cy.contains('.nav-link', 'Dashboard').should('have.class', 'active');
    });

    it('should navigate to analytics via the Analítica dropdown', () => {
      cy.contains('.nav-dropdown-btn', 'Analítica').click();
      cy.contains('.nav-dropdown-item', 'Analítica Epidemiológica').click();
      cy.url().should('include', '/analytics');
    });

    it('should navigate to the heatmap via the Analítica dropdown', () => {
      cy.contains('.nav-dropdown-btn', 'Analítica').click();
      cy.contains('.nav-dropdown-item', 'Mapa de Calor').click();
      cy.url().should('include', '/heatmap');
    });

    it('should navigate to medical histories via the Clínica dropdown', () => {
      cy.contains('.nav-dropdown-btn', 'Clínica').click();
      cy.contains('.nav-dropdown-item', 'Historiales').click();
      cy.url().should('include', '/medical-history');
    });

    it('should navigate back to the chatbot/home', () => {
      cy.contains('.nav-link', 'Chatbot').click();
      cy.url().should('eq', 'http://localhost:3000/');
    });

    it('should not show the Admin link for a non-admin staff user', () => {
      cy.contains('.nav-link', 'Admin').should('not.exist');
    });
  });

  describe('as an admin', () => {
    beforeEach(() => visitAs('http://localhost:3000/', 'admin'));

    it('should show and navigate to the Admin link', () => {
      cy.contains('.nav-link', 'Admin').click();
      cy.url().should('include', '/admin');
    });
  });

  describe('as a patient', () => {
    beforeEach(() => visitAs('http://localhost:3000/', 'patient'));

    it('should navigate to medical history via the Mi Salud dropdown', () => {
      cy.contains('.nav-dropdown-btn', 'Mi Salud').click();
      cy.contains('.nav-dropdown-item', 'Mi Historial').click();
      cy.url().should('include', '/medical-history');
    });

    it('should not show staff-only links', () => {
      cy.contains('.nav-link', 'Dashboard').should('not.exist');
      cy.contains('.nav-dropdown-btn', 'Clínica').should('not.exist');
    });
  });
});
