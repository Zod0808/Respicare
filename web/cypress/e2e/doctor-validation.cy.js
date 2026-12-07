/**
 * CP-EPIC03-009 — Panel del doctor: visualización de predicciones IA pendientes
 * CP-EPIC03-010 — Validación de predicción por el doctor (aprobar/rechazar/ajustar)
 *
 * ISO/IEC/IEEE 29119-3 · EPIC-03 HU-03.3
 *
 * Prueba el panel REAL implementado en /doctor/dashboard
 * (web/src/components/AIAnalysisReview.js), contra la API REAL:
 *   GET  /api/v1/ai-analysis/pending
 *   POST /api/v1/ai-analysis/:id/review
 *   GET  /api/v1/auth/patients?ids=...  (resolución de nombre de paciente)
 * No contra el endpoint ficticio /api/v1/symptoms/history asumido en una
 * versión anterior de este spec.
 */

describe('Doctor — Validación de Predicciones IA (CP-EPIC03-009 / CP-EPIC03-010)', () => {
  const mockToken = 'mock-doctor-token';
  const mockDoctor = {
    _id: '507f1f77bcf86cd799439020',
    name: 'Dr. Roberto Vargas',
    email: 'dr.vargas@respicare.com',
    role: 'doctor',
  };

  // ── Fixtures de análisis de IA (forma real del modelo AIAnalysis) ───────────

  const analysisHigh = {
    _id: '507f1f77bcf86cd799439031',
    patientId: '507f1f77bcf86cd799439041',
    symptoms: [
      { name: 'fiebre', severity: 'severe', duration: '3 días' },
      { name: 'tos', severity: 'moderate', duration: '5 días' },
      { name: 'disnea', severity: 'severe', duration: '2 días' },
    ],
    possibleDiagnoses: [
      { condition: 'Neumonía', probability: 91, recommendations: ['Reposo absoluto', 'Antibióticos recetados', 'Control en 48h'] },
    ],
    urgency: 'critical',
    confidence: 91,
    timestamp: '2026-06-26T08:00:00.000Z',
  };

  const analysisMed = {
    _id: '507f1f77bcf86cd799439032',
    patientId: '507f1f77bcf86cd799439042',
    symptoms: [
      { name: 'tos seca', severity: 'moderate', duration: '4 días' },
      { name: 'fiebre baja', severity: 'mild', duration: '2 días' },
    ],
    possibleDiagnoses: [
      { condition: 'Bronquitis', probability: 72, recommendations: ['Reposo', 'Hidratación'] },
    ],
    urgency: 'medium',
    confidence: 72,
    timestamp: '2026-06-26T09:00:00.000Z',
  };

  const analysisLow = {
    _id: '507f1f77bcf86cd799439033',
    patientId: '507f1f77bcf86cd799439043',
    symptoms: [
      { name: 'sibilancias', severity: 'mild', duration: '1 día' },
      { name: 'disnea leve', severity: 'mild', duration: '1 día' },
    ],
    possibleDiagnoses: [
      { condition: 'Asma', probability: 45, recommendations: ['Broncodilatador de rescate'] },
    ],
    urgency: 'low',
    confidence: 45,
    timestamp: '2026-06-26T10:00:00.000Z',
  };

  const allAnalyses = [analysisHigh, analysisMed, analysisLow];

  const patientNames = {
    [analysisHigh.patientId]: 'María López',
    [analysisMed.patientId]: 'Carlos Torres',
    [analysisLow.patientId]: 'Ana Flores',
  };

  const pendingResponse = (list) => ({
    success: true,
    message: 'Análisis de IA pendientes obtenidos correctamente',
    data: list,
    pagination: { total: list.length, page: 1, limit: 10, totalPages: 1 },
  });

  // ── Setup global ─────────────────────────────────────────────────────────────

  beforeEach(() => {
    cy.window().then((win) => {
      win.localStorage.setItem('auth_token', mockToken);
      win.localStorage.setItem('auth_user', JSON.stringify(mockDoctor));
    });

    cy.intercept('GET', '**/api/v1/auth/profile', {
      statusCode: 200,
      body: { success: true, data: mockDoctor },
    }).as('getProfile');

    cy.intercept('GET', '**/api/v1/auth/patients*', (req) => {
      const idsParam = req.query.ids || '';
      const ids = String(idsParam).split(',').filter(Boolean);
      const data = ids
        .filter((id) => patientNames[id])
        .map((id) => ({ _id: id, name: patientNames[id] }));
      req.reply({ statusCode: 200, body: { success: true, data } });
    }).as('getPatientNames');
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // CP-EPIC03-009 — Visualización de análisis pendientes
  // ══════════════════════════════════════════════════════════════════════════════

  describe('CP-EPIC03-009 — Análisis de IA pendientes de revisión', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/api/v1/ai-analysis/pending*', {
        statusCode: 200,
        body: pendingResponse(allAnalyses),
      }).as('getPending');

      cy.visit('http://localhost:3000/doctor/dashboard');
    });

    it('CP-009-01: carga el panel de análisis en menos de 2 segundos', () => {
      const start = Date.now();
      cy.wait('@getPending').then(() => {
        const elapsed = Date.now() - start;
        expect(elapsed).to.be.lessThan(2000);
      });
      cy.contains(/panel del doctor/i).should('be.visible');
    });

    it('CP-009-02: muestra los 3 análisis pendientes', () => {
      cy.wait(['@getPending', '@getPatientNames']);
      cy.contains('María López').should('be.visible');
      cy.contains('Carlos Torres').should('be.visible');
      cy.contains('Ana Flores').should('be.visible');
    });

    it('CP-009-03: muestra el diagnóstico principal para cada paciente', () => {
      cy.wait('@getPending');
      cy.contains('Neumonía').should('be.visible');
      cy.contains('Bronquitis').should('be.visible');
      cy.contains('Asma').should('be.visible');
    });

    // Badges de confianza (verde >= 85 / amber 60-84 / rojo < 60)

    it('CP-009-04: badge verde (status-normal) para confianza >= 85 (91%)', () => {
      cy.wait('@getPending');
      cy.contains('91%').should('have.class', 'status-normal');
    });

    it('CP-009-05: badge amber (status-low) para confianza 60-84 (72%)', () => {
      cy.wait('@getPending');
      cy.contains('72%').should('have.class', 'status-low');
    });

    it('CP-009-06: badge rojo (status-critical) para confianza < 60 (45%)', () => {
      cy.wait('@getPending');
      cy.contains('45%').should('have.class', 'status-critical');
    });

    // Vista de detalle

    it('CP-009-07: al seleccionar un análisis muestra los síntomas originales', () => {
      cy.wait('@getPending');
      cy.contains('María López').click();
      cy.contains('fiebre').should('be.visible');
      cy.contains('tos').should('be.visible');
      cy.contains('disnea').should('be.visible');
    });

    it('CP-009-08: el detalle incluye las recomendaciones de la IA', () => {
      cy.wait('@getPending');
      cy.contains('María López').click();
      cy.contains('Reposo absoluto').should('be.visible');
      cy.contains('Antibióticos recetados').should('be.visible');
    });

    // Casos borde

    it('CP-009-09: muestra estado vacío si no hay análisis pendientes', () => {
      cy.intercept('GET', '**/api/v1/ai-analysis/pending*', {
        statusCode: 200,
        body: pendingResponse([]),
      }).as('emptyPending');

      cy.visit('http://localhost:3000/doctor/dashboard');
      cy.wait('@emptyPending');
      cy.contains(/no hay análisis de ia pendientes/i).should('be.visible');
    });

    it('CP-009-10: muestra mensaje de error si falla la carga (500)', () => {
      cy.intercept('GET', '**/api/v1/ai-analysis/pending*', {
        statusCode: 500,
        body: { success: false, message: 'Error interno del servidor' },
      }).as('failedLoad');

      cy.visit('http://localhost:3000/doctor/dashboard');
      cy.wait('@failedLoad');
      cy.contains(/error/i).should('be.visible');
    });

    it('CP-009-11: cierra la sesión y redirige a login si el token es inválido (401)', () => {
      cy.intercept('GET', '**/api/v1/ai-analysis/pending*', {
        statusCode: 401,
        body: { success: false, message: 'No autorizado' },
      }).as('unauthorized');

      cy.visit('http://localhost:3000/doctor/dashboard');
      cy.wait('@unauthorized');
      cy.url().should('include', '/login');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // CP-EPIC03-010 — Flujo de validación médica: aprobar / rechazar / ajustar
  // ══════════════════════════════════════════════════════════════════════════════

  describe('CP-EPIC03-010 — Flujo de validación médica', () => {
    beforeEach(() => {
      cy.intercept('GET', '**/api/v1/ai-analysis/pending*', {
        statusCode: 200,
        body: pendingResponse(allAnalyses),
      }).as('getPending');

      cy.visit('http://localhost:3000/doctor/dashboard');
      cy.wait('@getPending');
    });

    // ── Caso A: Aprobar ───────────────────────────────────────────────────────

    it('CP-010-01: aprobar envía decision=approved con firma electrónica', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisHigh._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisHigh, review: { status: 'approved' } } },
      }).as('approveAnalysis');

      cy.contains('María López').click();
      cy.contains('✓ Aprobar').click();
      cy.get('.ai-review-submit').click();
      cy.wait('@approveAnalysis');

      cy.get('@approveAnalysis').its('request.body').should((body) => {
        expect(body).to.have.property('decision', 'approved');
        expect(body.signature).to.have.property('signatureMethod', 'typed');
        expect(body.signature.signatureData).to.be.a('string').and.not.be.empty;
      });

      cy.contains(/aprobado correctamente/i).should('be.visible');
    });

    it('CP-010-02: después de aprobar, el análisis desaparece de la lista de pendientes', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisHigh._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisHigh, review: { status: 'approved' } } },
      }).as('approveAnalysis');

      cy.contains('María López').click();
      cy.contains('✓ Aprobar').click();
      cy.get('.ai-review-submit').click();
      cy.wait('@approveAnalysis');

      cy.contains('María López').should('not.exist');
    });

    it('CP-010-03: la firma electrónica viene pre-rellenada con el nombre del médico de sesión', () => {
      cy.contains('María López').click();
      cy.contains('✓ Aprobar').click();
      cy.get('.ai-review-form .ai-review-field input[type="text"]')
        .last()
        .should('have.value', mockDoctor.name);
    });

    // ── Caso B: Rechazar ──────────────────────────────────────────────────────

    it('CP-010-04: rechazar muestra el campo de comentarios (motivo del rechazo)', () => {
      cy.contains('Ana Flores').click();
      cy.contains('✕ Rechazar').click();
      cy.contains('motivo del rechazo').should('be.visible');
      cy.get('.ai-review-form textarea').should('be.visible');
    });

    it('CP-010-05: rechazo con comentario envía decision=rejected', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisLow._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisLow, review: { status: 'rejected' } } },
      }).as('rejectAnalysis');

      cy.contains('Ana Flores').click();
      cy.contains('✕ Rechazar').click();
      cy.get('.ai-review-form textarea').type('Síntomas no coinciden con Asma — patrón más compatible con Bronquitis aguda');
      cy.get('.ai-review-submit').click();
      cy.wait('@rejectAnalysis');

      cy.get('@rejectAnalysis').its('request.body').should((body) => {
        expect(body).to.have.property('decision', 'rejected');
        expect(body.comments).to.be.a('string').and.not.be.empty;
      });

      cy.contains(/rechazado correctamente/i).should('be.visible');
    });

    // ── Caso C: Ajustar ───────────────────────────────────────────────────────

    it('CP-010-06: ajustar sin diagnóstico ni urgencia ajustada muestra error y no envía la petición', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisMed._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisMed, review: { status: 'adjusted' } } },
      }).as('adjustAttempt');

      cy.contains('Carlos Torres').click();
      cy.contains('✎ Ajustar').click();
      cy.get('.ai-review-submit').click();

      cy.contains(/debe indicar un diagnóstico o una urgencia ajustada/i).should('be.visible');
      cy.get('.ai-review-form').should('exist');
      cy.get('@adjustAttempt.all').should('have.length', 0);
    });

    it('CP-010-07: ajuste con diagnóstico y nota clínica envía decision=adjusted', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisMed._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisMed, review: { status: 'adjusted' } } },
      }).as('adjustAnalysis');

      cy.contains('Carlos Torres').click();
      cy.contains('✎ Ajustar').click();

      cy.get('.ai-review-form input[type="text"]').first().type('Asma');
      cy.get('.ai-review-form textarea').type('Patrón asmático previo — historial familiar');

      cy.get('.ai-review-submit').click();
      cy.wait('@adjustAnalysis');

      cy.get('@adjustAnalysis').its('request.body').should((body) => {
        expect(body).to.have.property('decision', 'adjusted');
        expect(body.adjustedDiagnosis).to.equal('Asma');
        expect(body.comments).to.be.a('string').and.not.be.empty;
      });

      cy.contains(/ajustado correctamente/i).should('be.visible');
    });

    it('CP-010-08: ajuste solo con urgencia ajustada (sin cambiar el diagnóstico) es válido', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisMed._id}/review`, {
        statusCode: 200,
        body: { success: true, data: { ...analysisMed, review: { status: 'adjusted' } } },
      }).as('adjustUrgencyOnly');

      cy.contains('Carlos Torres').click();
      cy.contains('✎ Ajustar').click();

      cy.get('.ai-review-form select').select('high');
      cy.get('.ai-review-submit').click();
      cy.wait('@adjustUrgencyOnly');

      cy.get('@adjustUrgencyOnly').its('request.body').should((body) => {
        expect(body.adjustedUrgency).to.equal('high');
        expect(body).to.not.have.property('adjustedDiagnosis');
      });
    });

    // ── Errores del servidor ──────────────────────────────────────────────────

    it('CP-010-09: error 500 al revisar muestra mensaje de reintento', () => {
      cy.intercept('POST', `**/api/v1/ai-analysis/${analysisHigh._id}/review`, {
        statusCode: 500,
        body: { success: false, message: 'Error al guardar la revisión' },
      }).as('failReview');

      cy.contains('María López').click();
      cy.contains('✓ Aprobar').click();
      cy.get('.ai-review-submit').click();
      cy.wait('@failReview');

      cy.contains(/error del servidor.*intente nuevamente/i).should('be.visible');
    });

    it('CP-010-10: cancelar la decisión vuelve a mostrar los botones de acción sin enviar nada', () => {
      cy.contains('María López').click();
      cy.contains('✓ Aprobar').click();
      cy.get('.ai-review-cancel').click();
      cy.contains('✓ Aprobar').should('be.visible');
      cy.contains('✕ Rechazar').should('be.visible');
      cy.contains('✎ Ajustar').should('be.visible');
    });
  });
});
