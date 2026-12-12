/**
 * CP-002-01 (E2E) — Envío de síntomas válidos a través del chat
 * (RF-002: diagnóstico inteligente de síntomas, POST
 * /api/v1/symptom-analyzer/ml-analyze).
 *
 * Cierra el único gap pendiente de CP-002-01 en el plan de pruebas
 * (Documentation/laboratorios/Lab02_Plan_de_Pruebas_RespiCare.md): hasta
 * esta suite, ningún spec de Cypress ejercitaba /ml-analyze —
 * symptom-report.cy.js prueba un endpoint distinto (/symptom-reports,
 * reporte comunitario). Prueba el flujo REAL del navegador: Home ->
 * ChatBotEnhanced -> textarea/botón enviar -> POST /ml-analyze -> render
 * del diagnóstico recibido.
 */

describe('Symptom Analyzer ML E2E Tests (RF-002 / CP-002-01)', () => {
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

    // El panel de accesos rápidos del paciente (PatientQuickAccess) carga
    // estas 3 llamadas en background al montar Home; se stubean para que
    // no dependan de un backend real.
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

    // ChatBotEnhanced inicializa una sesión de chat al montar.
    cy.intercept('POST', '**/chat-conversations', {
      statusCode: 201,
      body: { success: true, data: { sessionId: 'mock-session-id' } },
    }).as('initSession');
    cy.intercept('POST', '**/chat-conversations/*/messages', {
      statusCode: 200,
      body: { success: true },
    }).as('saveMessage');

    cy.visit('/');
    cy.wait('@initSession');
  });

  it('CP-002-01 (E2E): envía síntomas válidos desde el chat y renderiza el diagnóstico de /ml-analyze', () => {
    // Misma respuesta ML usada por CP-002-01 en
    // symptomAnalyzerController.test.ts (mockMlResult()), para que esta
    // prueba de aceptación sea consistente con la evidencia de integración
    // ya citada en el plan de pruebas.
    cy.intercept('POST', '**/symptom-analyzer/ml-analyze', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          disease: 'bronquitis',
          confidence: 0.82,
          urgency_level: 'medium',
          top_3_predictions: [],
          needs_medical_attention: true,
          timestamp: new Date().toISOString(),
          aiAnalysisId: '507f1f77bcf86cd799439099',
          reviewQueued: true,
        },
      },
    }).as('mlAnalyze');

    cy.intercept('POST', '**/analyze', {
      statusCode: 200,
      body: {
        message: 'Gracias, estoy revisando tus síntomas.',
        urgency_level: 'medium',
        symptom_count: 2,
        symptom_categories: ['respiratorio'],
      },
    }).as('aiAnalyze');

    cy.get('.chatbot-input textarea').type('Tengo fiebre y tos desde hace dos días');
    cy.get('.send-button').click();

    cy.wait('@mlAnalyze').its('request.body').should((body) => {
      expect(body.symptoms).to.include('fiebre');
      expect(body.symptoms).to.include('tos');
    });
    cy.wait('@aiAnalyze');

    cy.contains(/bronquitis/i).should('be.visible');
    cy.contains('82.0%').should('be.visible');
  });

  it('CP-004-02 (negativo): un síntoma leve no dispara la recomendación de atención médica', () => {
    cy.intercept('POST', '**/symptom-analyzer/ml-analyze', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          disease: 'resfriado_comun',
          confidence: 0.6,
          urgency_level: 'low',
          top_3_predictions: [],
          needs_medical_attention: false,
          timestamp: new Date().toISOString(),
          aiAnalysisId: '507f1f77bcf86cd799439098',
          reviewQueued: false,
        },
      },
    }).as('mlAnalyze');

    cy.intercept('POST', '**/analyze', {
      statusCode: 200,
      body: {
        message: 'Gracias, estoy revisando tus síntomas.',
        urgency_level: 'low',
        symptom_count: 1,
        symptom_categories: ['respiratorio'],
      },
    }).as('aiAnalyze');

    cy.get('.chatbot-input textarea').type('Tengo congestión nasal');
    cy.get('.send-button').click();

    cy.wait('@mlAnalyze').its('request.body').should((body) => {
      expect(body.symptoms).to.include('congestión');
      expect(body.symptoms).to.include('nasal');
    });
    cy.wait('@aiAnalyze');

    cy.contains(/urgencia:\s*LOW/i).should('be.visible');
    cy.contains(/IMPORTANTE.*consultar con un médico/i).should('not.exist');
  });
});
