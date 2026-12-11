import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import axios from 'axios';
import AIAnalysisReview from '../AIAnalysisReview';

jest.mock('axios');

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ token: 'fake-token', user: { name: 'Dra. López' } }),
}));

const baseRecord = {
  _id: 'rec-1',
  patientId: 'pat-1',
  confidence: 92,
  urgency: 'high',
  timestamp: '2026-11-10T15:00:00Z',
  symptoms: [{ name: 'Tos', severity: 'moderada', duration: '3 días' }],
  possibleDiagnoses: [
    { condition: 'Neumonía', probability: 80, recommendations: ['Reposo', 'Hidratación'] },
  ],
};

const mockApi = ({ records = [], total, patients = [] } = {}) => {
  axios.get.mockImplementation((url) => {
    if (url.includes('/ai-analysis/pending')) {
      return Promise.resolve({
        data: { data: records, pagination: { total: total ?? records.length } },
      });
    }
    if (url.includes('/auth/patients')) {
      return Promise.resolve({ data: { data: patients } });
    }
    return Promise.resolve({ data: {} });
  });
};

describe('AIAnalysisReview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('muestra el spinner de carga y luego la tabla con registros', async () => {
    mockApi({ records: [baseRecord], patients: [{ _id: 'pat-1', name: 'Juan Pérez' }] });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText('Juan Pérez')).toBeInTheDocument();
    });
    expect(screen.getByText('Neumonía')).toBeInTheDocument();
    expect(screen.getByText('92%')).toBeInTheDocument();
    expect(screen.getByText('Alta')).toBeInTheDocument();
  });

  it('muestra estado vacío cuando no hay análisis pendientes', async () => {
    mockApi({ records: [] });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText(/No hay análisis de IA pendientes/i)).toBeInTheDocument();
    });
  });

  it('muestra error específico cuando la petición responde 401', async () => {
    axios.get.mockRejectedValue({ response: { status: 401 } });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText(/No autorizado/i)).toBeInTheDocument();
    });
  });

  it('muestra error genérico cuando la petición falla sin 401', async () => {
    axios.get.mockRejectedValue({ response: { data: { message: 'Fallo interno' } } });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText('Fallo interno')).toBeInTheDocument();
    });
  });

  it('usa el id del paciente cuando no se resuelve el nombre', async () => {
    mockApi({ records: [baseRecord], patients: [] });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText('pat-1')).toBeInTheDocument();
    });
  });

  it('muestra paginación solo cuando el total supera el límite', async () => {
    mockApi({ records: [baseRecord], total: 25 });

    render(<AIAnalysisReview />);

    await waitFor(() => {
      expect(screen.getByText(/Página 1 de 3/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Anterior/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Siguiente/i })).not.toBeDisabled();
  });

  it('abre el detalle al hacer clic en una fila y muestra síntomas y diagnósticos', async () => {
    mockApi({ records: [baseRecord] });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    const row = screen.getByText('pat-1').closest('tr');
    await userEvent.click(row);

    expect(screen.getByText(/Tos \(moderada, 3 días\)/)).toBeInTheDocument();
    expect(screen.getByText('Reposo')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();

    await userEvent.click(row);
    expect(screen.queryByText(/Síntomas reportados/i)).not.toBeInTheDocument();
  });

  it('valida que la firma sea obligatoria antes de enviar una decisión', async () => {
    mockApi({ records: [baseRecord] });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Aprobar/i }));

    const signatureInput = screen.getByLabelText(/Firma electrónica/i);
    await userEvent.clear(signatureInput);
    await userEvent.click(screen.getByRole('button', { name: /Confirmar aprobado/i }));

    expect(screen.getByText(/firma del médico es obligatoria/i)).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('valida que un ajuste requiera diagnóstico o urgencia', async () => {
    mockApi({ records: [baseRecord] });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Ajustar/i }));
    await userEvent.click(screen.getByRole('button', { name: /Confirmar ajustado/i }));

    expect(
      screen.getByText(/Debe indicar un diagnóstico o una urgencia ajustada/i)
    ).toBeInTheDocument();
  });

  it('envía una aprobación exitosa, la quita de la lista y muestra mensaje de éxito', async () => {
    mockApi({ records: [baseRecord] });
    axios.post.mockResolvedValue({ data: {} });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Aprobar/i }));
    await userEvent.click(screen.getByRole('button', { name: /Confirmar aprobado/i }));

    await waitFor(() => {
      expect(screen.getByText(/aprobado correctamente/i)).toBeInTheDocument();
    });
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/ai-analysis/rec-1/review'),
      expect.objectContaining({
        decision: 'approved',
        signature: { signatureData: 'Dra. López', signatureMethod: 'typed' },
      }),
      expect.anything()
    );
    expect(screen.getByText(/No hay análisis de IA pendientes/i)).toBeInTheDocument();
  });

  it('envía un ajuste con diagnóstico y urgencia ajustados', async () => {
    mockApi({ records: [baseRecord] });
    axios.post.mockResolvedValue({ data: {} });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Ajustar/i }));

    await userEvent.type(screen.getByLabelText(/Diagnóstico ajustado/i), 'Bronquitis');
    await userEvent.selectOptions(screen.getByLabelText(/Urgencia ajustada/i), 'medium');
    await userEvent.click(screen.getByRole('button', { name: /Confirmar ajustado/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/review'),
        expect.objectContaining({
          decision: 'adjusted',
          adjustedDiagnosis: 'Bronquitis',
          adjustedUrgency: 'medium',
        }),
        expect.anything()
      );
    });
  });

  it('muestra error de servidor específico cuando el envío responde 500', async () => {
    mockApi({ records: [baseRecord] });
    axios.post.mockRejectedValue({ response: { status: 500 } });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Rechazar/i }));
    await userEvent.click(screen.getByRole('button', { name: /Confirmar rechazado/i }));

    await waitFor(() => {
      expect(screen.getByText(/Error del servidor al enviar la revisión/i)).toBeInTheDocument();
    });
  });

  it('cancela la decisión y vuelve a las acciones principales', async () => {
    mockApi({ records: [baseRecord] });
    render(<AIAnalysisReview />);

    await waitFor(() => screen.getByText('Neumonía'));
    await userEvent.click(screen.getByText('pat-1').closest('tr'));
    await userEvent.click(screen.getByRole('button', { name: /Rechazar/i }));
    expect(screen.getByLabelText(/motivo del rechazo/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

    expect(screen.getByRole('button', { name: /Aprobar/i })).toBeInTheDocument();
  });
});
