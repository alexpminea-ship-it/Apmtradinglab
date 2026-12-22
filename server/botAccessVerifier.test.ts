import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOT_DOWNLOAD_TEMP_LOCKED,
  evaluateVerificationVerdict,
  MIN_REQUIRED_DEPOSIT,
  validateScreenshotPayload,
} from './botAccessVerifier.ts';

test('bot access verifier has no minimum deposit requirement and stays temporarily locked', () => {
  assert.equal(MIN_REQUIRED_DEPOSIT, 0);
  assert.equal(BOT_DOWNLOAD_TEMP_LOCKED, true);
});

test('evaluateVerificationVerdict accepts FP Trading registration with zero deposit and keeps bot temporarily locked in pending_review', () => {
  const result = evaluateVerificationVerdict({
    brokerDetected: true,
    accountOpened: true,
    depositConfirmed: false,
    detectedAmount: 0,
    detectedCurrency: 'EUR',
    detectedAccountRef: 'FP-882410',
    isLikelyFakeOrUnrelated: false,
    confidencePct: 92,
    summaryIt: '',
  });

  assert.equal(result.verdict, 'NEEDS_REVIEW');
  assert.equal(result.status, 'pending_review');
  assert.equal(result.checks.brokerDetected, true);
  assert.equal(result.checks.accountOpened, true);
  assert.ok(result.summaryIt.toLowerCase().includes('bloccato'));
});

test('evaluateVerificationVerdict routes low-confidence or partial screenshot to NEEDS_REVIEW', () => {
  const result = evaluateVerificationVerdict({
    brokerDetected: true,
    accountOpened: true,
    depositConfirmed: false,
    detectedAmount: 0,
    detectedCurrency: 'EUR',
    detectedAccountRef: '',
    isLikelyFakeOrUnrelated: false,
    confidencePct: 62,
    summaryIt: 'Immagine parzialmente sfocata, richiede controllo manuale.',
  });

  assert.equal(result.verdict, 'NEEDS_REVIEW');
  assert.equal(result.status, 'pending_review');
});

test('evaluateVerificationVerdict rejects unrelated or fake screenshot', () => {
  const result = evaluateVerificationVerdict({
    brokerDetected: false,
    accountOpened: false,
    depositConfirmed: false,
    detectedAmount: 0,
    detectedCurrency: 'EUR',
    detectedAccountRef: '',
    isLikelyFakeOrUnrelated: true,
    confidencePct: 95,
    summaryIt: 'Immagine non relativa al broker FP Trading.',
  });

  assert.equal(result.verdict, 'REJECTED');
  assert.equal(result.status, 'rejected');
});

test('validateScreenshotPayload blocks unsupported MIME types and sanitizes account ID', () => {
  assert.throws(
    () =>
      validateScreenshotPayload({
        mimeType: 'application/pdf',
        imageBase64: 'A'.repeat(200),
      }),
    /Formato immagine non supportato/
  );

  const validBase64 = Buffer.from('fake-png-image-bytes-'.repeat(20)).toString('base64');
  const ok = validateScreenshotPayload({
    mimeType: 'image/png',
    imageBase64: `data:image/png;base64,${validBase64}`,
    brokerAccountId: 'FP 991234!',
    declaredDepositEur: 0,
  });

  assert.equal(ok.mimeType, 'image/png');
  assert.equal(ok.brokerAccountId, 'FP991234');
  assert.equal(ok.declaredDepositEur, 0);
});
