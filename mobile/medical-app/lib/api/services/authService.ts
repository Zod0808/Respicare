/**
 * Nombre de Objeto: authService
 * Fecha de Creación: 2026-04-25
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-001 - Gestión de usuarios
 * Descripción: Servicio de autenticación.
 *
 * Servicio de autenticación
 */

import { apiClient } from '../client'
import { API_ENDPOINTS, setAuthTokens, clearAuthTokens, setUser } from '../config'
import type { User, AuthResponse, LoginRequest, RegisterRequest } from '../../types'

export class AuthService {
  async login(credentials: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      API_ENDPOINTS.auth.login,
      credentials
    )

    // La app móvil es solo para pacientes: médicos y administradores usan el
    // Panel del médico / Panel de administración en la plataforma web, que
    // tiene las vistas de staff (gestión multi-paciente, validación, etc.)
    // que esta app no implementa. No persistir tokens/usuario en ese caso.
    if (response.user.role !== 'patient') {
      throw new Error(
        'La app móvil de RespiCare es solo para pacientes. Los médicos y administradores deben iniciar sesión en la plataforma web.'
      )
    }

    // Guardar tokens y usuario
    setAuthTokens(response.token, response.refreshToken)
    setUser(response.user)

    return response
  }

  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      API_ENDPOINTS.auth.register,
      data
    )
    
    // Guardar tokens y usuario
    setAuthTokens(response.token, response.refreshToken)
    setUser(response.user)
    
    return response
  }

  async getProfile(): Promise<User> {
    return apiClient.get<User>(API_ENDPOINTS.auth.profile)
  }

  async updateProfile(data: Partial<User>): Promise<User> {
    const response = await apiClient.put<User>(API_ENDPOINTS.auth.profile, data)
    setUser(response)
    return response
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    await apiClient.put(API_ENDPOINTS.auth.changePassword, {
      oldPassword,
      newPassword,
    })
  }

  async logout(): Promise<void> {
    try {
      await apiClient.post(API_ENDPOINTS.auth.logout)
    } catch (error) {
      // Continuar con el logout incluso si la petición falla
      console.error('Error al cerrar sesión en el servidor:', error)
    } finally {
      clearAuthTokens()
    }
  }

  async refreshToken(refreshToken: string): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      API_ENDPOINTS.auth.refreshToken,
      { refreshToken }
    )

    setAuthTokens(response.token, response.refreshToken)
    setUser(response.user)

    return response
  }

  async listByRole(role: 'doctor' | 'patient' | 'admin'): Promise<Pick<User, '_id' | 'name' | 'email' | 'role'>[]> {
    const response = await apiClient.get<{ data: Pick<User, '_id' | 'name' | 'email' | 'role'>[] }>(
      `${API_ENDPOINTS.auth.users}?role=${role}`
    )
    return Array.isArray(response) ? response : (response as any)?.data ?? []
  }

  // GET /auth/users es solo-admin; /auth/doctors está abierto a cualquier
  // usuario autenticado (p. ej. pacientes eligiendo doctor para una cita).
  async listDoctors(): Promise<Pick<User, '_id' | 'name'>[]> {
    const response = await apiClient.get<{ data: Pick<User, '_id' | 'name'>[] }>(
      API_ENDPOINTS.auth.doctors
    )
    return Array.isArray(response) ? response : (response as any)?.data ?? []
  }
}

export const authService = new AuthService()

