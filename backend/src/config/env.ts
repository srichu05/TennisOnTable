import dotenv from 'dotenv';

dotenv.config();

type RuntimeEnvironment = 'development' | 'test' | 'production';

interface EnvironmentSource {
  [key: string]: string | undefined;
}

interface RuntimeConfig {
  port: number;
  nodeEnv: RuntimeEnvironment;
  isProduction: boolean;
  frontendOrigins: string[];
  databaseUrl: string;
  directUrl: string;
  clerkSecretKey: string;
  clerkPublishableKey: string;
}

export function parseFrontendOrigins(
  raw: string | undefined,
  isProduction: boolean,
  extraRaw?: string
): string[] {
  const combined = [raw, extraRaw]
    .filter((v): v is string => Boolean(v?.trim()))
    .join(',');

  if (!combined.trim()) {
    return isProduction ? [] : ['http://localhost:8080', 'http://localhost:5173'];
  }

  const seen = new Set<string>();
  const origins: string[] = [];
  for (const value of combined.split(',')) {
    const candidate = value.trim();
    if (!candidate) continue;
    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      throw new Error('FRONTEND_URL must contain valid HTTP(S) origins');
    }

    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      candidate.includes('*')
    ) {
      throw new Error('FRONTEND_URL must contain only exact HTTP(S) origins');
    }
    if (isProduction && url.protocol !== 'https:') {
      throw new Error('FRONTEND_URL must use HTTPS in production');
    }
    if (!seen.has(url.origin)) {
      seen.add(url.origin);
      origins.push(url.origin);
    }
  }
  return origins;
}

function requirePostgresUrl(name: string, value: string): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid PostgreSQL connection URL`);
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error(`${name} must use the PostgreSQL protocol`);
  }
  if (!['require', 'verify-ca', 'verify-full'].includes(url.searchParams.get('sslmode') || '')) {
    throw new Error(`${name} must require TLS in production`);
  }
}

export function parseEnvironment(source: EnvironmentSource): RuntimeConfig {
  const rawNodeEnv = source.NODE_ENV || 'development';
  if (!['development', 'test', 'production'].includes(rawNodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }
  const nodeEnv = rawNodeEnv as RuntimeEnvironment;
  const isProduction = nodeEnv === 'production';

  const port = source.PORT === undefined ? 5000 : Number(source.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const config: RuntimeConfig = {
    port,
    nodeEnv,
    isProduction,
    frontendOrigins: parseFrontendOrigins(
      source.FRONTEND_URL,
      isProduction,
      source.ALLOWED_ORIGINS
    ),
    databaseUrl: source.DATABASE_URL || '',
    directUrl: source.DIRECT_URL || '',
    clerkSecretKey: source.CLERK_SECRET_KEY || '',
    clerkPublishableKey: source.CLERK_PUBLISHABLE_KEY || '',
  };

  if (isProduction) {
    const missing = [
      ['DATABASE_URL', config.databaseUrl],
      ['DIRECT_URL', config.directUrl],
      ['CLERK_SECRET_KEY', config.clerkSecretKey],
      ['CLERK_PUBLISHABLE_KEY', config.clerkPublishableKey],
      ['FRONTEND_URL', source.FRONTEND_URL?.trim() || source.ALLOWED_ORIGINS?.trim()],
    ]
      .filter(([, value]) => !value?.trim())
      .map(([name]) => name);

    if (missing.length) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
    requirePostgresUrl('DATABASE_URL', config.databaseUrl);
    requirePostgresUrl('DIRECT_URL', config.directUrl);
    if (!config.clerkSecretKey.startsWith('sk_live_')) {
      throw new Error('CLERK_SECRET_KEY must be a production Clerk secret key');
    }
    if (!config.clerkPublishableKey.startsWith('pk_live_')) {
      throw new Error('CLERK_PUBLISHABLE_KEY must be a production Clerk publishable key');
    }
  }

  return config;
}

export const env = parseEnvironment(process.env);

export function assertRequiredEnv(): void {
  if (env.isProduction) return;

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
