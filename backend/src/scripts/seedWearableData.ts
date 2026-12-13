/**
 * Nombre de Objeto: seedWearableData
 * Fecha de Creación: 2026-11-20
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: RF-014 - Wearables como validación clínica
 * Descripción: Seed de datos de wearables. Parte de: scripts de desarrollo/seed de datos.
 *
 * Genera lecturas de wearables (frecuencia cardíaca, SpO2, pasos, sueño) de los
 * últimos 7 días para los pacientes existentes en la base de datos.
 */

import mongoose from 'mongoose';
import WearableData from '../models/WearableData';
import User from '../models/User';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const SOURCES = ['apple_health', 'google_fit', 'manual', 'android_sensor'] as const;
const DAYS_BACK = 7;
const READINGS_PER_DAY = 3;

const connectDatabase = async () => {
  try {
    await mongoose.connect(config.database.mongodb, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('✅ Conectado a MongoDB para seeding de wearables');
  } catch (error) {
    logger.error('❌ No se pudo conectar a MongoDB', { error });
    process.exit(1);
  }
};

const randomInRange = (min: number, max: number) => Math.round(min + Math.random() * (max - min));

const buildReadingsForPatient = (patientId: mongoose.Types.ObjectId) => {
  const readings: Array<{
    patientId: mongoose.Types.ObjectId;
    heartRate: number;
    oxygenSaturation: number;
    respiratoryRate: number;
    steps: number;
    distance: number;
    sleepHours: number | undefined;
    timestamp: Date;
    source: (typeof SOURCES)[number];
  }> = [];
  const now = Date.now();

  for (let day = 0; day < DAYS_BACK; day++) {
    for (let r = 0; r < READINGS_PER_DAY; r++) {
      const timestamp = new Date(now - day * 24 * 60 * 60 * 1000 - r * 6 * 60 * 60 * 1000);
      readings.push({
        patientId,
        heartRate: randomInRange(60, 100),
        oxygenSaturation: randomInRange(94, 99),
        respiratoryRate: randomInRange(12, 20),
        steps: randomInRange(0, 3000),
        distance: randomInRange(0, 2500),
        sleepHours: r === 0 ? randomInRange(5, 9) : undefined,
        timestamp,
        source: SOURCES[randomInRange(0, SOURCES.length - 1)],
      });
    }
  }

  return readings;
};

// Asume una conexión mongoose ya abierta (reutilizable desde seedDemoData.ts)
export const generateWearableReadings = async () => {
  logger.info('🌱 Iniciando seeding de datos de wearables...');

  const patients = await User.find({ role: 'patient' }).select('_id').limit(15).lean();
  if (patients.length === 0) {
    logger.warn('⚠️ No hay pacientes en la base de datos, no se generó ninguna lectura');
    return;
  }

  await WearableData.deleteMany({ patientId: { $in: patients.map((p) => p._id) } });

  const readings = patients.flatMap((p) => buildReadingsForPatient(p._id as mongoose.Types.ObjectId));
  const inserted = await WearableData.insertMany(readings);

  logger.info(`✅ ${inserted.length} lecturas de wearables generadas para ${patients.length} pacientes`);
};

const seedWearableData = async () => {
  await connectDatabase();

  try {
    await generateWearableReadings();
  } catch (error) {
    logger.error('❌ Error generando datos de wearables', { error });
    throw error;
  } finally {
    await mongoose.connection.close();
    logger.info('🔌 Conexión a MongoDB cerrada');
  }
};

if (require.main === module) {
  seedWearableData()
    .then(() => {
      logger.info('🎉 Seeding de wearables completado');
      process.exit(0);
    })
    .catch(() => {
      logger.error('💥 Falló el seeding de wearables');
      process.exit(1);
    });
}

export default seedWearableData;
