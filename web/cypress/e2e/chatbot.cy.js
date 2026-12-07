/**
 * E2E Tests for the Chatbot (components/ChatBotEnhanced.js).
 * Always rendered on Home (not role/auth-gated). On mount it inits a session
 * via POST {LEGACY_API_BASE}/chat-conversations (http://localhost:3001/api,
 * note: NOT /api/v1), then sends each user turn to POST {AI_BASE_URL}/analyze
 * (http://localhost:8000/api/v1 - a different host/base than the backend).
 * Input is a <textarea>; the send button has no text, only
 * aria-label="Enviar mensaje".
 */

describe('Chatbot E2E Tests', () => {
  beforeEach(() => {
    cy.intercept('POST', 'http://localhost:3001/api/chat-conversations', {
      statusCode: 201,
      body: { success: true, data: { sessionId: 'mock-session-id' } },
    }).as('initSession');

    cy.intercept('POST', 'http://localhost:3001/api/chat-conversations/*/messages', {
      statusCode: 201,
      body: { success: true },
    }).as('saveMessage');

    cy.visit('http://localhost:3000/');
    cy.wait('@initSession');
  });

  it('should display the chatbot with a greeting message', () => {
    cy.contains(/soy tu asistente médico de respicare/i).should('be.visible');
    cy.get('textarea[placeholder]').should('be.visible');
    cy.get('[aria-label="Enviar mensaje"]').should('be.visible');
  });

  it('should send a message and display the bot response', () => {
    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 200,
      body: { message: 'Gracias por tu consulta. ¿Desde cuándo tienes estos síntomas?' },
    }).as('analyze');

    cy.get('textarea[placeholder]').type('Hola, tengo una consulta');
    cy.get('[aria-label="Enviar mensaje"]').click();

    cy.contains('Hola, tengo una consulta').should('be.visible');
    cy.wait('@analyze');
    cy.contains(/gracias por tu consulta/i).should('be.visible');
  });

  it('should send a message with the Enter key', () => {
    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 200,
      body: { message: 'Respuesta del asistente.' },
    }).as('analyze');

    cy.get('textarea[placeholder]').type('Buenas tardes{enter}');

    cy.wait('@analyze');
    cy.contains(/respuesta del asistente/i).should('be.visible');
  });

  it('should fall back to a default message when no message is returned', () => {
    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 200,
      body: {},
    }).as('analyze');

    cy.get('textarea[placeholder]').type('Algo{enter}');

    cy.wait('@analyze');
    cy.contains(/he procesado tu consulta/i).should('be.visible');
  });

  it('should show a graceful fallback response when the AI service fails', () => {
    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 500,
      body: { error: 'Internal error' },
    }).as('analyzeError');

    cy.get('textarea[placeholder]').type('Tengo tos y fiebre{enter}');

    cy.wait('@analyzeError');
    cy.contains(/gracias por tu consulta sobre enfermedades respiratorias/i).should('be.visible');
  });

  it('should attempt ML symptom analysis when symptom keywords are present', () => {
    cy.intercept('POST', 'http://localhost:3001/api/v1/symptom-analyzer/ml-analyze', {
      statusCode: 200,
      body: { success: true, data: { prediction: 'bajo riesgo' } },
    }).as('mlAnalyze');

    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 200,
      body: { message: 'Entiendo, cuéntame más sobre tu tos y fiebre.' },
    }).as('analyze');

    cy.get('textarea[placeholder]').type('Tengo tos y fiebre desde ayer{enter}');

    cy.wait('@mlAnalyze');
    cy.wait('@analyze');
    cy.contains(/entiendo, cuéntame más/i).should('be.visible');
  });
});
