/**
 * E2E Tests for Authentication Flow.
 * Login/Register live on their own routes ("/login", "/register") — Home no
 * longer has an inline login form. AuthContext.login()/register() POST to
 * /auth/login /auth/register and persist `auth_token`/`auth_user` in
 * localStorage; logout() is purely client-side (no API call).
 */

describe('Authentication E2E Tests', () => {
  describe('Login', () => {
    beforeEach(() => {
      cy.visit('http://localhost:3000/login');
    });

    it('should display the login form', () => {
      cy.contains(/bienvenido/i).should('be.visible');
      cy.get('#login-email').should('be.visible');
      cy.get('#login-password').should('be.visible');
      cy.contains('button', /iniciar sesión/i).should('be.visible');
    });

    it('should login successfully with valid credentials', () => {
      cy.intercept('POST', '**/api/v1/auth/login', {
        statusCode: 200,
        body: {
          success: true,
          data: {
            token: 'mock-jwt-token',
            user: { _id: '123', name: 'Test User', email: 'test@example.com', role: 'patient' },
          },
        },
      }).as('loginRequest');

      cy.get('#login-email').type('test@example.com');
      cy.get('#login-password').type('password123');
      cy.contains('button', /iniciar sesión/i).click();

      cy.wait('@loginRequest');
      cy.url().should('not.include', '/login');
    });

    it('should redirect doctors to the dashboard after login', () => {
      cy.intercept('POST', '**/api/v1/auth/login', {
        statusCode: 200,
        body: {
          success: true,
          data: {
            token: 'mock-jwt-token',
            user: { _id: '456', name: 'Dr. María González', email: 'doctor@respicare.com', role: 'doctor' },
          },
        },
      }).as('loginRequest');

      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: {
          success: true,
          data: { _id: '456', name: 'Dr. María González', email: 'doctor@respicare.com', role: 'doctor' },
        },
      });
      cy.intercept('GET', '**/health', { statusCode: 200, body: { status: 'healthy' } });
      cy.intercept('GET', '**/api/v1/appointments*', { statusCode: 200, body: { success: true, data: [] } });

      cy.get('#login-email').type('doctor@respicare.com');
      cy.get('#login-password').type('password123');
      cy.contains('button', /iniciar sesión/i).click();

      cy.wait('@loginRequest');
      cy.url().should('include', '/dashboard');
    });

    it('should show an error with invalid credentials', () => {
      cy.intercept('POST', '**/api/v1/auth/login', {
        statusCode: 401,
        body: { success: false, message: 'Credenciales inválidas' },
      }).as('loginError');

      cy.get('#login-email').type('wrong@example.com');
      cy.get('#login-password').type('wrongpassword');
      cy.contains('button', /iniciar sesión/i).click();

      cy.wait('@loginError');
      cy.contains(/credenciales inválidas/i).should('be.visible');
    });

    it('should navigate to the registration page', () => {
      cy.contains(/regístrate aquí/i).click();
      cy.url().should('include', '/register');
      cy.contains(/crear cuenta/i).should('be.visible');
    });
  });

  describe('Register', () => {
    beforeEach(() => {
      cy.visit('http://localhost:3000/register');
    });

    it('should register a new user with a strong password', () => {
      cy.intercept('POST', '**/api/v1/auth/register', {
        statusCode: 201,
        body: {
          success: true,
          data: {
            token: 'mock-jwt-token',
            user: { _id: '123', name: 'New User', email: 'newuser@example.com', role: 'patient' },
          },
        },
      }).as('registerRequest');

      cy.get('#reg-name').type('New User');
      cy.get('#reg-email').type('newuser@example.com');
      cy.get('#reg-password').type('Password123!');
      cy.get('#reg-confirm').type('Password123!');
      cy.get('#reg-consent').click();
      cy.contains('button', /crear cuenta/i).click();

      cy.wait('@registerRequest');
      cy.url().should('not.include', '/register');
    });

    it('should reject mismatched passwords before calling the API', () => {
      cy.get('#reg-name').type('New User');
      cy.get('#reg-email').type('newuser@example.com');
      cy.get('#reg-password').type('Password123!');
      cy.get('#reg-confirm').type('Different123!');
      cy.contains('button', /crear cuenta/i).click();

      cy.contains(/las contraseñas no coinciden/i).should('be.visible');
    });

    it('should reject a weak password before calling the API', () => {
      cy.get('#reg-name').type('New User');
      cy.get('#reg-email').type('newuser@example.com');
      cy.get('#reg-password').type('weak');
      cy.get('#reg-confirm').type('weak');
      cy.contains('button', /crear cuenta/i).click();

      cy.contains(/la contraseña debe tener al menos 8 caracteres/i).should('be.visible');
    });
  });

  describe('Logout', () => {
    it('should log out and return to a logged-out view', () => {
      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: {
          success: true,
          data: { _id: '123', name: 'Test User', email: 'test@example.com', role: 'patient' },
        },
      }).as('getProfile');

      // PatientQuickAccess fires these on Home mount for patients; without
      // mocks they'd 401 against the real dev backend and the global axios
      // interceptor would auto-logout before the menu could be used.
      cy.intercept('GET', '**/api/v1/appointments/me/upcoming*', { statusCode: 200, body: { success: true, data: [] } });
      cy.intercept('GET', '**/api/v1/prescriptions*', { statusCode: 200, body: { success: true, data: [] } });
      cy.intercept('GET', '**/api/v1/lab/results*', { statusCode: 200, body: { success: true, data: [] } });

      cy.visit('http://localhost:3000/', {
        onBeforeLoad(win) {
          win.localStorage.setItem('auth_token', 'mock-jwt-token');
        },
      });
      cy.wait('@getProfile');

      cy.get('.nav-user-btn').should('be.visible').click();
      cy.contains(/cerrar sesión/i).should('be.visible').click();

      cy.contains(/iniciar sesión/i).should('be.visible');
      cy.window().its('localStorage').invoke('getItem', 'auth_token').should('be.null');
    });
  });
});
