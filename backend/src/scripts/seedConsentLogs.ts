/**
 * Nombre de Objeto: seedConsentLogs
 * Fecha de Creación: 2026-11-20
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: Funcionalidad adicional (no documentada en RF-001 a RF-014) -
 * consentimiento informado y derechos sobre datos (DSR)
 * Descripción: Seed de logs de consentimiento. Parte de: scripts de desarrollo/seed de datos.
 *
 * Genera un registro de consentimiento (GDPR/HIPAA) para cada usuario existente.
 */

import mongoose from 'mongoose';
import ConsentLog from '../models/ConsentLog';
import User from '../models/User';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const SEED_VERSION = '1.0-seed';

const connectDatabase = async () => {
  try {
    await mongoose.connect(config.database.mongodb, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('✅ Conectado a MongoDB para seeding de consent logs');
  } catch (error) {
    logger.error('❌ No se pudo conectar a MongoDB', { error });
    process.exit(1);
  }
};

const seedConsentLogs = async () => {
  await connectDatabase();

  try {
    logger.info('🌱 Iniciando seeding de consent logs...');

    const users = await User.find().select('_id').limit(50).lean();
    if (users.length === 0) {
      logger.warn('⚠️ No hay usuarios en la base de datos, no se generó ningún consent log');
      return;
    }

    await ConsentLog.deleteMany({ userId: { $in: users.map((u) => u._id.toString()) }, version: SEED_VERSION });

    const now = new Date();
    const logs = users.map((u) => ({
      userId: u._id.toString(),
      consents: [
        { id: 'terms-of-service', accepted: true, timestamp: now },
        { id: 'privacy-policy', accepted: true, timestamp: now },
        { id: 'data-processing', accepted: true, timestamp: now },
      ],
      version: SEED_VERSION,
      ipAddress: '127.0.0.1',
      userAgent: 'seed-script',
      timestamp: now,
    }));

    const inserted = await ConsentLog.insertMany(logs);

    logger.info(`✅ ${inserted.length} consent logs generados`);
  } catch (error) {
    logger.error('❌ Error generando consent logs', { error });
    throw error;
  } finally {
    await mongoose.connection.close();
    logger.info('🔌 Conexión a MongoDB cerrada');
  }
};

if (require.main === module) {
  seedConsentLogs()
    .then(() => {
      logger.info('🎉 Seeding de consent logs completado');
      process.exit(0);
    })
    .catch(() => {
      logger.error('💥 Falló el seeding de consent logs');
      process.exit(1);
    });
}

export default seedConsentLogs;
