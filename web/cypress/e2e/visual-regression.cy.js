/**
 * Visual Regression Tests — Cypress Viewport & Screenshot Suite
 *
 * Strategy:
 * - Prueba la misma página en múltiples viewports (mobile, tablet, desktop)
 * - Captura screenshots con cy.screenshot() como línea base visual
 * - Verifica elementos clave presentes en cada viewport
 * - Detecta regresiones en layout responsive
 *
 * Para activar comparación pixel-a-pixel instalar:
 *   npm install --save-dev cypress-image-diff-js
 * y reemplazar cy.screenshot() por cy.compareSnapshot()
 */

// Viewports a probar
const VIEWPORTS = {
  mobile: { width: 375, height: 667, label: 'mobile-375' },
  mobileLarge: { width: 414, height: 896, label: 'mobile-414' },
  tablet: { width: 768, height: 1024, label: 'tablet-768' },
  laptop: { width: 1024, height: 768, label: 'laptop-1024' },
  desktop: { width: 1280, height: 720, label: 'desktop-1280' },
  desktopXL: { width: 1440, height: 900, label: 'desktop-1440' },
};

// The app reads `auth_token`/`auth_user` from localStorage (contexts/AuthContext.js);
// it must be set via onBeforeLoad so it's present before the app's JS runs on mount.
const visitAs = (url, role) => {
  cy.intercept('GET', '**/api/v1/auth/profile', {
    statusCode: 200,
    body: {
      success: true,
      data: { _id: 'visual-test-user', name: 'Visual Test User', email: 'visual@respicare.com', role },
    },
  }).as('getProfile');

  cy.visit(url, {
    onBeforeLoad(win) {
      win.localStorage.setItem('auth_token', 'visual-test-token');
    },
  });
};

// ─── Home Page — multi-viewport visual regression ─────────────────────────────

describe('Visual Regression — Home Page', () => {
  Object.values(VIEWPORTS).forEach(({ width, height, label }) => {
    it(`Home page renders correctly at ${label} (${width}x${height})`, () => {
      cy.viewport(width, height);
      cy.visit('http://localhost:3000');

      // Esperar a que el contenido esté listo
      cy.get('body').should('be.visible');

      // Verificar elementos clave presentes en todos los viewports
      cy.contains('RespiCare').should('be.visible');

      // Capturar screenshot como línea base visual
      cy.screenshot(`home-${label}`, { capture: 'viewport' });
    });
  });
});

// ─── Navbar — multi-viewport visual regression ────────────────────────────────

describe('Visual Regression — Navbar Component', () => {
  const navViewports = [
    VIEWPORTS.mobile,
    VIEWPORTS.tablet,
    VIEWPORTS.desktop,
  ];

  navViewports.forEach(({ width, height, label }) => {
    it(`Navbar renders correctly at ${label}`, () => {
      cy.viewport(width, height);
      cy.visit('http://localhost:3000');

      // Navbar debe ser visible en todos los viewports
      cy.get('nav[role="navigation"]').should('be.visible');
      cy.contains('RespiCare').should('be.visible');

      // Screenshot del componente navbar
      cy.get('nav').screenshot(`navbar-${label}`);
    });
  });

  it('Navbar active link changes visually on route change', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000', 'doctor');
    cy.wait('@getProfile');

    // Home activo
    cy.get('.nav-link.active').should('exist');
    cy.screenshot('navbar-active-home');

    // Navegar a analytics vía el dropdown "Analítica"
    cy.contains('.nav-dropdown-btn', 'Analítica').click();
    cy.contains('.nav-dropdown-item', 'Analítica Epidemiológica').click();
    cy.url().should('include', '/analytics');
    cy.contains('.nav-dropdown-btn', 'Analítica').should('have.class', 'active');
    cy.screenshot('navbar-active-analytics');
  });
});

// ─── Dashboard — multi-viewport visual regression ─────────────────────────────

describe('Visual Regression — Dashboard Page', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/health*', {
      statusCode: 200,
      body: { status: 'ok', version: '1.0.0' },
    }).as('healthCheck');

    // Dashboard also mounts AppointmentCalendar and AlertConsole, which fire
    // their own requests on mount. Unmocked, they 401 against the real dev
    // backend and trigger AuthContext's global auto-logout interceptor,
    // redirecting to /login mid-test.
    cy.intercept('GET', '**/api/v1/appointments*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/auth/doctors*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/alerts*', { statusCode: 200, body: { success: true, data: [] } });
  });

  it('Dashboard renders at desktop (1280px)', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000/dashboard', 'doctor');
    cy.contains(/estado del sistema/i).should('be.visible');
    cy.screenshot('dashboard-desktop');
  });

  it('Dashboard renders at tablet (768px)', () => {
    cy.viewport(VIEWPORTS.tablet.width, VIEWPORTS.tablet.height);
    visitAs('http://localhost:3000/dashboard', 'doctor');
    cy.contains(/estado del sistema/i).should('be.visible');
    cy.screenshot('dashboard-tablet');
  });

  it('Dashboard renders at mobile (375px)', () => {
    cy.viewport(VIEWPORTS.mobile.width, VIEWPORTS.mobile.height);
    visitAs('http://localhost:3000/dashboard', 'doctor');
    cy.contains(/estado del sistema/i).should('be.visible');
    cy.screenshot('dashboard-mobile');
  });

  it('Dashboard shows loading state initially', () => {
    // Hold the health-check response open indefinitely (instead of a fixed
    // delay) so the spinner assertion can't race a real timer - the request
    // only resolves once this test explicitly releases it below.
    let releaseHealth;
    const healthGate = new Promise((resolve) => {
      releaseHealth = resolve;
    });
    cy.intercept('GET', '**/health*', (req) => {
      return healthGate.then(() => {
        req.reply({ statusCode: 200, body: { status: 'ok' } });
      });
    }).as('slowHealth');

    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000/dashboard', 'doctor');

    // Loading indicator should be visible before data loads
    cy.get('.loading .spinner').should('exist');
    cy.screenshot('dashboard-loading-state');
    cy.then(() => releaseHealth());
  });
});

// ─── Analytics — multi-viewport visual regression ────────────────────────────

describe('Visual Regression — Analytics Page', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/analytics/dashboard', {
      statusCode: 200,
      body: {
        success: true,
        data: {
          overview: { totalReports: 100, recentReports: 15, urgentReports: 4, totalConversations: 50 },
          distributions: { severity: [], category: [] },
          topDistricts: [],
        },
      },
    }).as('getDashboard');

    cy.intercept('GET', '**/api/v1/analytics/ml/monitoring*', {
      statusCode: 200,
      body: { success: true, data: {} },
    }).as('getMlMonitoring');

    cy.intercept('GET', '**/api/v1/ml/experiments*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getMlExperiments');
  });

  it('Analytics page renders at desktop', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000/analytics', 'doctor');
    cy.get('body').should('be.visible');
    cy.screenshot('analytics-desktop');
  });

  it('Analytics page renders at tablet', () => {
    cy.viewport(VIEWPORTS.tablet.width, VIEWPORTS.tablet.height);
    visitAs('http://localhost:3000/analytics', 'doctor');
    cy.get('body').should('be.visible');
    cy.screenshot('analytics-tablet');
  });

  it('Analytics page renders at mobile', () => {
    cy.viewport(VIEWPORTS.mobile.width, VIEWPORTS.mobile.height);
    visitAs('http://localhost:3000/analytics', 'doctor');
    cy.get('body').should('be.visible');
    cy.screenshot('analytics-mobile');
  });
});

// ─── Theme — visual regression dark vs light mode ────────────────────────────

describe('Visual Regression — Theme Dark/Light Mode', () => {
  it('should capture light mode screenshot', () => {
    cy.visit('http://localhost:3000');
    cy.window().then((win) => {
      win.localStorage.setItem('theme-mode', 'light');
    });
    cy.reload();
    cy.get('body').should('have.class', 'theme-light');
    cy.screenshot('theme-light-mode');
  });

  it('should capture dark mode screenshot after toggle', () => {
    cy.visit('http://localhost:3000');

    // Click theme toggle if present
    cy.get('.theme-toggle, button[aria-label*="tema"], button[aria-label*="dark"]').then(
      ($btn) => {
        if ($btn.length > 0) {
          cy.wrap($btn.first()).click();
          cy.get('body').should('have.class', 'theme-dark');
          cy.screenshot('theme-dark-mode');
        }
      }
    );
  });

  it('should capture screenshot with dark class on body', () => {
    cy.visit('http://localhost:3000');
    cy.window().then((win) => {
      win.localStorage.setItem('theme-mode', 'dark');
    });
    cy.reload();
    cy.screenshot('theme-dark-body-class');
  });
});

// ─── Chatbot — visual regression del estado inicial ──────────────────────────

describe('Visual Regression — ChatBot Visual States', () => {
  beforeEach(() => {
    cy.intercept('POST', 'http://localhost:3001/api/chat-conversations', {
      statusCode: 201,
      body: { success: true, data: { sessionId: 'visual-session-001' } },
    }).as('initSession');

    cy.intercept('POST', 'http://localhost:3001/api/chat-conversations/*/messages', {
      statusCode: 201,
      body: { success: true },
    }).as('saveMessage');
  });

  it('should capture chatbot initial state at desktop', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    cy.visit('http://localhost:3000');
    cy.wait('@initSession');
    cy.contains('RespiCare').should('be.visible');
    cy.screenshot('chatbot-initial-desktop');
  });

  it('should capture chatbot initial state at mobile', () => {
    cy.viewport(VIEWPORTS.mobile.width, VIEWPORTS.mobile.height);
    cy.visit('http://localhost:3000');
    cy.wait('@initSession');
    cy.screenshot('chatbot-initial-mobile');
  });

  it('should capture chatbot with user message', () => {
    cy.intercept('POST', 'http://localhost:8000/api/v1/analyze', {
      statusCode: 200,
      body: { message: 'Entiendo que tienes tos. ¿Cuánto tiempo llevas con este síntoma?' },
    }).as('chatResponse');

    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    cy.visit('http://localhost:3000');
    cy.wait('@initSession');

    cy.get('textarea[placeholder]').type('Tengo tos y fiebre');
    cy.get('[aria-label="Enviar mensaje"]').click();

    cy.contains('Tengo tos y fiebre').should('be.visible');
    cy.wait('@chatResponse');
    cy.screenshot('chatbot-with-user-message');
  });
});

// ─── Symptom Report Form — visual regression ─────────────────────────────────

describe('Visual Regression — Symptom Report Form', () => {
  beforeEach(() => {
    // The "Reportar síntomas" entry point lives in PatientQuickAccess, which
    // is only rendered for authenticated patients and fires these endpoints
    // on mount - unmocked they'd 401 and auto-logout the test user.
    cy.intercept('GET', '**/api/v1/appointments/me/upcoming*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/prescriptions*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/lab/results*', { statusCode: 200, body: { success: true, data: [] } });
  });

  it('should capture empty form at desktop', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000', 'patient');

    cy.contains('.quick-access__report-btn', /reportar síntomas/i).click();
    cy.get('.symptom-report-modal').should('be.visible');
    cy.screenshot('symptom-form-empty-desktop');
  });

  it('should capture form with selected symptoms', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000', 'patient');

    cy.contains('.quick-access__report-btn', /reportar síntomas/i).click();
    cy.get('.symptom-report-modal input[type="checkbox"]').first().check();
    cy.screenshot('symptom-form-with-selection');
  });

  it('should capture form at mobile viewport', () => {
    cy.viewport(VIEWPORTS.mobile.width, VIEWPORTS.mobile.height);
    visitAs('http://localhost:3000', 'patient');

    cy.contains('.quick-access__report-btn', /reportar síntomas/i).click();
    cy.get('.symptom-report-modal').should('be.visible');
    cy.screenshot('symptom-form-mobile');
  });
});

// ─── Heatmap — visual regression del mapa ────────────────────────────────────

describe('Visual Regression — Heatmap Page', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/analytics/heatmap*', {
      statusCode: 200,
      body: { success: true, data: [] },
    }).as('getHeatmapData');

    // Mock leaflet map tiles
    cy.intercept('GET', '**/tile.openstreetmap.org/**', {
      statusCode: 200,
      fixture: 'map-tile.png',
    }).as('mapTile');
  });

  it('should capture heatmap page at desktop', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000/heatmap', 'doctor');
    cy.get('body').should('be.visible');
    cy.screenshot('heatmap-desktop');
  });

  it('should capture heatmap page at mobile', () => {
    cy.viewport(VIEWPORTS.mobile.width, VIEWPORTS.mobile.height);
    visitAs('http://localhost:3000/heatmap', 'doctor');
    cy.screenshot('heatmap-mobile');
  });
});

// ─── Error states — visual regression de errores ─────────────────────────────

describe('Visual Regression — Error States', () => {
  it('should redirect unknown routes back to Home', () => {
    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    cy.visit('http://localhost:3000/non-existent-page-xyz', { failOnStatusCode: false });
    cy.url().should('eq', 'http://localhost:3000/');
    cy.contains('RespiCare').should('be.visible');
    cy.screenshot('error-404-redirects-home');
  });

  it('should capture error state when the backend health check is down', () => {
    cy.intercept('GET', '**/health*', {
      statusCode: 503,
      body: { status: 'error', message: 'Service unavailable' },
    }).as('healthError');

    // AppointmentCalendar/AlertConsole also mount on Dashboard - mock them
    // to avoid an unrelated 401 auto-logout before the screenshot is taken.
    cy.intercept('GET', '**/api/v1/appointments*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/auth/doctors*', { statusCode: 200, body: { success: true, data: [] } });
    cy.intercept('GET', '**/api/v1/alerts*', { statusCode: 200, body: { success: true, data: [] } });

    cy.viewport(VIEWPORTS.desktop.width, VIEWPORTS.desktop.height);
    visitAs('http://localhost:3000/dashboard', 'doctor');
    cy.wait('@healthError');

    cy.screenshot('error-service-down');
  });
});
