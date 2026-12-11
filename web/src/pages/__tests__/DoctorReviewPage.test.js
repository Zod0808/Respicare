import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import axios from 'axios';
import DoctorReviewPage from '../DoctorReviewPage';

jest.mock('axios');

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ token: 'fake-token', user: { name: 'Dra. López' } }),
}));

describe('DoctorReviewPage', () => {
  it('renderiza el panel de revisión de IA del doctor', async () => {
    axios.get.mockResolvedValue({ data: { data: [] } });
    render(<DoctorReviewPage />);

    expect(await screen.findByText(/Panel del Doctor/i)).toBeInTheDocument();
  });
});
