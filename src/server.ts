import app from './app';
import { env } from '@/config/env';
import { logger } from '@/config/logger';
import { prisma } from '@/config/prisma';

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info('Database connected');
    app.listen(env.port, () => {
      logger.info(`Server running on http://localhost:${env.port}${env.apiPrefix}`);
    });
  } catch (err) {
    logger.error('Failed to start server', err);
    process.exit(1);
  }
}

const shutdown = async (signal: string) => {
  logger.info(`${signal} received, shutting down...`);
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap();
