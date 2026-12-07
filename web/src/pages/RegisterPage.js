/**
 * Nombre de Objeto: RegisterPage
 * Fecha de Creación: 2026-05-04
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-001 - Gestión de usuarios
 * Descripción: Página de registro. Valida la fortaleza de la contraseña en
 * cliente y crea la cuenta llamando a AuthContext.register() según el rol elegido.
 */
import React, { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { EyeIcon } from './LoginPage';
import './LoginPage.css';

// El autorregistro público solo crea cuentas de paciente. Las cuentas de
// médico/administrador las crea un administrador desde el panel de gestión
// de usuarios (AdminPage), que llama al endpoint protegido POST /auth/users.
const BENEFITS = [
  'Datos médicos cifrados y seguros',
  'Acceso desde cualquier dispositivo',
  'Seguimiento clínico personalizado',
  'Reportes e indicadores en tiempo real',
];

const RegisterPage = () => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPwd, setShowPwd]         = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError]             = useState('');
  const [loading, setLoading]         = useState(false);

  const { register, isAuthenticated, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Reglas de fortaleza de contraseña — se muestran como checklist en vivo
  // para que el usuario las vea ANTES de enviar, en vez de descubrirlas
  // una por una a través de errores sucesivos tras cada intento fallido.
  const pwdChecks = [
    { label: 'Al menos 8 caracteres', met: form.password.length >= 8 },
    { label: 'Una letra mayúscula', met: /[A-Z]/.test(form.password) },
    { label: 'Un número', met: /[0-9]/.test(form.password) },
    { label: 'Un carácter especial (!@#$%...)', met: /[^A-Za-z0-9]/.test(form.password) },
  ];

  if (!authLoading && isAuthenticated) {
    const dest = ['doctor', 'admin'].includes(user?.role) ? '/dashboard' : '/';
    return <Navigate to={dest} replace />;
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Valida fortaleza de contraseña en cliente y, si pasa, registra al usuario
  // llamando a AuthContext.register() con el rol seleccionado.
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (!/[A-Z]/.test(form.password)) {
      setError('La contraseña debe contener al menos una letra mayúscula.');
      return;
    }
    if (!/[0-9]/.test(form.password)) {
      setError('La contraseña debe contener al menos un número.');
      return;
    }
    if (!/[^A-Za-z0-9]/.test(form.password)) {
      setError('La contraseña debe contener al menos un carácter especial (ej: !@#$%).');
      return;
    }
    if (!consentAccepted) {
      setError('Debes aceptar el consentimiento de tratamiento de datos para registrarte.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register(form.name, form.email, form.password, 'patient', consentAccepted);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrarse. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* ── Panel izquierdo — branding ── */}
      <aside className="login-brand" aria-hidden="true">
        <div className="login-brand__rings">
          <span className="login-brand__ring login-brand__ring--1" />
          <span className="login-brand__ring login-brand__ring--2" />
          <span className="login-brand__ring login-brand__ring--3" />
        </div>
        <div className="login-brand__inner">
          <span className="login-brand__eyebrow">Nuevo registro</span>
          <div className="login-brand__logo">
            <span className="login-brand__name">RespiCare</span>
          </div>
          <p className="login-brand__tagline">
            Únete a la plataforma clínica más completa para el manejo de enfermedades respiratorias.
          </p>
          <ol className="login-brand__list">
            {BENEFITS.map((text, i) => (
              <li
                key={i}
                className="login-brand__list-item"
                style={{ animationDelay: `${0.4 + i * 0.1}s` }}
              >
                <span className="login-brand__list-index">{String(i + 1).padStart(2, '0')}</span>
                <span className="login-brand__list-text">{text}</span>
              </li>
            ))}
          </ol>
          <div className="login-brand__badge">
            Sistema certificado · Datos encriptados · HIPAA-ready
          </div>
        </div>
      </aside>

      {/* ── Panel derecho — formulario ── */}
      <section className="login-form-panel">
        <div className="login-form-card" style={{ maxWidth: 480 }}>
          <div className="login-form-header">
            <span className="login-form-eyebrow">Crea tu cuenta</span>
            <h1 className="login-form-title">Crear cuenta</h1>
            <p className="login-form-subtitle">Completa tus datos para registrarte en RespiCare</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form" noValidate>
            {error && (
              <div className="login-error" role="alert" aria-live="polite">
                <span className="login-error__icon" aria-hidden="true">!</span>
                {error}
              </div>
            )}

            {/* Nombre */}
            <div className="login-field">
              <label htmlFor="reg-name">Nombre completo</label>
              <div className="login-input-wrap">
                <input
                  id="reg-name"
                  type="text"
                  value={form.name}
                  onChange={set('name')}
                  placeholder="Juan Pérez"
                  required
                  autoFocus
                  autoComplete="name"
                />
              </div>
            </div>

            {/* Email */}
            <div className="login-field">
              <label htmlFor="reg-email">Correo electrónico</label>
              <div className="login-input-wrap">
                <input
                  id="reg-email"
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="usuario@ejemplo.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Contraseña */}
            <div className="login-field">
              <label htmlFor="reg-password">Contraseña</label>
              <div className="login-input-wrap">
                <input
                  id="reg-password"
                  type={showPwd ? 'text' : 'password'}
                  value={form.password}
                  onChange={set('password')}
                  placeholder="Crea una contraseña segura"
                  required
                  autoComplete="new-password"
                  aria-describedby="reg-password-hints"
                />
                <button
                  type="button"
                  className="login-pwd-toggle"
                  onClick={() => setShowPwd(v => !v)}
                  aria-label={showPwd ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  <EyeIcon open={showPwd} />
                </button>
              </div>
              <ul id="reg-password-hints" className="login-pwd-hints">
                {pwdChecks.map(({ label, met }) => (
                  <li key={label} className={met ? 'is-met' : ''}>
                    <span aria-hidden="true">{met ? '✓' : '○'}</span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            {/* Confirmar contraseña */}
            <div className="login-field">
              <label htmlFor="reg-confirm">Confirmar contraseña</label>
              <div className="login-input-wrap">
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={set('confirmPassword')}
                  placeholder="Repite tu contraseña"
                  required
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="login-pwd-toggle"
                  onClick={() => setShowConfirm(v => !v)}
                  aria-label={showConfirm ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
            </div>

            {/* Consentimiento informado de tratamiento de datos — obligatorio
                para autorregistrarse (requisito previo a pruebas con público
                general/médicos: RF-001 ahora exige esta aceptación). */}
            <div className="login-field">
              <label htmlFor="reg-consent" style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontWeight: 400 }}>
                <input
                  id="reg-consent"
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  required
                  style={{ marginTop: '0.2rem' }}
                />
                <span>
                  He leído y acepto el{' '}
                  <strong>consentimiento informado y tratamiento de datos</strong>: mis
                  datos de salud serán usados para el análisis de síntomas asistido por
                  IA de RespiCare y, de forma anonimizada, para fines de investigación
                  académica del proyecto.
                </span>
              </label>
              <details style={{ marginTop: '0.4rem', fontSize: '0.85rem' }}>
                <summary>Ver detalle del tratamiento de datos</summary>
                <p>
                  RespiCare recopila los síntomas, antecedentes y señales de
                  dispositivos wearables que registres para generar un análisis
                  orientativo mediante modelos de IA; este análisis no sustituye un
                  diagnóstico médico profesional. Tus datos se almacenan cifrados y solo
                  son accesibles por ti y por el personal médico que te atiende. Puedes
                  revocar este consentimiento o solicitar la eliminación de tus datos en
                  cualquier momento desde tu perfil o escribiendo al equipo del proyecto.
                </p>
              </details>
            </div>

            <button type="submit" disabled={loading} className="login-btn">
              {loading ? (
                <><span className="login-spinner" aria-hidden="true" />Registrando…</>
              ) : 'Crear Cuenta'}
            </button>
          </form>

          <p className="login-footer">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="login-link">Inicia sesión aquí</Link>
          </p>
        </div>
      </section>
    </div>
  );
};

export default RegisterPage;
