/**
 * Nombre de Objeto: Dashboard
 * Fecha de Creación: 2026-04-25
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-010 - Reportes y estadísticas
 * Descripción: Panel/dashboard de reportes y estadísticas.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import './Dashboard.css';
import AlertConsole from '../components/AlertConsole';
import AppointmentCalendar from '../components/AppointmentCalendar';
import { BACKEND_BASE_URL, AI_BASE_URL } from '../utils/apiBase';
import { useAuth } from '../contexts/AuthContext';

const tryFetch = async (urls, config) => {
  let lastError;
  for (const url of urls) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await axios.get(url, config);
      return { response, url };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
};

function Dashboard() {
  const { token } = useAuth();
  const [backendStatus, setBackendStatus] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const backendApiRoot = useMemo(() => `${BACKEND_BASE_URL}/api/docs`, []);
  const backendHealthCandidates = useMemo(
    () => [`${BACKEND_BASE_URL}/health`],
    []
  );
  const aiHealthUrl = useMemo(() => `${AI_BASE_URL}/health`, []);
  const aiDocsUrl = useMemo(
    () => `${AI_BASE_URL.replace(/\/api\/v\d+$/i, '')}/docs`,
    []
  );

  const checkServices = useCallback(async () => {
    // Cancelar request anterior si aún está en vuelo
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const signal = controller.signal;

    setLoading(true);
    setError(null);

    try {
      const { response: backendResponse, url: resolvedBackendHealthUrl } = await tryFetch(
        backendHealthCandidates,
        { signal }
      );
      setBackendStatus({ ...backendResponse.data, resolvedUrl: resolvedBackendHealthUrl });

      const aiResponse = await axios.get(aiHealthUrl, { signal });
      setAiStatus(aiResponse.data);
    } catch (err) {
      if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
        setError(err.message);
      }
    } finally {
      // Only the most recent invocation should flip loading off - a stale
      // call aborted by a newer one (e.g. React.StrictMode's double-invoke
      // in dev) must not clear loading while the real request is pending.
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [backendHealthCandidates, aiHealthUrl]);

  useEffect(() => {
    checkServices();
  }, [checkServices]);

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        <header className="dashboard-header">
          <h1>📊 Estado del Sistema</h1>
          <p className="dashboard-subtitle">Monitoreo de servicios de RespiCare</p>
        </header>

        <div className="dashboard-content">
          <div className="services-section">
            <h2>Estado de Servicios</h2>
            
            {loading && (
              <div className="loading">
                <div className="spinner"></div>
                <p>Verificando servicios...</p>
              </div>
            )}

            {error && (
              <div className="error-message">
                <p>⚠️ Error al conectar con los servicios: {error}</p>
                <button onClick={checkServices} className="retry-button">
                  Reintentar
                </button>
              </div>
            )}

            {!loading && !error && (
              <div className="services-grid">
                <div className="service-card">
                  <div className={`status-indicator ${backendStatus?.status === 'healthy' ? 'healthy' : 'unhealthy'}`}></div>
                  <h3>🔧 Backend API</h3>
                  <p className="service-status">
                    {backendStatus?.status === 'healthy' ? '✅ Operativo' : '❌ No disponible'}
                  </p>
                  {backendStatus && (
                    <div className="service-details">
                      <p><strong>Versión:</strong> {backendStatus.version}</p>
                      <p><strong>Uptime:</strong> {Math.floor(backendStatus.uptime)}s</p>
                    </div>
                  )}
                  <a href={backendApiRoot} target="_blank" rel="noopener noreferrer" className="service-link">
                    Ver API →
                  </a>
                </div>

                <div className="service-card">
                  <div className={`status-indicator ${aiStatus?.status === 'healthy' ? 'healthy' : 'unhealthy'}`}></div>
                  <h3>🤖 AI Services</h3>
                  <p className="service-status">
                    {aiStatus?.status === 'healthy' ? '✅ Operativo' : '❌ No disponible'}
                  </p>
                  {aiStatus && (
                    <div className="service-details">
                      <p><strong>Versión:</strong> {aiStatus.version}</p>
                      <p><strong>Servicio:</strong> {aiStatus.service}</p>
                    </div>
                  )}
                  <a href={aiDocsUrl} target="_blank" rel="noopener noreferrer" className="service-link">
                    Ver Docs →
                  </a>
                </div>
              </div>
            )}

            <button onClick={checkServices} className="refresh-button">
              🔄 Actualizar Estado
            </button>
          </div>

          <div className="info-section">
            <h2>Endpoints Disponibles</h2>
            <div className="endpoints-list">
              <div className="endpoint">
                <span className="method method-get">GET</span>
                <a
                  href={backendStatus?.resolvedUrl || backendHealthCandidates[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  /api/health
                </a>
              </div>
              <div className="endpoint">
                <span className="method method-get">GET</span>
                <a href={backendApiRoot} target="_blank" rel="noopener noreferrer">
                  /api
                </a>
              </div>
              <div className="endpoint">
                <span className="method method-post">POST</span>
                <span>/api/auth/login</span>
              </div>
              <div className="endpoint">
                <span className="method method-post">POST</span>
                <span>/api/auth/register</span>
              </div>
              <div className="endpoint">
                <span className="method method-get">GET</span>
                <a href={aiHealthUrl} target="_blank" rel="noopener noreferrer">
                  /api/v1/health (AI)
                </a>
              </div>
            </div>
          </div>

          <div className="alert-console-section">
            <AlertConsole />
          </div>

          <div className="appointment-calendar-section">
            <AppointmentCalendar token={token} />
          </div>

          <div className="admin-tools">
            <h2>Herramientas de Administración</h2>
            <div className="tools-grid">
              <a href={`${BACKEND_BASE_URL.replace(/\/api\/v\d+$/i,'').replace(/\/api$/i,'')}/mongo-express/`} target="_blank" rel="noopener noreferrer" className="tool-card">
                <span className="tool-icon">🗄️</span>
                <h3>MongoDB Express</h3>
                <p>Administración de Base de Datos</p>
              </a>
              <a href={`${BACKEND_BASE_URL.replace(/\/api\/v\d+$/i,'').replace(/\/api$/i,'')}/redis-commander/`} target="_blank" rel="noopener noreferrer" className="tool-card">
                <span className="tool-icon">💾</span>
                <h3>Redis Commander</h3>
                <p>Gestión de Caché</p>
              </a>
            </div>
          </div>
        </div>

        <footer className="dashboard-footer">
          <p>RespiCare © 2025 - Sistema de Enfermedades Respiratorias</p>
          <p className="tech-stack">
            React • Node.js • Python • MongoDB • Redis • Docker
          </p>
        </footer>
      </div>
    </div>
  );
}

export default Dashboard;

