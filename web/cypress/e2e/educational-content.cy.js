/**
 * CP-011-E2E — Contenido Educativo (RF-011: Módulo educativo)
 *
 * Prueba el panel REAL implementado en /educational-content
 * (web/src/components/EducationalContentManagement.js), contra la API REAL:
 *   GET    /api/v1/educational-content
 *   GET    /api/v1/educational-content/:id
 *   GET    /api/v1/educational-content/manage
 *   POST   /api/v1/educational-content
 *   DELETE /api/v1/educational-content/:id
 */

describe('Contenido Educativo E2E Tests (RF-011)', () => {
  const contentFixture = [
    {
      _id: 'content-1',
      title: 'Cómo prevenir el asma',
      summary: 'Consejos para reducir crisis asmáticas.',
      content: 'Evita alérgenos comunes y mantén tu tratamiento al día.',
      category: 'asma',
    },
    {
      _id: 'content-2',
      title: 'Cuidados en EPOC',
      summary: 'Recomendaciones diarias para pacientes con EPOC.',
      content: 'Realiza ejercicios de respiración y evita el humo de tabaco.',
      category: 'epoc',
    },
  ];

  describe('Vista de paciente (contenido personalizado)', () => {
    const mockToken = 'mock-patient-token';
    const mockPatient = {
      _id: '507f1f77bcf86cd799439090',
      name: 'Paciente Educativo',
      email: 'paciente.edu@respicare.com',
      role: 'patient',
    };

    beforeEach(() => {
      cy.window().then((win) => {
        win.localStorage.setItem('auth_token', mockToken);
        win.localStorage.setItem('auth_user', JSON.stringify(mockPatient));
      });

      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: { success: true, data: mockPatient },
      }).as('getProfile');

      cy.intercept('GET', '**/api/v1/educational-content', {
        statusCode: 200,
        body: { success: true, data: contentFixture },
      }).as('getContent');

      cy.visit('/educational-content');
      cy.wait('@getContent');
    });

    it('CP-011-E2E-01: lista el contenido educativo personalizado del paciente', () => {
      cy.contains('Cómo prevenir el asma').should('be.visible');
      cy.contains('Cuidados en EPOC').should('be.visible');
      cy.contains(/administrar contenido/i).should('not.exist');
    });

    it('CP-011-E2E-02: muestra el detalle completo al pulsar "Leer más"', () => {
      cy.intercept('GET', '**/api/v1/educational-content/content-1', {
        statusCode: 200,
        body: { success: true, data: contentFixture[0] },
      }).as('getDetail');

      cy.contains('div.bg-white', 'Cómo prevenir el asma').within(() => {
        cy.contains('button', /leer más/i).click();
      });

      cy.wait('@getDetail');
      cy.contains('Evita alérgenos comunes y mantén tu tratamiento al día.').should('be.visible');
    });
  });

  describe('Vista de staff (administración de contenido)', () => {
    const mockToken = 'mock-staff-token';
    const mockStaff = {
      _id: '507f1f77bcf86cd799439091',
      name: 'Dr. Educativo',
      email: 'dr.educativo@respicare.com',
      role: 'doctor',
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

      cy.intercept('GET', '**/api/v1/educational-content', {
        statusCode: 200,
        body: { success: true, data: contentFixture },
      }).as('getContent');

      cy.visit('/educational-content');
      cy.wait('@getContent');
    });

    it('CP-011-E2E-03: el personal médico puede ver el botón de administración y listar contenido en modo gestión', () => {
      cy.intercept('GET', '**/api/v1/educational-content/manage', {
        statusCode: 200,
        body: { success: true, data: contentFixture },
      }).as('getManageContent');

      cy.contains('button', /administrar contenido/i).click();
      cy.wait('@getManageContent');

      cy.contains('button', /nuevo artículo/i).should('be.visible');
      cy.contains('button', /eliminar/i).should('be.visible');
    });

    it('CP-011-E2E-04: crea un nuevo artículo educativo', () => {
      cy.intercept('GET', '**/api/v1/educational-content/manage', {
        statusCode: 200,
        body: { success: true, data: contentFixture },
      }).as('getManageContent');
      cy.intercept('POST', '**/api/v1/educational-content', {
        statusCode: 201,
        body: { success: true, data: { _id: 'content-3', ...contentFixture[0] } },
      }).as('createContent');

      cy.contains('button', /administrar contenido/i).click();
      cy.wait('@getManageContent');
      cy.contains('button', /nuevo artículo/i).click();

      cy.get('input[required]').first().type('Vacunación contra la influenza');
      cy.get('textarea').first().type('Resumen sobre la campaña de vacunación.');
      cy.get('textarea').last().type('Acércate a tu centro de salud para vacunarte cada año.');

      cy.contains('button', /crear artículo/i).click();

      cy.wait('@createContent');
    });

    it('CP-011-E2E-05 salida 4 (error de infraestructura): la lista personalizada no se rompe si el backend falla', () => {
      cy.intercept('GET', '**/api/v1/educational-content', {
        statusCode: 500,
      }).as('getContentFail');

      cy.visit('/educational-content');
      cy.wait('@getContentFail');

      cy.contains(/no hay contenido educativo disponible/i).should('be.visible');
    });
  });
});
