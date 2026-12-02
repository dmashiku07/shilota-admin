const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const axios = require('axios');
const config = require('../config');
const cets = require('../services/cetsService');
const jwt = require('jsonwebtoken');

test('CeTS business failure retains the response and request for admin review', async () => {
  const oldConfig = { ...config.cets };
  const oldCreate = axios.create;
  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  Object.assign(config.cets, { enabled: true, baseUrl: 'https://example.test/', audience: 'test', issuer: 'test', subject: 'test', keyId: 'test-key', privateKey: keys.privateKey, publicKey: keys.publicKey });
  const upstream = { statusCode: 5008, message: 'Test record not found' };
  axios.create = () => ({ post: async () => ({ data: upstream }) });
  try {
    await assert.rejects(cets.submitDriver({ full_name: 'Test Driver', email: 'test@example.test', phone_number: '0712345678', driver_license_number: 'DL-TEST', licence_category: 'D' }), error => {
      assert.equal(error.upstreamStatus, 200);
      assert.deepEqual(error.upstreamBody, upstream);
      assert.equal(error.requestPayload.licenceCategory, 'D');
      return true;
    });
  } finally {
    Object.assign(config.cets, oldConfig);
    axios.create = oldCreate;
  }
});

test('generated CeTS token uses the published key ID even when no explicit ID is configured', () => {
  const oldConfig = { ...config.cets };
  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  Object.assign(config.cets, { enabled: true, baseUrl: 'https://example.test/', audience: 'test', issuer: 'test', subject: 'test', keyId: '', privateKey: keys.privateKey, publicKey: keys.publicKey });
  try {
    const token = cets.createAccessToken();
    assert.equal(jwt.decode(token, { complete: true }).header.kid, cets.getJwks().keys[0].kid);
  } finally { Object.assign(config.cets, oldConfig); }
});
