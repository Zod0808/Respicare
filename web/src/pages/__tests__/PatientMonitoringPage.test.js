/**
 * Unit tests for PatientMonitoringPage (doctor real-time monitoring panel)
 */
import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import axios from 'axios';

const mockNavigate = jest.fn();

jest.mock('axios');
jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../components/ThemeProvider', () => ({ useThemeContext: jest.fn() }));
jest.mock('../../utils/apiBase', () => ({ API_BASE: 'http://test-api' }));
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));
jest.mock('recharts', () => ({
  __esModule: true,
  ResponsiveContainer: ({ children }) => <div data-testid="responsive-container">{children}</div>,
  AreaChart: ({ children }) => <div data-testid="area-chart">{children}</div>,
  Area: () => <div data-testid="area" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
}));

import { useAuth } from '../../contexts/AuthContext';
import { useThemeContext } from '../../components/ThemeProvider';
import PatientMonitoringPage from '../PatientMonitoringPage';

class MockWebSocket {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.send = jest.fn();
    this.close = jest.fn((code = 1000, reason) => {
      this.readyState = 3;
      this.onclose?.({ code, reason });
    });
    MockWebSocket.instances.push(this);
  }
  static latest() {
    return MockWebSocket.instances[MockWebSocket.instances.length - 1];
  }
}

const emptyGetResponse = { data: { data: [] } };

describe('PatientMonitoringPage', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    global.WebSocket = MockWebSocket;
    useAuth.mockReturnValue({ token: 'test-token' });
    useThemeContext.mockReturnValue({ theme: { mode: 'light' } });
    mockNavigate.mockClear();
    axios.get.mockReset();
    axios.post.mockReset();
    axios.get.mockResolvedValue(emptyGetResponse);
    axios.post.mockResolvedValue({ data: {} });
  });

  it('renders the header and starts as reconnecting before the socket opens', async () => {
    render(<PatientMonitoringPage />);
    expect(screen.getByText('Panel del médico')).toBeInTheDocument();
    expect(screen.getByText(/reconectando/i)).toBeInTheDocument();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
  });

  it('shows connected and sends auth once the socket opens', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));

    act(() => {
      MockWebSocket.latest().onopen();
    });

    expect(screen.getByText('Conectado')).toBeInTheDocument();
    expect(MockWebSocket.latest().send).toHaveBeenCalledWith(
      JSON.stringify({ type: 'auth', payload: { token: 'test-token' } })
    );
  });

  it('subscribes after receiving auth:ok', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({ data: JSON.stringify({ type: 'auth:ok' }) });
    });

    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ type: 'subscribe', payload: {} }));
  });

  it('shows an error banner and closes the socket on auth:error', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({ data: JSON.stringify({ type: 'auth:error', payload: { message: 'Sin permisos' } }) });
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Sin permisos');
    expect(ws.close).toHaveBeenCalledWith(1000, 'auth error');
  });

  it('dismisses an error banner when the close button is clicked', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({ data: JSON.stringify({ type: 'error', payload: { message: 'Fallo del servidor' } }) });
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Cerrar'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the empty state when there are no patients yet', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(screen.getByText(/esperando datos de pacientes/i)).toBeInTheDocument());
  });

  it('adds a patient row and a critical risk badge from a vitals message', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({
        data: JSON.stringify({
          type: 'vitals',
          payload: { patientId: 'p1', heartRate: 140, oxygenSaturation: 95, respiratoryRate: 18 },
        }),
      });
    });

    await waitFor(() => expect(screen.getByText('140 bpm')).toBeInTheDocument());
    expect(screen.getByText('Crítico')).toBeInTheDocument();
  });

  it('navigates to the medical history when "Ver ficha" is clicked', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({
        data: JSON.stringify({
          type: 'vitals',
          payload: { patientId: 'p1', heartRate: 75, oxygenSaturation: 98, respiratoryRate: 16 },
        }),
      });
    });
    await waitFor(() => expect(screen.getByText('98%')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /ver ficha/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/medical-history?patientId=p1');
  });

  it('toggles the sound button icon', async () => {
    render(<PatientMonitoringPage />);
    const soundBtn = screen.getByTitle('Activar sonido de alertas');
    expect(soundBtn).toHaveTextContent('🔕');

    fireEvent.click(soundBtn);

    expect(screen.getByTitle('Silenciar alertas sonoras')).toHaveTextContent('🔔');
  });

  it('renders wearable readings fetched from the database', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/wearables/data')) {
        return Promise.resolve({
          data: {
            data: [{ patientId: 'p2', heartRate: 80, oxygenSaturation: 97, respiratoryRate: 15, timestamp: new Date().toISOString() }],
          },
        });
      }
      return Promise.resolve(emptyGetResponse);
    });

    render(<PatientMonitoringPage />);

    await waitFor(() => expect(screen.getByText('80 bpm')).toBeInTheDocument());
  });

  it('shows the SpO2 trend chart once data resolves', async () => {
    axios.get.mockImplementation((url, config) => {
      if (url.includes('/wearables/data') && config?.params?.startDate) {
        return Promise.resolve({
          data: {
            data: [
              { oxygenSaturation: 96, timestamp: new Date().toISOString() },
              { oxygenSaturation: 94, timestamp: new Date().toISOString() },
            ],
          },
        });
      }
      return Promise.resolve(emptyGetResponse);
    });

    render(<PatientMonitoringPage />);

    await waitFor(() => expect(screen.getByTestId('area-chart')).toBeInTheDocument());
    expect(screen.queryByText(/sin datos suficientes/i)).not.toBeInTheDocument();
  });

  it('shows the no-data message for the SpO2 chart when there are no readings', async () => {
    render(<PatientMonitoringPage />);
    await waitFor(() => expect(screen.getByText(/sin datos suficientes/i)).toBeInTheDocument());
  });

  it('fetches pending alerts for a new patient and acknowledges one', async () => {
    axios.get.mockImplementation((url, config) => {
      if (url.includes('/alerts')) {
        return Promise.resolve({
          data: { data: [{ _id: 'a1', title: 'SpO2 bajo', message: 'Revisar', priority: 'critical', patientId: 'p1', createdAt: new Date().toISOString() }] },
        });
      }
      return Promise.resolve(emptyGetResponse);
    });

    render(<PatientMonitoringPage />);
    await waitFor(() => expect(MockWebSocket.instances.length).toBe(1));
    const ws = MockWebSocket.latest();

    act(() => {
      ws.onmessage({
        data: JSON.stringify({
          type: 'vitals',
          payload: { patientId: 'p1', heartRate: 75, oxygenSaturation: 98, respiratoryRate: 16 },
        }),
      });
    });

    await waitFor(() => expect(screen.getByText(/SpO2 bajo/)).toBeInTheDocument());

    fireEvent.click(screen.getByTitle('Marcar como revisado'));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(
        'http://test-api/alerts/a1/acknowledge',
        {},
        expect.anything()
      )
    );
  });

  it('shows a reconnect error when the WebSocket constructor throws', async () => {
    global.WebSocket = function () {
      throw new Error('blocked');
    };

    render(<PatientMonitoringPage />);

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('No se pudo crear la conexión WebSocket: blocked')
    );
  });
});
