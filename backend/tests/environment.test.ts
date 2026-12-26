import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnvironment, parseFrontendOrigins } from '../src/config/env.js';

test('production configuration requires valid database, Clerk, and HTTPS origin settings', () => {
  assert.throws(
    () => parseEnvironment({ NODE_ENV: 'production' }),
    /Missing required production environment variables/
  );
  assert.throws(
    () => parseFrontendOrigins('http://app.example.com', true),
    /must use HTTPS/
  );
  assert.throws(
    () =>
      parseEnvironment({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://db.example.test/app',
        DIRECT_URL: 'postgres://db.example.test/app?sslmode=require',
        CLERK_SECRET_KEY: 'sk_live_example',
        CLERK_PUBLISHABLE_KEY: 'pk_live_example',
        FRONTEND_URL: 'https://app.example.test',
      }),
    /DATABASE_URL must require TLS/
  );

  const parsed = parseEnvironment({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://db.example.test/app?sslmode=require',
    DIRECT_URL: 'postgres://db.example.test/app?sslmode=require',
    CLERK_SECRET_KEY: 'sk_live_example',
    CLERK_PUBLISHABLE_KEY: 'pk_live_example',
    FRONTEND_URL: 'https://app.example.test',
  });
  assert.deepEqual(parsed.frontendOrigins, ['https://app.example.test']);
});

test('invalid ports and non-origin CORS entries fail configuration parsing', () => {
  assert.throws(() => parseEnvironment({ PORT: '70000' }), /PORT must be an integer/);
  assert.throws(
    () => parseFrontendOrigins('https://app.example.test/path', false),
    /only exact HTTP\(S\) origins/
  );
});
