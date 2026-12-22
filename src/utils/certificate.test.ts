import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCertificateCode,
  formatCertificateDate,
  sanitizeCertificateFilename,
} from './certificate';

test('buildCertificateCode is deterministic and follows APM-CERT-YYYY-XXXXXX format', () => {
  const c1 = buildCertificateCode('Marco Rossi', 'uid_student_1', '2026-12-19');
  const c2 = buildCertificateCode('Marco Rossi', 'uid_student_1', '2026-12-19');
  const c3 = buildCertificateCode('Giulia Bianchi', 'uid_student_2', '2026-12-19');

  assert.equal(c1, c2);
  assert.notEqual(c1, c3);
  assert.match(c1, /^APM-CERT-2026-[A-Z0-9]{6}$/);
  assert.match(c3, /^APM-CERT-2026-[A-Z0-9]{6}$/);
});

test('sanitizeCertificateFilename cleans accents and special characters cleanly', () => {
  assert.equal(
    sanitizeCertificateFilename('Niccolò D’Angelo!'),
    'Certificato-APM-Trading-Lab-Niccolo-D-Angelo.png'
  );
  assert.equal(
    sanitizeCertificateFilename('   '),
    'Certificato-APM-Trading-Lab-Studente.png'
  );
});

test('formatCertificateDate formats ISO dates cleanly per language', () => {
  const it = formatCertificateDate('2026-12-19', 'it');
  const en = formatCertificateDate('2026-12-19', 'en');
  assert.ok(it.includes('2026'));
  assert.ok(en.includes('2026'));
});
