/**
 * Nombre de Objeto: AuthContext
 * Fecha de Creación: 2026-05-04
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-001 - Gestión de usuarios
 * Descripción: Contexto global de autenticación. Expone login(), register(),
 * logout() y persiste el token/usuario en localStorage; instala interceptores
 * Axios para adjuntar el Bearer token y cerrar sesión ante un 401.
 */
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { API_BASE } from '../utils/apiBase';

const DEFAULT_AUTH_CONTEXT = {
  user: null,
  token: null,
  loading: false,
  isAuthenticated: false,
  login: () => Promise.reject(new Error('AuthProvider is not mounted')),
  register: () => Promise.reject(new Error('AuthProvider is not mounted')),
  logout: () => {},
};

const AuthContext = createContext(DEFAULT_AUTH_CONTEXT);

export const useAuth = () => useContext(AuthContext);

const readCachedUser = () => {
  try {
    const s = localStorage.getItem('auth_user');
    return s ? JSON.parse(s) : null;
  } catch { return null; }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readCachedUser);
  const [token, setToken] = useState(() => localStorage.getItem('auth_token'));
  const [loading, setLoading] = useState(() => !!localStorage.getItem('auth_token'));
  const interceptorRef = useRef(null);

  const persistUser = (u) => {
    if (u) localStorage.setItem('auth_user', JSON.stringify(u));
    else localStorage.removeItem('auth_user');
    setUser(u);
  };

  useEffect(() => {
    const savedToken = localStorage.getItem('auth_token');
    if (!savedToken) { setLoading(false); return; }
    axios
      .get(`${API_BASE}/auth/profile`, {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
      .then((res) => {
        const payload = res.data?.data;
        persistUser(payload?.user || payload || null);
      })
      .catch((err) => {
        const status = err?.response?.status;
        // Solo cerrar sesión si el token es inválido/expirado (401/403)
        // Errores de red o servidor mantienen la sesión con datos en caché
        if (status === 401 || status === 403) {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_user');
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Interceptor global de REQUEST: adjunta el Bearer token de localStorage a toda
  // request salvo que el caller ya haya seteado su propio Authorization.
  useEffect(() => {
    if (!axios.interceptors?.request?.use) return undefined;
    const reqId = axios.interceptors.request.use((config) => {
      const t = localStorage.getItem('auth_token');
      if (t && !config.headers?.Authorization) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${t}`;
      }
      return config;
    });
    return () => axios.interceptors.request.eject?.(reqId);
  }, []);

  // Interceptor global: cierra sesión si cualquier request recibe 401 durante la sesión activa
  useEffect(() => {
    if (!axios.interceptors?.response?.use) return undefined;
    if (interceptorRef.current !== null) {
      axios.interceptors.response.eject?.(interceptorRef.current);
    }
    interceptorRef.current = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error?.response?.status === 401 && localStorage.getItem('auth_token')) {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_user');
          setToken(null);
          setUser(null);
        }
        return Promise.reject(error);
      }
    );
    return () => {
      if (interceptorRef.current !== null) {
        axios.interceptors.response.eject?.(interceptorRef.current);
      }
    };
  }, []);

  const persistToken = (t) => {
    localStorage.setItem('auth_token', t);
    setToken(t);
  };

  const AUTH_TIMEOUT = 10_000; // 10 s — evita que requests lentos congelen la UI

  // Autentica contra el backend, guarda token+usuario y los devuelve al caller.
  const login = async (email, password) => {
    const res = await axios.post(`${API_BASE}/auth/login`, { email, password }, { timeout: AUTH_TIMEOUT });
    const { token: t, user: u } = res.data.data;
    persistToken(t);
    persistUser(u);
    return u;
  };

  // Registra un nuevo usuario y arranca la sesión igual que login().
  const register = async (name, email, password, role = 'patient', dataConsentAccepted = false) => {
    const res = await axios.post(`${API_BASE}/auth/register`, { name, email, password, role, dataConsentAccepted }, { timeout: AUTH_TIMEOUT });
    const { token: t, user: u } = res.data.data;
    persistToken(t);
    persistUser(u);
    return u;
  };

  // Limpia token/usuario de localStorage y del estado en memoria.
  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, isAuthenticated: !!token, login, logout, register }}
    >
      {children}
    </AuthContext.Provider>
  );
};