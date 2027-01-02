import { createApp } from './app.js';
import { assertRequiredEnv, env } from './config/env.js';
import { checkDatabaseConnection, disconnectDatabase } from './config/database.js';

assertRequiredEnv();

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', async () => {
  console.log(`[SERVER] TennisOnTable backend listening on 0.0.0.0:${env.port} (${env.nodeEnv})`);
  const dbStatus = await checkDatabaseConnection();
  if (dbStatus.ok) {
    console.log('[DB] Connected to NeonDB PostgreSQL successfully');
  } else {
    console.warn(`[DB] Database connection check failed: ${dbStatus.error}`);
  }
});

async function shutdown(signal: string) {
  console.log(`[SERVER] ${signal} received, shutting down gracefully...`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
