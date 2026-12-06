import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw: string | undefined): string[] => {
  if (!raw) return ['http://localhost:8080', 'http://localhost:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  frontendOrigins: parseOrigins(process.env.FRONTEND_URL),
  databaseUrl: process.env.DATABASE_URL || '',
  directUrl: process.env.DIRECT_URL || '',
  clerkSecretKey: process.env.CLERK_SECRET_KEY || '',
  clerkPublishableKey: process.env.CLERK_PUBLISHABLE_KEY || '',
};

export function assertRequiredEnv(): void {
  const missing: string[] = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.clerkSecretKey) missing.push('CLERK_SECRET_KEY');
  if (!env.clerkPublishableKey) missing.push('CLERK_PUBLISHABLE_KEY');

  if (missing.length > 0) {
    console.warn(
      `[ENV WARNING] Missing required environment variables: ${missing.join(', ')}. ` +
        'Database or authentication calls will fail until backend/.env is configured.'
    );
  }
}
