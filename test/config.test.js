import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the user values and trims the host', () => {
  const config = normalizeConfig({
    host: ' 192.168.1.50 ',
    port: 1885,
    username: 'u',
    password: 'p',
  });
  assert.deepEqual(config, { host: '192.168.1.50', port: 1885, username: 'u', password: 'p' });
});

test('normalizeConfig coerces a numeric string and rejects an invalid port', () => {
  assert.equal(normalizeConfig({ port: '1885' }).port, 1885);
  assert.equal(normalizeConfig({ port: 'abc' }).port, DEFAULT_CONFIG.port);
  assert.equal(normalizeConfig({ port: 70000 }).port, DEFAULT_CONFIG.port);
});
