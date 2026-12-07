/**
 * Nombre de Objeto: seedAutomaticReports
 * Fecha de Creación: 2026-11-20
 * Propietario: Cesar Fabian Chavez Linares
 * Requerimiento: Transversal/Infraestructura - scripts de desarrollo/seed de datos
 * Descripción: Genera reportes diarios (backfill de los últimos 7 días),
 * semanal y mensual reales (vía AutomaticReportService, mismas métricas que
 * el cron de producción) para poblar la sección "Reportes Automáticos" en
 * un entorno recién levantado, donde el endpoint /generate en dev solo
 * simula sin persistir (ver backend/src/dev/reportsDev.ts).
 */

import mongoose from 'mongoose';
import { automaticReportService } from '../services/automaticReportService';
import { AutomaticReportDocument } from '../models/AutomaticReport';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const DAILY_BACKFILL_DAYS = 7;

const backfillDailyReports = async (days: number): Promise<AutomaticReportDocument[]> => {
  const results: AutomaticReportDocument[] = [];
  for (let daysAgo = days; daysAgo >= 1; daysAgo--) {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - daysAgo + 1);
    endDate.setHours(0, 0, 0, 0);
    endDate.setMilliseconds(-1); // 23:59:59.999 del día objetivo

    const startDate = new Date(endDate);
    startDate.setHours(0, 0, 0, 0);

    const report = await automaticReportService.generateReport({
      reportType: 'daily',
      period: { startDate, endDate },
      includeAnomalies: true,
      autoExport: false,
    });
    results.push(report);
  }
  return results;
};

const connectDatabase = async () => {
  try {
    await mongoose.connect(config.database.mongodb, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('✅ Conectado a MongoDB para seeding de reportes automáticos');
  } catch (error) {
    logger.error('❌ No se pudo conectar a MongoDB', { error });
    process.exit(1);
  }
};

const seedAutomaticReports = async () => {
  await connectDatabase();

  try {
    logger.info('🌱 Iniciando seeding de reportes automáticos...');

    const dailyReports = await backfillDailyReports(DAILY_BACKFILL_DAYS);
    const weekly = await automaticReportService.generateWeeklyReport();
    const monthly = await automaticReportService.generateMonthlyReport();

    logger.info(
      `✅ Reportes generados: ${dailyReports.length} diarios (${dailyReports.map((r) => r._id).join(', ')}), weekly=${weekly._id} monthly=${monthly._id}`
    );
  } catch (error) {
    logger.error('❌ Error generando reportes automáticos', { error });
    throw error;
  } finally {
    await mongoose.connection.close();
    logger.info('🔌 Conexión a MongoDB cerrada');
  }
};

if (require.main === module) {
  seedAutomaticReports()
    .then(() => {
      logger.info('🎉 Seeding de reportes automáticos completado');
      process.exit(0);
    })
    .catch(() => {
      logger.error('💥 Falló el seeding de reportes automáticos');
      process.exit(1);
    });
}

export default seedAutomaticReports;
