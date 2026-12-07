/**
 * CP-002-E2E — Formulario de Reporte de Síntomas (RF-002: Diagnóstico
 * inteligente de síntomas, canal comunitario/anónimo)
 *
 * Prueba el flujo REAL: Home -> botón "Reportar síntomas" (panel
 * PatientQuickAccess, visible solo para pacientes autenticados) -> modal
 * SymptomReportForm -> POST /api/v1/symptom-reports.
 *
 * Nota histórica: una versión anterior de este spec visitaba Home sin
 * autenticar ninguna sesión, por lo que el botón "Reportar síntomas"
 * (gateado por isAuthenticated && role === 'patient' en Home.js) nunca se
 * renderizaba y el 100% de sus pruebas fallaba por timeout.
 */

describe('Symptom Report Form E2E Tests (RF-002)', () => {
  const mockToken = 'mock-patient-token';
  const mockPatient = {
    _id: '507f1f77bcf86cd799439070',
    name: 'Paciente de Prueba',
    email: 'paciente@respicare.com',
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

    // El panel de accesos rápidos del paciente carga estas 3 llamadas en
    // background; se stubean para que no dependan de un backend real.
    cy.intercept('GET', '**/api/v1/appointments/me/upcoming', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getUpcoming');
    cy.intercept('GET', '**/api/v1/prescriptions*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getPrescriptions');
    cy.intercept('GET', '**/api/v1/lab/results*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getLabResults');

    cy.visit('/');
  });

  it('CP-002-E2E-01: abre el formulario de reporte de síntomas', () => {
    cy.contains(/reportar síntomas/i).click();
    cy.contains(/reportar síntomas/i).should('be.visible');
    cy.get('#symptom-district').should('be.visible');
  });

  it('CP-002-E2E-02: completa y envía un reporte de síntomas', () => {
    cy.intercept('POST', '**/symptom-reports', {
      statusCode: 201,
      body: { success: true, message: 'Reporte enviado exitosamente' },
    }).as('submitReport');

    cy.contains(/reportar síntomas/i).click();

    cy.get('#symptom-district').select('Centro de Tacna');
    cy.get('#symptom-address').type('Av. Principal 123');
    cy.contains('.symptom-checkbox', 'Tos seca').find('input[type="checkbox"]').check({ force: true });

    cy.contains('button', /enviar reporte/i).click();

    cy.wait('@submitReport');
    cy.contains(/exitosamente/i).should('be.visible');
  });

  it('CP-002-E2E-03 (validación): exige al menos un síntoma', () => {
    // El <select> de distrito tiene `required`, por lo que la validación
    // nativa del navegador bloquea el submit (y el handler de React nunca
    // se ejecuta) si se deja vacío; por eso se selecciona un distrito aquí
    // para poder ejercitar la segunda validación propia del formulario
    // (síntomas), que sí corre dentro de handleSubmit.
    cy.contains(/reportar síntomas/i).click();
    cy.get('#symptom-district').select('Centro de Tacna');

    cy.contains('button', /enviar reporte/i).click();

    cy.contains(/por favor selecciona al menos un síntoma/i).should('be.visible');
  });
});
