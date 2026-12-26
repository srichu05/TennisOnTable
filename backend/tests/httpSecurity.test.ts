import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('liveness and CORS responses expose the expected security behavior', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const liveResponse = await fetch(`${baseUrl}/api/health/live`);
    assert.equal(liveResponse.status, 200);
    assert.equal((await liveResponse.json()).status, 'ok');
    assert.equal(liveResponse.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(liveResponse.headers.get('referrer-policy'), 'no-referrer');

    const blockedOrigin = await fetch(`${baseUrl}/api/health/live`, {
      headers: { Origin: 'https://not-allowed.example.test' },
    });
    assert.equal(blockedOrigin.status, 403);
    assert.equal(blockedOrigin.headers.get('access-control-allow-origin'), null);

    const queryTokenResponse = await fetch(
      `${baseUrl}/api/events/dashboard?token=fake-clerk-token`
    );
    assert.ok([401, 503].includes(queryTokenResponse.status));
    assert.notEqual(queryTokenResponse.headers.get('content-type'), 'text/event-stream');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  }
});
