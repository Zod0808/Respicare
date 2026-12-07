/**
 * CP-004-01 / CP-004-02 — Listado clínico de emergencias (RF-004)
 *
 * Prueba el panel REAL implementado en /emergency (web/src/pages/EmergencyPage.js),
 * contra la API REAL: GET /api/v1/emergencies?page=&limit= (backend/src/controllers/emergencyController.ts).
 * No contra el formulario de reporte, mapa, historial ni panel de ambulancias
 * ficticios asumidos en una versión anterior de este spec — esas pantallas
 * nunca se implementaron; /emergency es la única ruta real y es exclusiva
 * del staff clínico (doctor/admin), no del paciente.
 */

describe('EmergencyPage — Listado de Emergencias (CP-004)', () => {
  const mockToken = 'mock-doctor-token';
  const mockDoctor = {
    _id: '507f1f77bcf86cd799439020',
    name: 'Dr. Roberto Vargas',
    email: 'dr.vargas@respicare.com',
    role: 'doctor',
  };

  const emergencyRecord = {
    emergencyId: 'emerg-001',
    _id: 'emerg-001',
    id: 'emerg-001',
    patientName: 'Paciente Crítico',
    patientId: '507f1f77bcf86cd799439011',
    chiefComplaint: 'Dificultad respiratoria severa',
    severity: 'critical',
    status: 'active',
    createdAt: '2026-06-26T08:00:00.000Z',
  };

  beforeEach(() => {
    cy.window().then((win) => {
      win.localStorage.setItem('auth_token', mockToken);
      win.localStorage.setItem('auth_user', JSON.stringify(mockDoctor));
    });

    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: { success: true, data: mockDoctor },
    }).as('getProfile');
  });

  describe('Acceso y layout', () => {
    it('muestra la tabla de emergencias con sus columnas', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', {
        statusCode: 200,
        body: { success: true, data: [emergencyRecord], total: 1, pagination: { page: 1, limit: 10, total: 1 } },
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.contains('🚨 Emergencias').should('be.visible');
      cy.contains('1 registros').should('be.visible');
      ['Paciente', 'Motivo Principal', 'Severidad', 'Estado', 'Fecha'].forEach((header) => {
        cy.get('.clinical-table thead').should('contain.text', header);
      });
    });

    it('muestra un mensaje vacío cuando no hay emergencias', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', {
        statusCode: 200,
        body: { success: true, data: [], total: 0, pagination: { page: 1, limit: 10, total: 0 } },
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.contains('No se encontraron emergencias').should('be.visible');
    });

    it('muestra un mensaje de error si la petición falla', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', { statusCode: 500, body: {} }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.contains('Error al cargar emergencias.').should('be.visible');
    });
  });

  describe('Datos de cada registro', () => {
    it('muestra paciente, motivo, severidad y estado del registro', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', {
        statusCode: 200,
        body: { success: true, data: [emergencyRecord], total: 1, pagination: { page: 1, limit: 10, total: 1 } },
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.get('.clinical-table tbody tr').within(() => {
        cy.contains(emergencyRecord.patientName);
        cy.contains(emergencyRecord.chiefComplaint);
        cy.contains('Crítica');
        cy.contains('active');
      });
    });

    it('usa valores por defecto cuando faltan campos opcionales', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', {
        statusCode: 200,
        body: {
          success: true,
          data: [{ emergencyId: 'emerg-002', _id: 'emerg-002' }],
          total: 1,
          pagination: { page: 1, limit: 10, total: 1 },
        },
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.get('.clinical-table tbody tr').within(() => {
        cy.get('td').eq(0).should('contain.text', '—');
        cy.get('td').eq(1).should('contain.text', '—');
        cy.contains('Media');
        cy.contains('Pendiente');
        cy.get('td').eq(4).should('contain.text', '—');
      });
    });
  });

  describe('Paginación', () => {
    it('oculta los controles de paginación cuando todo cabe en una página', () => {
      cy.intercept('GET', '**/api/v1/emergencies*', {
        statusCode: 200,
        body: { success: true, data: [emergencyRecord], total: 1, pagination: { page: 1, limit: 10, total: 1 } },
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.get('.clinical-pagination').should('not.exist');
    });

    it('muestra controles y avanza a la página siguiente', () => {
      const page1 = Array.from({ length: 10 }, (_, i) => ({
        ...emergencyRecord,
        emergencyId: `emerg-p1-${i}`,
        _id: `emerg-p1-${i}`,
      }));

      cy.intercept('GET', '**/api/v1/emergencies*', (req) => {
        const page = req.query.page || '1';
        req.reply({
          statusCode: 200,
          body: { success: true, data: page1, total: 15, pagination: { page: Number(page), limit: 10, total: 15 } },
        });
      }).as('getEmergencies');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getEmergencies');

      cy.get('.clinical-pagination').should('be.visible');
      cy.contains('Página 1 de 2');
      cy.contains('← Anterior').should('be.disabled');

      cy.contains('Siguiente →').click();
      cy.contains('Página 2 de 2').should('be.visible');
      // React.StrictMode duplica el fetch inicial en desarrollo, así que se
      // valida contra todas las interceptaciones en vez de asumir orden.
      cy.get('@getEmergencies.all').then((interceptions) => {
        const urls = interceptions.map((i) => i.request.url);
        expect(urls.some((u) => u.includes('page=2'))).to.be.true;
      });
    });
  });

  describe('Control de acceso', () => {
    it('redirige fuera de /emergency si el usuario autenticado no es staff clínico', () => {
      const mockPatient = { _id: 'pat-1', name: 'Paciente', email: 'patient@respicare.com', role: 'patient' };
      cy.window().then((win) => {
        win.localStorage.setItem('auth_user', JSON.stringify(mockPatient));
      });
      cy.intercept('GET', '**/api/v1/auth/profile', {
        statusCode: 200,
        body: { success: true, data: mockPatient },
      }).as('getPatientProfile');

      cy.visit('http://localhost:3000/emergency');
      cy.wait('@getPatientProfile');

      cy.location('pathname').should('eq', '/');
    });
  });
});
