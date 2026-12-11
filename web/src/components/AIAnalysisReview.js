/**
 * Nombre de Objeto: AIAnalysisReview
 * Fecha de Creación: 2026-11-20
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-007 - Panel del doctor
 * Descripción: Panel del doctor para revisar predicciones de IA pendientes
 * (GET /ai-analysis/pending), ver el detalle de síntomas/diagnósticos y
 * aprobar, rechazar o ajustar cada predicción con firma electrónica
 * (POST /ai-analysis/:id/review).
 */
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE } from '../utils/apiBase';
import { useAuth } from '../contexts/AuthContext';
import '../pages/clinical.css';
import './AIAnalysisReview.css';

const LIMIT = 10;

const URGENCY_LABELS = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
};

const URGENCY_STATUS_CLASS = {
  low: 'normal',
  medium: 'low',
  high: 'high',
  critical: 'critical',
};

const DECISION_LABELS = {
  approved: 'Aprobado',
  rejected: 'Rechazado',
  adjusted: 'Ajustado',
};

const confidenceStatusClass = (confidence) => {
  if (confidence >= 85) return 'normal';
  if (confidence >= 60) return 'low';
  return 'critical';
};

const AIAnalysisReview = () => {
  const { token, user } = useAuth();
  const [records, setRecords] = useState([]);
  const [patientNames, setPatientNames] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [decision, setDecision] = useState(null);
  const [comments, setComments] = useState('');
  const [adjustedDiagnosis, setAdjustedDiagnosis] = useState('');
  const [adjustedUrgency, setAdjustedUrgency] = useState('');
  const [signatureName, setSignatureName] = useState(user?.name || '');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get(`${API_BASE}/ai-analysis/pending`, {
        params: { page, limit: LIMIT },
        ...authHeaders,
      });
      const list = res.data?.data || [];
      setRecords(list);
      setTotal(res.data?.pagination?.total || list.length);
    } catch (e) {
      if (e.response?.status === 401) {
        setError('No autorizado. Inicie sesión nuevamente.');
      } else {
        setError(e.response?.data?.message || 'Error al cargar los análisis de IA pendientes.');
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, token]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const ids = [...new Set(records.map((r) => r.patientId).filter(Boolean))]
      .filter((id) => !(id in patientNames));
    if (ids.length === 0) return;
    axios
      .get(`${API_BASE}/auth/patients`, { params: { ids: ids.join(',') }, ...authHeaders })
      .then((res) => {
        const found = res.data?.data || [];
        setPatientNames((prev) => {
          const next = { ...prev };
          found.forEach((p) => { next[p._id] = p.name; });
          ids.forEach((id) => { if (!(id in next)) next[id] = null; });
          return next;
        });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records]);

  const selected = records.find((r) => r._id === selectedId) || null;

  const openDetail = (id) => {
    setSelectedId((prev) => (prev === id ? null : id));
    setDecision(null);
    setSubmitError('');
  };

  const startDecision = (d) => {
    setDecision(d);
    setComments('');
    setAdjustedDiagnosis('');
    setAdjustedUrgency('');
    setSignatureName(user?.name || '');
    setSubmitError('');
  };

  const cancelDecision = () => {
    setDecision(null);
    setSubmitError('');
  };

  const submitReview = async () => {
    if (!selected || !decision) return;
    if (!signatureName.trim()) {
      setSubmitError('La firma del médico es obligatoria.');
      return;
    }
    if (decision === 'adjusted' && !adjustedDiagnosis.trim() && !adjustedUrgency) {
      setSubmitError('Debe indicar un diagnóstico o una urgencia ajustada.');
      return;
    }

    const body = {
      decision,
      signature: { signatureData: signatureName.trim(), signatureMethod: 'typed' },
    };
    if (comments.trim()) body.comments = comments.trim();
    if (decision === 'adjusted') {
      if (adjustedDiagnosis.trim()) body.adjustedDiagnosis = adjustedDiagnosis.trim();
      if (adjustedUrgency) body.adjustedUrgency = adjustedUrgency;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      await axios.post(`${API_BASE}/ai-analysis/${selected._id}/review`, body, authHeaders);
      setRecords((prev) => prev.filter((r) => r._id !== selected._id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelectedId(null);
      setDecision(null);
      setSuccessMessage(`Análisis ${DECISION_LABELS[decision].toLowerCase()} correctamente.`);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (e) {
      setSubmitError(
        e.response?.status === 500
          ? 'Error del servidor al enviar la revisión. Intente nuevamente.'
          : e.response?.data?.message || 'Error al enviar la revisión.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const patientLabel = (r) => {
    const name = patientNames[r.patientId];
    if (name) return name;
    if (name === null) return r.patientId || 'Paciente desconocido';
    return r.patientId || 'Paciente desconocido';
  };

  return (
    <div className="clinical-page">
      <div className="clinical-page-header">
        <h1>🩺 Panel del Doctor — Revisión de IA</h1>
        {total > 0 && <span className="clinical-count">{total} pendientes</span>}
      </div>

      {successMessage && <div className="ai-review-success">{successMessage}</div>}
      {error && <div className="clinical-error">{error}</div>}

      {loading ? (
        <div className="clinical-loading">
          <div className="loading-spinner" />
          <p>Cargando análisis de IA pendientes…</p>
        </div>
      ) : (
        <div className="clinical-table-wrapper">
          <table className="clinical-table">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>Diagnóstico principal</th>
                <th>Confianza</th>
                <th>Urgencia</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="clinical-empty">
                    No hay análisis de IA pendientes de revisión
                  </td>
                </tr>
              ) : records.map((r) => {
                const topDiagnosis = r.possibleDiagnoses?.[0];
                return (
                  <tr
                    key={r._id}
                    className={`ai-review-row ${selectedId === r._id ? 'ai-review-row--selected' : ''}`}
                    onClick={() => openDetail(r._id)}
                  >
                    <td>{patientLabel(r)}</td>
                    <td>{topDiagnosis?.condition || '—'}</td>
                    <td>
                      <span className={`status-badge status-${confidenceStatusClass(r.confidence)}`}>
                        {Math.round(r.confidence)}%
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge status-${URGENCY_STATUS_CLASS[r.urgency] || 'low'}`}>
                        {URGENCY_LABELS[r.urgency] || r.urgency}
                      </span>
                    </td>
                    <td>
                      {r.timestamp || r.createdAt
                        ? new Date(r.timestamp || r.createdAt).toLocaleString('es-PE')
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {total > LIMIT && (
        <div className="clinical-pagination">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            ← Anterior
          </button>
          <span>Página {page} de {Math.ceil(total / LIMIT)}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page * LIMIT >= total}>
            Siguiente →
          </button>
        </div>
      )}

      {selected && (
        <div className="ai-review-detail">
          <div className="ai-review-detail__header">
            <h2>{patientLabel(selected)}</h2>
            <button className="ai-review-close" onClick={() => setSelectedId(null)}>
              Cerrar ✕
            </button>
          </div>

          <div className="ai-review-section">
            <h4>Síntomas reportados</h4>
            <ul className="ai-review-symptoms">
              {(selected.symptoms || []).map((s, i) => (
                <li key={i}>{s.name} ({s.severity}, {s.duration})</li>
              ))}
            </ul>
          </div>

          <div className="ai-review-section">
            <h4>Diagnósticos posibles</h4>
            {(selected.possibleDiagnoses || []).map((d, i) => (
              <div className="ai-review-diagnosis" key={i}>
                <div className="ai-review-diagnosis__title">
                  <span>{d.condition}</span>
                  <span>{d.probability}%</span>
                </div>
                <ul>
                  {(d.recommendations || []).map((rec, j) => <li key={j}>{rec}</li>)}
                </ul>
              </div>
            ))}
          </div>

          {!decision ? (
            <div className="ai-review-actions">
              <button className="ai-review-btn--approve" onClick={() => startDecision('approved')}>
                ✓ Aprobar
              </button>
              <button className="ai-review-btn--reject" onClick={() => startDecision('rejected')}>
                ✕ Rechazar
              </button>
              <button className="ai-review-btn--adjust" onClick={() => startDecision('adjusted')}>
                ✎ Ajustar
              </button>
            </div>
          ) : (
            <div className="ai-review-form">
              <div className="ai-review-field">
                <label htmlFor="ai-review-comments">
                  Comentarios {decision === 'rejected' ? '(motivo del rechazo)' : '(opcional)'}
                </label>
                <textarea
                  id="ai-review-comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                />
              </div>

              {decision === 'adjusted' && (
                <>
                  <div className="ai-review-field">
                    <label htmlFor="ai-review-adjusted-diagnosis">Diagnóstico ajustado</label>
                    <input
                      id="ai-review-adjusted-diagnosis"
                      type="text"
                      value={adjustedDiagnosis}
                      onChange={(e) => setAdjustedDiagnosis(e.target.value)}
                    />
                  </div>
                  <div className="ai-review-field">
                    <label htmlFor="ai-review-adjusted-urgency">Urgencia ajustada</label>
                    <select
                      id="ai-review-adjusted-urgency"
                      value={adjustedUrgency}
                      onChange={(e) => setAdjustedUrgency(e.target.value)}
                    >
                      <option value="">— Sin cambio —</option>
                      <option value="low">Baja</option>
                      <option value="medium">Media</option>
                      <option value="high">Alta</option>
                      <option value="critical">Crítica</option>
                    </select>
                  </div>
                </>
              )}

              <div className="ai-review-field">
                <label htmlFor="ai-review-signature">Firma electrónica (nombre del médico)</label>
                <input
                  id="ai-review-signature"
                  type="text"
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                />
              </div>

              {submitError && <div className="clinical-error">{submitError}</div>}

              <div className="ai-review-form-actions">
                <button className="ai-review-cancel" onClick={cancelDecision} disabled={submitting}>
                  Cancelar
                </button>
                <button className="ai-review-submit" onClick={submitReview} disabled={submitting}>
                  {submitting ? 'Enviando…' : `Confirmar ${DECISION_LABELS[decision].toLowerCase()}`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIAnalysisReview;
