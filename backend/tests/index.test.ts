if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
}

await import('./roleAuthorization.test.js');
await import('./environment.test.js');
await import('./httpSecurity.test.js');
await import('./publicSpectator.test.js');
await import('./organizerApproval.test.js');
await import('./playerAnalytics.test.js');

if (process.env.TEST_DATABASE_URL) {
  await import('./criticalWorkflows.test.js');
} else {
  const { default: test } = await import('node:test');
  test('PostgreSQL critical workflow integration tests (set TEST_DATABASE_URL)', {
    skip: 'TEST_DATABASE_URL is not configured',
  }, () => {});
}
