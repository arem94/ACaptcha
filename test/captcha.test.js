'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.CAPTCHA_LENGTH = '4';
const { createApp } = require('../src/app');
const app = createApp();

test('health endpoint reports service status', async () => {
  const response = await request(app).get('/captcha/health');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { success: true, status: 'ok' });
});

test('captcha endpoint returns an id and an SVG with configured digit count', async () => {
  const response = await request(app).get('/captcha/api');
  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.match(response.body.captchaId, /^[0-9a-f-]{36}$/i);
  assert.match(response.body.image, /^data:image\/svg\+xml;base64,/);
  assert.equal(typeof response.body.expiresIn, 'number');
  assert.equal(Object.hasOwn(response.body, 'answer'), false);

  const svg = Buffer.from(response.body.image.split(',')[1], 'base64').toString('utf8');
  // svg-captcha renders each character as one path and adds two noise paths.
  assert.equal((svg.match(/<path\b/g) || []).length, 6);
});

test('verification rejects missing fields', async () => {
  const response = await request(app).post('/captcha/api/verify').send({ captchaId: 'test-id' });
  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});

test('verification rejects unknown or expired ids', async () => {
  const response = await request(app)
    .post('/captcha/api/verify')
    .send({ captchaId: 'unknown-id', answer: '1234' });
  assert.equal(response.status, 410);
  assert.equal(response.body.valid, false);
});
