import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getInitials,
  MAX_AVATAR_DATA_URL_LENGTH,
  sanitizePhotoUrl,
} from './avatarImage';

test('getInitials computes clean monogram fallback', () => {
  assert.equal(getInitials('Marco Rossi'), 'MR');
  assert.equal(getInitials('Alex'), 'AL');
  assert.equal(getInitials('   '), 'TR');
});

test('sanitizePhotoUrl allows valid compact base64 images and https URLs, rejects unsafe schemes and oversized blobs', () => {
  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  assert.equal(sanitizePhotoUrl(validPng), validPng);

  const validHttps = 'https://example.com/avatar.jpg';
  assert.equal(sanitizePhotoUrl(validHttps), validHttps);

  assert.equal(sanitizePhotoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizePhotoUrl('data:text/html;base64,PHNjcmlwdD4='), '');

  const oversized = `data:image/jpeg;base64,${'A'.repeat(MAX_AVATAR_DATA_URL_LENGTH + 50)}`;
  assert.equal(sanitizePhotoUrl(oversized), '');
});
