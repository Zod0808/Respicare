/**
 * Nombre de Objeto: authController
 * Fecha de Creación: 2026-04-25
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-001 - Gestión de usuarios
 * Descripción: Controlador de autenticación y gestión de cuentas. Implementa
 * register(), login(), refreshToken() y las operaciones de perfil/administración
 * de usuarios (CRUD, activación, estadísticas) consumidas por authRoutes.
 */
import { Response, Request } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User, { UserDocument } from '../models/User';
import { ApiResponse, LoginRequest, RegisterRequest, AuthResponse, AuthenticatedRequest, User as IUser } from '../types';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { setSentryUser } from '../utils/sentry';
import { config } from '../config/config';

// Generar JWT token
const generateToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET no está configurado');
  }
  return jwt.sign({ userId }, secret, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  } as jwt.SignOptions);
};

// Generar refresh token
const generateRefreshToken = (userId: string): string => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET no está configurado');
  }
  return jwt.sign({ userId }, secret, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d'
  } as jwt.SignOptions);
};

// Registrar nuevo usuario
export const register = asyncHandler(async (req: Request<{}, ApiResponse<AuthResponse>, RegisterRequest>, res: Response) => {
  const { name, email, password, role } = req.body;

  const ALLOWED_ROLES = ['patient', 'doctor', 'admin'];
  if (role && !ALLOWED_ROLES.includes(role)) {
    logger.warn('Intento de registro con rol no permitido', { email, role });
    throw new AppError('Rol no válido', 400);
  }
  // El autorregistro público solo puede crear pacientes. Cuentas de médico/admin
  // se crean exclusivamente por un administrador vía POST /api/v1/auth/users
  // (adminCreateUser), que sí verifica req.user.role === 'admin'.
  if (role && role !== 'patient') {
    logger.warn('Intento de autorregistro con rol elevado bloqueado', { email, role });
    throw new AppError('El autorregistro solo está disponible para cuentas de paciente', 403);
  }

  // Verificar si el usuario ya existe
  const existingUser = await User.findByEmail(email);
  if (existingUser) {
    throw new AppError('El usuario ya existe con este email', 400);
  }

  // Crear nuevo usuario
  const user = await User.create({
    name,
    email,
    password,
    role,
    dataConsentAcceptedAt: new Date()
  }) as UserDocument;

  // Generar tokens
  const token = generateToken((user._id as mongoose.Types.ObjectId).toString());
  const refreshToken = generateRefreshToken((user._id as mongoose.Types.ObjectId).toString());

  // Actualizar lastLogin
  user.lastLogin = new Date();
  await user.save();

  // Establecer usuario en Sentry
  setSentryUser({
    id: (user._id as mongoose.Types.ObjectId).toString(),
    email: user.email,
    role: user.role,
  });

  logger.info(`Usuario registrado: ${email}`, { userId: (user._id as mongoose.Types.ObjectId).toString(), role });

  const response: ApiResponse<AuthResponse> = {
    success: true,
    message: 'Usuario registrado exitosamente',
    data: {
      user: {
        ...user.toJSON(),
        _id: (user._id as mongoose.Types.ObjectId).toString()
      } as Omit<IUser, 'password'>,
      token,
      refreshToken
    }
  };

  res.status(201).json(response);
});

// Iniciar sesión
export const login = asyncHandler(async (req: Request<{}, ApiResponse<AuthResponse>, LoginRequest>, res: Response) => {
  const { email, password } = req.body;

  // Buscar usuario y incluir contraseña + estado de bloqueo
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +failedLoginAttempts +lockUntil');
  if (!user) {
    logger.warn('Login fallido: email no encontrado', { email });
    throw new AppError('Credenciales inválidas', 401);
  }

  // Verificar si el usuario está activo
  if (!user.isActive) {
    logger.warn('Login fallido: cuenta desactivada', { email });
    throw new AppError('La cuenta está desactivada', 401);
  }

  // Verificar si la cuenta está temporalmente bloqueada por intentos fallidos
  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const retryAfterSeconds = Math.ceil((user.lockUntil.getTime() - Date.now()) / 1000);
    logger.warn('Login fallido: cuenta bloqueada temporalmente', { email, retryAfterSeconds });
    throw new AppError(
      'Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta más tarde.',
      423
    );
  }

  // Verificar contraseña
  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    user.failedLoginAttempts = (user.failedLoginAttempts ?? 0) + 1;

    if (user.failedLoginAttempts >= config.security.loginLockoutThreshold) {
      user.lockUntil = new Date(Date.now() + config.security.loginLockoutMs);
      user.failedLoginAttempts = 0;
      await user.save();
      logger.warn('Cuenta bloqueada temporalmente por exceso de intentos fallidos', { email });
    } else {
      await user.save();
      logger.warn('Login fallido: contraseña incorrecta', { email, failedLoginAttempts: user.failedLoginAttempts });
    }

    throw new AppError('Credenciales inválidas', 401);
  }

  // Generar tokens
  const token = generateToken((user._id as mongoose.Types.ObjectId).toString());
  const refreshToken = generateRefreshToken((user._id as mongoose.Types.ObjectId).toString());

  // Login exitoso: reiniciar contador de intentos fallidos y actualizar lastLogin
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLogin = new Date();
  await user.save();

  // Establecer usuario en Sentry
  setSentryUser({
    id: (user._id as mongoose.Types.ObjectId).toString(),
    email: user.email,
    role: user.role,
  });

  logger.info(`Usuario logueado: ${email}`, { userId: (user._id as mongoose.Types.ObjectId).toString(), role: user.role });

  const response: ApiResponse<AuthResponse> = {
    success: true,
    message: 'Inicio de sesión exitoso',
    data: {
      user: {
        ...user.toJSON(),
        _id: (user._id as mongoose.Types.ObjectId).toString()
      } as Omit<IUser, 'password'>,
      token,
      refreshToken
    }
  };

  res.status(200).json(response);
});

// Refrescar token
export const refreshToken = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AppError('Refresh token requerido', 400);
  }

  try {
    // Verificar refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as { userId: string };
    
    // Buscar usuario
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      throw new AppError('Usuario no encontrado o inactivo', 401);
    }

    // Generar nuevos tokens
    const newToken = generateToken((user._id as mongoose.Types.ObjectId).toString());
    const newRefreshToken = generateRefreshToken((user._id as mongoose.Types.ObjectId).toString());

    logger.info(`Token refrescado para usuario: ${user.email}`, { userId: (user._id as mongoose.Types.ObjectId).toString() });

    const response: ApiResponse<AuthResponse> = {
      success: true,
      message: 'Token refrescado exitosamente',
      data: {
        user: {
        ...user.toJSON(),
        _id: (user._id as mongoose.Types.ObjectId).toString()
      } as Omit<IUser, 'password'>,
        token: newToken,
        refreshToken: newRefreshToken
      }
    };

    res.status(200).json(response);
  } catch (error) {
    throw new AppError('Refresh token inválido', 401);
  }
});

// Cerrar sesión
export const logout = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // En una implementación real, podrías invalidar el token en una blacklist
  // Por ahora, simplemente devolvemos éxito
  
  logger.info(`Usuario cerró sesión`, { userId: req.user?._id });

  const response: ApiResponse = {
    success: true,
    message: 'Sesión cerrada exitosamente'
  };

  res.status(200).json(response);
});

// Obtener perfil del usuario actual
export const getProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const user = await User.findById(req.user?._id);
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  const response: ApiResponse = {
    success: true,
    message: 'Perfil obtenido exitosamente',
    data: user.toJSON()
  };

  res.status(200).json(response);
});

// Actualizar perfil
export const updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { name, avatar } = req.body;
  const userId = req.user?._id;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  // Actualizar campos permitidos
  if (name) user.name = name;
  if (avatar) user.avatar = avatar;

  await user.save();

  logger.info(`Perfil actualizado para usuario: ${user.email}`, { userId });

  const response: ApiResponse = {
    success: true,
    message: 'Perfil actualizado exitosamente',
    data: user.toJSON()
  };

  res.status(200).json(response);
});

// Cambiar contraseña
export const changePassword = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user?._id;

  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  // Verificar contraseña actual
  const isCurrentPasswordValid = await user.comparePassword(currentPassword);
  if (!isCurrentPasswordValid) {
    throw new AppError('Contraseña actual incorrecta', 400);
  }

  // Actualizar contraseña
  user.password = newPassword;
  await user.save();

  logger.info(`Contraseña cambiada para usuario: ${user.email}`, { userId });

  const response: ApiResponse = {
    success: true,
    message: 'Contraseña cambiada exitosamente'
  };

  res.status(200).json(response);
});

// Desactivar cuenta
export const deactivateAccount = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?._id;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  user.isActive = false;
  await user.save();

  logger.info(`Cuenta desactivada para usuario: ${user.email}`, { userId });

  const response: ApiResponse = {
    success: true,
    message: 'Cuenta desactivada exitosamente'
  };

  res.status(200).json(response);
});

// Obtener estadísticas de usuarios (solo admin)
export const getUserStats = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  // Verificar que el usuario sea admin
  if (req.user?.role !== 'admin') {
    throw new AppError('Acceso denegado. Se requieren permisos de administrador', 403);
  }

  const stats = await User.getUserStats();

  const response: ApiResponse = {
    success: true,
    message: 'Estadísticas de usuarios obtenidas exitosamente',
    data: stats
  };

  res.status(200).json(response);
});

// Obtener lista de usuarios (solo admin)
export const getUsers = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.role !== 'admin') {
    throw new AppError('Acceso denegado. Se requieren permisos de administrador', 403);
  }

  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const skip = (page - 1) * limit;

  const users = await User.find()
    .select('-password')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await User.countDocuments();

  // Normalizar isActive: documentos viejos sin el campo se tratan como activos
  const normalizedUsers = users.map((u) => {
    const obj = u.toJSON();
    if (obj.isActive === undefined || obj.isActive === null) obj.isActive = true;
    return obj;
  });

  const response: ApiResponse = {
    success: true,
    message: 'Usuarios obtenidos exitosamente',
    data: normalizedUsers,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };

  res.status(200).json(response);
});

// Listar doctores activos (cualquier usuario autenticado, para el flujo de reserva de citas)
export const listDoctors = asyncHandler(async (_req: AuthenticatedRequest, res: Response) => {
  const doctors = await User.findByRole('doctor');
  const data = doctors.map((d) => ({ _id: d._id, name: d.name }));

  const response: ApiResponse = {
    success: true,
    message: 'Doctores obtenidos exitosamente',
    data,
  };
  res.status(200).json(response);
});

// Buscar pacientes por nombre, o resolver nombres a partir de una lista de IDs
// (solo personal clínico, para flujos como derivaciones y el panel de revisión de IA)
export const searchPatients = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const idsParam = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';

  if (idsParam) {
    const ids = idsParam.split(',').map((id) => id.trim()).filter(Boolean).slice(0, 50);
    const patients = await User.findByRole('patient');
    const data = patients
      .filter((p) => ids.includes(String(p._id)))
      .map((p) => ({ _id: p._id, name: p.name }));

    const response: ApiResponse = {
      success: true,
      message: 'Pacientes obtenidos exitosamente',
      data,
    };
    res.status(200).json(response);
    return;
  }

  if (q.length < 2) {
    const response: ApiResponse = {
      success: true,
      message: 'Pacientes obtenidos exitosamente',
      data: [],
    };
    res.status(200).json(response);
    return;
  }

  // El nombre se cifra en reposo (applyFieldEncryption), por lo que un $regex a nivel
  // de Mongo nunca podría coincidir con la consulta en texto plano: se filtra en memoria
  // después de que el hook post-find lo desencripta.
  const normalizedQuery = q.toLowerCase();
  const patients = await User.findByRole('patient');
  const data = patients
    .filter((p) => p.name?.toLowerCase().includes(normalizedQuery))
    .slice(0, 20)
    .map((p) => ({ _id: p._id, name: p.name }));

  const response: ApiResponse = {
    success: true,
    message: 'Pacientes obtenidos exitosamente',
    data,
  };
  res.status(200).json(response);
});

// Crear usuario (solo admin)
export const adminCreateUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.role !== 'admin') {
    throw new AppError('Acceso denegado', 403);
  }

  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    throw new AppError('Nombre, email y contraseña son obligatorios', 400);
  }

  const existing = await User.findByEmail(email);
  if (existing) throw new AppError('Ya existe un usuario con ese email', 400);

  const user = await User.create({ name, email, password, role: role || 'patient' });
  const safeUser = await User.findById((user as UserDocument)._id).select('-password');

  logger.info(`Admin creó usuario: ${email}`, { adminId: req.user._id });

  res.status(201).json({ success: true, message: 'Usuario creado exitosamente', data: safeUser });
});

// Actualizar usuario (solo admin)
export const adminUpdateUser = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.role !== 'admin') {
    throw new AppError('Acceso denegado', 403);
  }

  const { id } = req.params;
  const { name, email, role } = req.body;

  const user = await User.findById(id).select('-password') as UserDocument | null;
  if (!user) throw new AppError('Usuario no encontrado', 404);

  if (name) user.name = name;
  if (email) user.email = email.toLowerCase();
  if (role && ['patient', 'doctor', 'admin'].includes(role)) user.role = role as 'patient' | 'doctor' | 'admin';

  await user.save();

  logger.info(`Admin actualizó usuario: ${user.email}`, { adminId: req.user._id });

  res.status(200).json({ success: true, message: 'Usuario actualizado', data: user });
});

// Activar / desactivar usuario (solo admin — no elimina datos)
export const adminToggleUserActive = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  if (req.user?.role !== 'admin') {
    throw new AppError('Acceso denegado', 403);
  }

  const { id } = req.params;

  if (id === String(req.user._id)) {
    throw new AppError('No puedes desactivar tu propia cuenta', 400);
  }

  const user = await User.findById(id).select('-password') as UserDocument | null;
  if (!user) throw new AppError('Usuario no encontrado', 404);

  user.isActive = !user.isActive;
  await user.save();

  logger.info(`Admin cambió estado de usuario ${user.email} → isActive=${user.isActive}`, { adminId: req.user._id });

  res.status(200).json({
    success: true,
    message: user.isActive ? 'Usuario reactivado' : 'Usuario desactivado',
    data: user
  });
});
