import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import axios from 'axios';
import EducationalContentPage from '../EducationalContentPage';

jest.mock('axios');

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'patient' } }),
}));

// EducationalContentManagement builds its axios instance once at module load,
// so the mock instance must be captured right after import, before the
// `clearMocks` config clears `axios.create.mock.results`.
const apiClient = axios.create.mock.results[0].value;

describe('EducationalContentPage', () => {
  it('renderiza el encabezado y el contenido educativo', async () => {
    apiClient.get.mockResolvedValue({ data: { data: [] } });

    render(<EducationalContentPage />);

    expect(screen.getByRole('heading', { name: /Contenido Educativo/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/No hay contenido educativo disponible/i)).toBeInTheDocument();
    });
  });
});
