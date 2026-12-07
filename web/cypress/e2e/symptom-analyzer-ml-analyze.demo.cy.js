/**
 * CP-002-01 (E2E) — Variante "demo" de symptom-analyzer-ml-analyze.cy.js
 * para exposición en vivo: mismas aserciones, pero con tipeo visible y
 * pausas entre pasos para que el público vea cada acción en el navegador
 * real (correr con --headed --browser chrome). No sustituye al spec
 * original (que corre a velocidad normal como parte de la suite).
 */

describe('Symptom Analyzer ML E2E Tests (RF-002 / CP-002-01) — DEMO en vivo', () => {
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
    cy.wait(1500);
  });

  it('CP-002-01 (E2E, demo): envía síntomas válidos desde el chat y renderiza el diagnóstico de /ml-analyze', () => {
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

    cy.wait(1000);
    // Tipeo visible, letra por letra, para que el público vea cómo se
    // escribe el mensaje en el chat.
    cy.get('.chatbot-input textarea').type('Tengo fiebre y tos desde hace dos días', { delay: 90 });
    cy.wait(1500);

    cy.get('.send-button').click();
    cy.wait(1500);

    cy.wait('@mlAnalyze').its('request.body').should((body) => {
      expect(body.symptoms).to.include('fiebre');
      expect(body.symptoms).to.include('tos');
    });
    cy.wait(1500);

    cy.wait('@aiAnalyze');
    cy.wait(1500);

    cy.contains(/bronquitis/i).should('be.visible');
    cy.wait(1000);
    cy.contains('82.0%').should('be.visible');
    cy.wait(2000);
  });
});
