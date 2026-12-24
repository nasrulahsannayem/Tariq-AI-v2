import assert from 'node:assert/strict';
import test from 'node:test';
import { isOwnerEmail, isSafeExternalUrl } from './store.ts';

test('allows ordinary external HTTP(S) URLs', () => {
  assert.equal(isSafeExternalUrl('https://api.example.com/v1'), true);
  assert.equal(isSafeExternalUrl('https://8.8.8.8/v1'), true);
});

test('rejects local, private, and reserved IP literals', () => {
  for (const url of [
    'http://localhost',
    'http://service.localhost',
    'http://127.1',
    'http://2130706433',
    'http://10.0.0.1',
    'http://172.16.0.1',
    'http://192.168.1.1',
    'http://169.254.169.254',
    'http://100.64.0.1',
    'http://224.0.0.1',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
  ]) {
    assert.equal(isSafeExternalUrl(url), false, url);
  }
});

test('rejects URLs containing credentials and non-web protocols', () => {
  assert.equal(isSafeExternalUrl('https://user:pass@example.com'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
});

test('promotes only the configured owner and additional admin emails', () => {
  const previousOwner = process.env.OWNER_EMAIL;
  const previousAdmins = process.env.ADMIN_EMAILS;
  process.env.OWNER_EMAIL = 'owner@example.com';
  process.env.ADMIN_EMAILS = 'admin@example.com';

  try {
    assert.equal(isOwnerEmail('OWNER@example.com'), true);
    assert.equal(isOwnerEmail('admin@example.com'), true);
    assert.equal(isOwnerEmail('other@example.com'), false);
  } finally {
    if (previousOwner === undefined) delete process.env.OWNER_EMAIL;
    else process.env.OWNER_EMAIL = previousOwner;
    if (previousAdmins === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previousAdmins;
  }
});
