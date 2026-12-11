import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import axios from 'axios';
import EducationalContentManagement from '../EducationalContentManagement';

jest.mock('axios');

let mockUser = { role: 'patient' };
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

// EducationalContentManagement builds its axios instance once at module load
// (`axios.create(...)` at top-level, not per render), so the mock instance it
// actually calls must be grabbed from that first `axios.create()` result.
const apiClient = axios.create.mock.results[0].value;

const article = {
  _id: 'c1',
  title: 'Cómo prevenir el asma',
  summary: 'Resumen breve',
  content: 'Contenido completo del artículo',
  category: 'asma',
};

describe('EducationalContentManagement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
    mockUser = { role: 'patient' };
  });

  it('muestra estado vacío cuando no hay contenido educativo', async () => {
    apiClient.get.mockResolvedValue({ data: { data: [] } });
    render(<EducationalContentManagement />);

    await waitFor(() => {
      expect(screen.getByText(/No hay contenido educativo disponible/i)).toBeInTheDocument();
    });
  });

  it('lista el contenido personalizado y abre el detalle al hacer clic en "Leer más"', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url.includes('/educational-content/manage')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url === '/educational-content') {
        return Promise.resolve({ data: { data: [article] } });
      }
      return Promise.resolve({ data: { data: article } });
    });

    render(<EducationalContentManagement />);

    await waitFor(() => {
      expect(screen.getByText('Cómo prevenir el asma')).toBeInTheDocument();
    });
    expect(screen.getByText('Asma')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Leer más/i }));

    await waitFor(() => {
      expect(screen.getByText('Contenido completo del artículo')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: /Cerrar/i }));
    expect(screen.queryByText('Contenido completo del artículo')).not.toBeInTheDocument();
  });

  it('muestra alerta cuando falla la carga inicial', async () => {
    apiClient.get.mockRejectedValue(new Error('network error'));
    render(<EducationalContentManagement />);

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Error al cargar el contenido educativo');
    });
  });

  it('no muestra controles de administración para pacientes', async () => {
    apiClient.get.mockResolvedValue({ data: { data: [] } });
    render(<EducationalContentManagement />);

    await waitFor(() => screen.getByText(/No hay contenido educativo/i));
    expect(screen.queryByRole('button', { name: /Administrar contenido/i })).not.toBeInTheDocument();
  });

  describe('como médico (isStaff)', () => {
    beforeEach(() => {
      mockUser = { role: 'doctor' };
    });

    it('permite activar el modo administrar y crear un nuevo artículo', async () => {
      apiClient.get.mockImplementation((url) => {
        if (url.includes('/educational-content/manage')) {
          return Promise.resolve({ data: { data: [article] } });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      apiClient.post.mockResolvedValue({ data: { data: {} } });

      render(<EducationalContentManagement />);

      await waitFor(() => screen.getByRole('button', { name: /Administrar contenido/i }));
      await userEvent.click(screen.getByRole('button', { name: /Administrar contenido/i }));

      await waitFor(() => {
        expect(screen.getByText('Cómo prevenir el asma')).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: /Eliminar/i })).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /Nuevo Artículo/i }));
      expect(screen.getByText('Nuevo Artículo Educativo')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: /^Crear Artículo$/i }));
      expect(window.alert).toHaveBeenCalledWith('Título, resumen y contenido son obligatorios');
      expect(apiClient.post).not.toHaveBeenCalled();

      await userEvent.type(screen.getByLabelText(/Título/i), 'Nuevo título');
      await userEvent.type(screen.getByLabelText(/^Resumen/i), 'Nuevo resumen');
      await userEvent.type(screen.getByLabelText(/^Contenido/i), 'Nuevo contenido');
      await userEvent.click(screen.getByRole('button', { name: /^Crear Artículo$/i }));

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith(
          '/educational-content',
          expect.objectContaining({ title: 'Nuevo título', summary: 'Nuevo resumen' })
        );
      });
      expect(window.alert).toHaveBeenCalledWith('Contenido educativo creado exitosamente');
    });

    it('elimina un artículo tras confirmar', async () => {
      apiClient.get.mockImplementation((url) => {
        if (url.includes('/educational-content/manage')) {
          return Promise.resolve({ data: { data: [article] } });
        }
        return Promise.resolve({ data: { data: [] } });
      });
      apiClient.delete.mockResolvedValue({ data: {} });

      render(<EducationalContentManagement />);

      await waitFor(() => screen.getByRole('button', { name: /Administrar contenido/i }));
      await userEvent.click(screen.getByRole('button', { name: /Administrar contenido/i }));
      await waitFor(() => screen.getByRole('button', { name: /Eliminar/i }));

      await userEvent.click(screen.getByRole('button', { name: /Eliminar/i }));

      expect(window.confirm).toHaveBeenCalled();
      await waitFor(() => {
        expect(apiClient.delete).toHaveBeenCalledWith('/educational-content/c1');
      });
    });

    it('no elimina cuando se cancela la confirmación', async () => {
      window.confirm = jest.fn(() => false);
      apiClient.get.mockImplementation((url) => {
        if (url.includes('/educational-content/manage')) {
          return Promise.resolve({ data: { data: [article] } });
        }
        return Promise.resolve({ data: { data: [] } });
      });

      render(<EducationalContentManagement />);

      await waitFor(() => screen.getByRole('button', { name: /Administrar contenido/i }));
      await userEvent.click(screen.getByRole('button', { name: /Administrar contenido/i }));
      await waitFor(() => screen.getByRole('button', { name: /Eliminar/i }));

      await userEvent.click(screen.getByRole('button', { name: /Eliminar/i }));
      expect(apiClient.delete).not.toHaveBeenCalled();
    });
  });
});
