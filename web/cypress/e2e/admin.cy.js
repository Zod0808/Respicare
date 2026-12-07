/**
 * E2E Tests for the Admin page (pages/AdminPage.js).
 * It's a single page (route "/admin", admin-only) that manages the user table:
 * GET /auth/users + /auth/stats on load, POST /auth/users to create,
 * PATCH /auth/users/:id to edit, PATCH /auth/users/:id/toggle to activate/deactivate.
 * There are no admin sub-routes (no /admin/users, /admin/reports, etc.).
 */

describe('Admin Page E2E Tests', () => {
  const mockToken = 'mock-admin-token';
  const mockAdminId = '507f1f77bcf86cd799439001';

  const mockUsers = [
    {
      _id: '507f1f77bcf86cd799439011',
      name: 'Dr. María González',
      email: 'dr.maria@respicare.com',
      role: 'doctor',
      isActive: true,
      lastLogin: '2026-01-10T10:00:00.000Z',
      createdAt: '2025-01-01T00:00:00.000Z',
    },
    {
      _id: '507f1f77bcf86cd799439012',
      name: 'Juan Pérez',
      email: 'juan@respicare.com',
      role: 'patient',
      isActive: true,
      lastLogin: null,
      createdAt: '2025-02-01T00:00:00.000Z',
    },
    {
      _id: '507f1f77bcf86cd799439013',
      name: 'Carlos López',
      email: 'carlos@respicare.com',
      role: 'patient',
      isActive: false,
      lastLogin: null,
      createdAt: '2025-03-01T00:00:00.000Z',
    },
  ];

  // Mock authentication - must be set via onBeforeLoad so it lands on the
  // localhost:3000 origin before the app's JS reads localStorage on mount.
  // The app reads `auth_token`/`auth_user` (see contexts/AuthContext.js), not
  // `token`/`userRole`/`userId`.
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
          _id: mockAdminId,
          name: 'Admin Sistema',
          email: 'admin@respicare.com',
          role: 'admin',
        },
      },
    }).as('getAdminProfile');

    cy.intercept('GET', '**/api/v1/auth/users*', {
      statusCode: 200,
      body: { success: true, data: mockUsers, total: mockUsers.length },
    }).as('getUsers');

    cy.intercept('GET', '**/api/v1/auth/stats*', {
      statusCode: 200,
      body: {
        success: true,
        data: { totalUsers: 3, doctorCount: 1, patientCount: 2, activeUsers: 2 },
      },
    }).as('getStats');

    visitAsAdmin('http://localhost:3000/admin');
  });

  it('should display the admin page header and stats cards', () => {
    cy.wait(['@getUsers', '@getStats']);
    cy.contains(/panel de administración/i).should('be.visible');
    cy.contains('Total usuarios').should('be.visible');
    cy.contains('Doctores').should('be.visible');
    cy.contains('Pacientes').should('be.visible');
  });

  it('should display the list of users with roles and status', () => {
    cy.wait('@getUsers');
    cy.contains('Dr. María González').should('be.visible');
    cy.contains('Juan Pérez').should('be.visible');
    cy.contains('Carlos López').should('be.visible');
    cy.contains('tr', 'Dr. María González').contains(/doctor/i).should('be.visible');
    cy.contains('tr', 'Juan Pérez').contains(/paciente/i).should('be.visible');
    cy.contains('tr', 'Carlos López').contains(/inactivo/i).should('be.visible');
  });

  it('should display an empty state when there are no users', () => {
    cy.intercept('GET', '**/api/v1/auth/users*', {
      statusCode: 200,
      body: { success: true, data: [], total: 0 },
    }).as('getEmptyUsers');

    visitAsAdmin('http://localhost:3000/admin');
    cy.wait('@getEmptyUsers');
    cy.contains(/no se encontraron usuarios/i).should('be.visible');
  });

  it('should create a new user', () => {
    cy.wait('@getUsers');

    cy.intercept('POST', '**/api/v1/auth/users', {
      statusCode: 201,
      body: {
        success: true,
        data: {
          _id: '507f1f77bcf86cd799439099',
          name: 'Nuevo Usuario',
          email: 'nuevo@example.com',
          role: 'patient',
          isActive: true,
        },
      },
    }).as('createUser');

    cy.contains(/crear usuario/i).click();
    cy.get('.admin-modal input:not([type])').type('Nuevo Usuario');
    cy.get('.admin-modal input[type="email"]').type('nuevo@example.com');
    cy.get('.admin-modal input[type="password"]').type('password123');
    cy.get('.admin-modal').contains(/guardar/i).click();

    cy.wait('@createUser');
    cy.contains('Nuevo Usuario').should('be.visible');
  });

  it('should edit an existing user', () => {
    cy.wait('@getUsers');

    cy.intercept('PATCH', `**/api/v1/auth/users/${mockUsers[1]._id}`, {
      statusCode: 200,
      body: {
        success: true,
        data: { name: 'Juan Carlos Pérez', email: mockUsers[1].email, role: 'patient' },
      },
    }).as('updateUser');

    cy.contains('tr', 'Juan Pérez').contains(/editar/i).click();
    cy.get('.admin-modal input:not([type])').clear().type('Juan Carlos Pérez');
    cy.get('.admin-modal').contains(/guardar/i).click();

    cy.wait('@updateUser');
    cy.contains('Juan Carlos Pérez').should('be.visible');
  });

  it('should deactivate an active user', () => {
    cy.wait('@getUsers');
    cy.on('window:confirm', () => true);

    cy.intercept('PATCH', `**/api/v1/auth/users/${mockUsers[1]._id}/toggle`, {
      statusCode: 200,
      body: { success: true },
    }).as('toggleUser');

    cy.contains('tr', 'Juan Pérez').contains(/desactivar/i).click();
    cy.wait('@toggleUser');
  });

  it('should reactivate an inactive user', () => {
    cy.wait('@getUsers');
    cy.on('window:confirm', () => true);

    cy.intercept('PATCH', `**/api/v1/auth/users/${mockUsers[2]._id}/toggle`, {
      statusCode: 200,
      body: { success: true },
    }).as('toggleUser');

    cy.contains('tr', 'Carlos López').contains(/reactivar/i).click();
    cy.wait('@toggleUser');
  });

  it('should not show a deactivate/reactivate action for the current logged-in user', () => {
    cy.intercept('GET', '**/api/v1/auth/users*', {
      statusCode: 200,
      body: {
        success: true,
        data: [
          { ...mockUsers[0], _id: mockAdminId, name: 'Admin Sistema', email: 'admin@respicare.com', role: 'admin' },
          mockUsers[1],
        ],
        total: 2,
      },
    }).as('getUsersWithSelf');

    visitAsAdmin('http://localhost:3000/admin');
    cy.wait('@getUsersWithSelf');

    cy.contains('tr', 'Admin Sistema').within(() => {
      cy.contains(/desactivar|reactivar/i).should('not.exist');
    });
  });
});
