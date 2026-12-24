import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { resolveGuestId } from './auth.ts';

test('guest identity ignores client-controlled forwarded and guest-ID headers', async () => {
  const app = express();
  app.get('/', (req, res) => res.send(resolveGuestId(req)));
  const server = app.listen(0, '127.0.0.1');

  try {
    await new Promise<void>((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');

    const getId = async (guestId: string, forwardedFor: string) => {
      const response = await fetch(`http://127.0.0.1:${address.port}/`, {
        headers: {
          'user-agent': 'quota-test',
          'x-guest-id': guestId,
          'x-forwarded-for': forwardedFor,
        },
      });
      return response.text();
    };

    assert.equal(
      await getId('guest-id-first', '203.0.113.1'),
      await getId('guest-id-second', '203.0.113.2')
    );
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
