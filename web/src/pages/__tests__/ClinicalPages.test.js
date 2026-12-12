/**
 * Unit tests for clinical management pages
 * Covers: AppointmentsPage, AlertsPage, ConsentsPage, ReferralsPage,
 *         MedicalHistoryPage, PrescriptionsPage, EmergencyPage, LabResultsPage, AdminPage
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';

// Shared mock for AuthContext
jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../utils/apiBase', () => ({ API_BASE: 'http://test-api' }));
jest.mock('axios');

// Mock heavy child components used by wrapper pages
jest.mock('../../components/AppointmentCalendar', () =>
  function MockCalendar({ token }) {
    return <div data-testid="appointment-calendar">Calendar token={token}</div>;
  }
);
jest.mock('../../components/AlertConsole', () =>
  function MockAlerts() {
    return <div data-testid="alert-console">AlertConsole</div>;
  }
);
jest.mock('../../components/ConsentManagement', () =>
  function MockConsents({ token }) {
    return <div data-testid="consent-management">Consents token={token}</div>;
  }
);
jest.mock('../../components/ReferralManagement', () =>
  function MockReferrals({ token }) {
    return <div data-testid="referral-management">Referrals token={token}</div>;
  }
);

import { useAuth } from '../../contexts/AuthContext';

import AppointmentsPage from '../AppointmentsPage';
import AlertsPage from '../AlertsPage';
import ConsentsPage from '../ConsentsPage';
import ReferralsPage from '../ReferralsPage';
import MedicalHistoryPage from '../MedicalHistoryPage';
import PrescriptionsPage from '../PrescriptionsPage';
import EmergencyPage from '../EmergencyPage';
import LabResultsPage from '../LabResultsPage';
import AdminPage from '../AdminPage';

const AUTH = { token: 'test-token', user: { name: 'Admin', role: 'admin' }, isAuthenticated: true };
const PATIENT_AUTH = { token: 'test-token', user: { name: 'Rosa', role: 'patient' }, isAuthenticated: true };

const withRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

// ── Wrapper pages ──────────────────────────────────────────────────────────────

describe('AppointmentsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', () => {
    withRouter(<AppointmentsPage />);
    expect(screen.getByRole('heading', { name: /citas médicas/i })).toBeInTheDocument();
  });

  it('passes token to AppointmentCalendar', () => {
    withRouter(<AppointmentsPage />);
    expect(screen.getByTestId('appointment-calendar')).toHaveTextContent('test-token');
  });
});

describe('AlertsPage', () => {
  it('renders page heading', () => {
    withRouter(<AlertsPage />);
    expect(screen.getByRole('heading', { name: /alertas/i })).toBeInTheDocument();
  });

  it('renders AlertConsole', () => {
    withRouter(<AlertsPage />);
    expect(screen.getByTestId('alert-console')).toBeInTheDocument();
  });
});

describe('ConsentsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', () => {
    withRouter(<ConsentsPage />);
    expect(screen.getByRole('heading')).toBeInTheDocument();
  });

  it('renders ConsentManagement child', () => {
    withRouter(<ConsentsPage />);
    expect(screen.getByTestId('consent-management')).toBeInTheDocument();
  });
});

describe('ReferralsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', () => {
    withRouter(<ReferralsPage />);
    expect(screen.getByRole('heading')).toBeInTheDocument();
  });

  it('renders ReferralManagement child', () => {
    withRouter(<ReferralsPage />);
    expect(screen.getByTestId('referral-management')).toBeInTheDocument();
  });
});

// ── Data pages ─────────────────────────────────────────────────────────────────

describe('MedicalHistoryPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<MedicalHistoryPage />);
    expect(screen.getByRole('heading', { name: /historias médicas/i })).toBeInTheDocument();
  });

  it('shows loading indicator while fetching', () => {
    axios.get.mockReturnValueOnce(new Promise(() => {})); // never resolves
    withRouter(<MedicalHistoryPage />);
    expect(screen.getByText(/cargando historias/i)).toBeInTheDocument();
  });

  it('renders records returned from API', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: '1', patientName: 'Carlos López', primaryDiagnosis: 'Bronquitis', visitType: 'Consulta', visitDate: '2024-01-15', status: 'active' },
        ],
        total: 1,
      },
    });
    withRouter(<MedicalHistoryPage />);
    await waitFor(() => expect(screen.getByText('Carlos López')).toBeInTheDocument());
    expect(screen.getByText('Bronquitis')).toBeInTheDocument();
  });

  it('shows empty state when no records', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<MedicalHistoryPage />);
    await waitFor(() =>
      expect(screen.getByText(/no se encontraron historias/i)).toBeInTheDocument()
    );
  });

  it('shows error when API call fails', async () => {
    axios.get.mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), {
        response: { data: { message: 'Sin autorización.' } },
      })
    );
    withRouter(<MedicalHistoryPage />);
    await waitFor(() => expect(screen.getByText('Sin autorización.')).toBeInTheDocument());
  });

  it('renders a patient-friendly card view for patients, without the Paciente column', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: '1', primaryDiagnosis: 'Bronquitis', visitType: 'Consulta', visitDate: '2024-01-15', status: 'active' },
        ],
        total: 1,
      },
    });
    withRouter(<MedicalHistoryPage />);
    expect(screen.getByRole('heading', { name: /mi historial médico/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Bronquitis')).toBeInTheDocument());
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows a friendly empty state for patients with no records', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<MedicalHistoryPage />);
    await waitFor(() =>
      expect(screen.getByText(/aún no tienes historias médicas registradas/i)).toBeInTheDocument()
    );
  });
});

describe('PrescriptionsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<PrescriptionsPage />);
    expect(screen.getByRole('heading', { name: /prescripciones/i })).toBeInTheDocument();
  });

  it('shows loading indicator', () => {
    axios.get.mockReturnValueOnce(new Promise(() => {}));
    withRouter(<PrescriptionsPage />);
    expect(screen.getByText(/cargando prescripciones/i)).toBeInTheDocument();
  });

  it('renders prescription records', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: 'p1', patientName: 'Ana Torres', diagnosis: 'Asma', medications: [{ name: 'Salbutamol' }], status: 'active', prescribedDate: '2024-02-01' },
        ],
        total: 1,
      },
    });
    withRouter(<PrescriptionsPage />);
    await waitFor(() => expect(screen.getByText('Ana Torres')).toBeInTheDocument());
  });

  it('shows error when API fails', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));
    withRouter(<PrescriptionsPage />);
    await waitFor(() =>
      expect(screen.getByText(/error al cargar prescripciones/i)).toBeInTheDocument()
    );
  });

  it('renders a patient-friendly card view for patients', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: 'p1', medications: [{ name: 'Salbutamol' }], doctorName: 'Dr. García', status: 'active', prescribedDate: '2024-02-01' },
        ],
        total: 1,
      },
    });
    withRouter(<PrescriptionsPage />);
    expect(screen.getByRole('heading', { name: /mis recetas/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Salbutamol')).toBeInTheDocument());
    expect(screen.getByText(/prescrito por dr\. garcía/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows a friendly empty state for patients with no prescriptions', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<PrescriptionsPage />);
    await waitFor(() =>
      expect(screen.getByText(/no tienes recetas registradas por ahora/i)).toBeInTheDocument()
    );
  });
});

describe('EmergencyPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<EmergencyPage />);
    expect(screen.getByRole('heading', { name: /emergencias/i })).toBeInTheDocument();
  });

  it('renders emergency records', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: 'e1', patientName: 'Pedro Ruiz', reason: 'Dificultad respiratoria', severity: 'critical', status: 'active', admittedAt: '2024-03-10' },
        ],
        total: 1,
      },
    });
    withRouter(<EmergencyPage />);
    await waitFor(() => expect(screen.getByText('Pedro Ruiz')).toBeInTheDocument());
  });
});

describe('LabResultsPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders page heading', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<LabResultsPage />);
    expect(screen.getByRole('heading', { name: /laboratorio/i })).toBeInTheDocument();
  });

  it('renders lab result records', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: 'l1', patientName: 'Rosa Mamani', testName: 'PCR', value: '5.2', unit: 'mg/L', status: 'completed', collectedAt: '2024-04-01' },
        ],
        total: 1,
      },
    });
    withRouter(<LabResultsPage />);
    await waitFor(() => expect(screen.getByText('Rosa Mamani')).toBeInTheDocument());
  });

  it('renders a patient-friendly card view for patients', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: 'l1', testName: 'Espirometría', category: 'Función pulmonar', interpretation: 'normal', status: 'completed', testDate: '2024-04-01' },
        ],
        total: 1,
      },
    });
    withRouter(<LabResultsPage />);
    expect(screen.getByRole('heading', { name: /mis resultados de laboratorio/i })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Espirometría')).toBeInTheDocument());
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows a friendly empty state for patients with no lab results', async () => {
    useAuth.mockReturnValue(PATIENT_AUTH);
    axios.get.mockResolvedValueOnce({ data: { data: [], total: 0 } });
    withRouter(<LabResultsPage />);
    await waitFor(() =>
      expect(screen.getByText(/aún no tienes resultados de laboratorio/i)).toBeInTheDocument()
    );
  });
});

describe('AdminPage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue(AUTH);
  });

  it('renders admin heading', async () => {
    axios.get.mockResolvedValue({ data: { data: [], total: 0 } });
    withRouter(<AdminPage />);
    expect(screen.getByRole('heading', { name: /administración/i })).toBeInTheDocument();
  });

  it('shows loading indicator', () => {
    axios.get.mockReturnValue(new Promise(() => {}));
    withRouter(<AdminPage />);
    expect(screen.getByText(/cargando/i)).toBeInTheDocument();
  });

  it('renders user rows from API', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: {
          data: [{ _id: 'u1', name: 'Dr. García', email: 'g@h.com', role: 'doctor', createdAt: '2024-01-01' }],
          total: 1,
        },
      })
      .mockResolvedValueOnce({ data: { data: { totalUsers: 1, doctorCount: 1, patientCount: 0 } } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Dr. García')).toBeInTheDocument());
  });

  it('shows error when users API fails', async () => {
    axios.get
      .mockRejectedValueOnce(
        Object.assign(new Error('Forbidden'), {
          response: { data: { message: 'No tienes permisos de administrador.' } },
        })
      )
      .mockResolvedValueOnce({ data: { data: null } });
    withRouter(<AdminPage />);
    await waitFor(() =>
      expect(screen.getByText('No tienes permisos de administrador.')).toBeInTheDocument()
    );
  });

  it('creates a user via the modal form', async () => {
    axios.get.mockResolvedValue({ data: { data: [], total: 0 } });
    axios.post.mockResolvedValue({ data: { data: { _id: 'new1', name: 'Nuevo', email: 'n@h.com', role: 'patient' } } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/no se encontraron usuarios/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /crear usuario/i }));
    fireEvent.change(screen.getByPlaceholderText(/juan pérez/i), { target: { value: 'Nuevo' } });
    fireEvent.change(screen.getByPlaceholderText(/usuario@ejemplo.com/i), { target: { value: 'n@h.com' } });
    fireEvent.change(screen.getByPlaceholderText(/mínimo 8 caracteres/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/auth/users'),
        expect.objectContaining({ name: 'Nuevo', email: 'n@h.com', password: 'password123' }),
        expect.anything()
      )
    );
    await waitFor(() => expect(screen.getByText('Nuevo')).toBeInTheDocument());
  });

  it('shows an error inside the modal when create fails', async () => {
    axios.get.mockResolvedValue({ data: { data: [], total: 0 } });
    axios.post.mockRejectedValue({ response: { data: { message: 'El correo ya existe.' } } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/no se encontraron usuarios/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /crear usuario/i }));
    fireEvent.change(screen.getByPlaceholderText(/juan pérez/i), { target: { value: 'Nuevo' } });
    fireEvent.change(screen.getByPlaceholderText(/usuario@ejemplo.com/i), { target: { value: 'n@h.com' } });
    fireEvent.change(screen.getByPlaceholderText(/mínimo 8 caracteres/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));

    await waitFor(() => expect(screen.getByText('El correo ya existe.')).toBeInTheDocument());
  });

  it('edits a user via the modal form', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'u1', name: 'Dr. García', email: 'g@h.com', role: 'doctor' }], total: 1 },
      })
      .mockResolvedValueOnce({ data: { data: null } });
    axios.patch.mockResolvedValue({ data: { data: { name: 'Dr. García Actualizado' } } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Dr. García')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /editar/i }));
    fireEvent.change(screen.getByPlaceholderText(/juan pérez/i), { target: { value: 'Dr. García Actualizado' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));

    await waitFor(() =>
      expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/users/u1'),
        expect.objectContaining({ name: 'Dr. García Actualizado' }),
        expect.anything()
      )
    );
    await waitFor(() => expect(screen.getByText('Dr. García Actualizado')).toBeInTheDocument());
  });

  it('closes the modal without saving when cancel is clicked', async () => {
    axios.get.mockResolvedValue({ data: { data: [], total: 0 } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/no se encontraron usuarios/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /crear usuario/i }));
    expect(screen.getByRole('heading', { name: /crear usuario/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(screen.queryByRole('heading', { name: /crear usuario/i })).not.toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('toggles a user active state after confirmation', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    axios.get
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'u1', name: 'Dr. García', email: 'g@h.com', role: 'doctor', isActive: true }], total: 1 },
      })
      .mockResolvedValueOnce({ data: { data: null } });
    axios.patch.mockResolvedValue({ data: {} });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Dr. García')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /desactivar/i }));

    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() =>
      expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/users/u1/toggle'),
        {},
        expect.anything()
      )
    );
    await waitFor(() => expect(screen.getByRole('button', { name: /reactivar/i })).toBeInTheDocument());

    confirmSpy.mockRestore();
  });

  it('does not toggle the user when confirmation is cancelled', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
    axios.get
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'u1', name: 'Dr. García', email: 'g@h.com', role: 'doctor', isActive: true }], total: 1 },
      })
      .mockResolvedValueOnce({ data: { data: null } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Dr. García')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /desactivar/i }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(axios.patch).not.toHaveBeenCalled();

    confirmSpy.mockRestore();
  });

  it('hides the toggle button for the current logged-in user', async () => {
    useAuth.mockReturnValue({ ...AUTH, user: { _id: 'u1', name: 'Admin', role: 'admin' } });
    axios.get
      .mockResolvedValueOnce({
        data: { data: [{ _id: 'u1', name: 'Admin', email: 'a@h.com', role: 'admin', isActive: true }], total: 1 },
      })
      .mockResolvedValueOnce({ data: { data: null } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/\(tú\)/i)).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /desactivar/i })).not.toBeInTheDocument();
  });

  it('renders stats cards when stats are available', async () => {
    axios.get
      .mockResolvedValueOnce({ data: { data: [], total: 0 } })
      .mockResolvedValueOnce({ data: { data: { totalUsers: 5, doctorCount: 2, patientCount: 3, activeUsers: 4 } } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText('Total usuarios')).toBeInTheDocument());
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('shows pagination controls and loads the next page', async () => {
    axios.get.mockResolvedValue({ data: { data: [], total: 20 } });
    withRouter(<AdminPage />);
    await waitFor(() => expect(screen.getByText(/página 1 de 2/i)).toBeInTheDocument());

    axios.get.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));

    await waitFor(() =>
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/auth/users'),
        expect.objectContaining({ params: { page: 2, limit: 15 } })
      )
    );
  });
});