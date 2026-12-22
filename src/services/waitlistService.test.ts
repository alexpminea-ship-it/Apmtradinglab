import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildWaitlistCsv } from './waitlistService';
import type { WaitlistSubscriberRecord } from '../types/trading';

describe('waitlistService - CSV export', () => {
  it('correctly formats waitlist subscribers into CSV with headers', () => {
    const dummySubs: WaitlistSubscriberRecord[] = [
      {
        id: 'wl_mario_rossi',
        name: 'Mario Rossi',
        email: 'mario.rossi@example.com',
        preferredMarket: 'Forex',
        experienceLevel: 'Intermedio',
        queueNumber: 49,
        referralCode: 'APM-XYZ123',
        status: 'in_attesa',
        notes: 'Interessato a scalping EUR/USD',
        createdAtIso: '2026-12-12T10:00:00.000Z',
        updatedAtIso: '2026-12-12T10:00:00.000Z',
      },
      {
        id: 'wl_lucia_bianchi',
        name: 'Lucia Bianchi',
        email: 'lucia.b@example.com',
        preferredMarket: 'Crypto',
        experienceLevel: 'Principiante',
        queueNumber: 50,
        referralCode: 'APM-ABC789',
        status: 'invitato',
        createdAtIso: '2026-12-12T11:00:00.000Z',
        updatedAtIso: '2026-12-12T11:00:00.000Z',
      },
    ];

    const csv = buildWaitlistCsv(dummySubs);
    assert.ok(csv.includes('"Posizione (#)"'));
    assert.ok(csv.includes('"mario.rossi@example.com"'));
    assert.ok(csv.includes('"APM-XYZ123"'));
    assert.ok(csv.includes('"Lucia Bianchi"'));
    assert.ok(csv.includes('"in_attesa"'));
    assert.ok(csv.includes('"invitato"'));

    const lines = csv.split('\n');
    assert.equal(lines.length, 3, 'Should have header line plus 2 subscriber rows');
  });

  it('handles empty subscriber list gracefully', () => {
    const csv = buildWaitlistCsv([]);
    assert.ok(csv.includes('"Nome Completo"'));
    const lines = csv.split('\n');
    assert.equal(lines.length, 1);
  });

  it('sanitizes potential spreadsheet formula injection in notes', () => {
    const maliciousSub: WaitlistSubscriberRecord = {
      id: 'wl_test',
      name: 'Tester',
      email: 'test@example.com',
      preferredMarket: 'Azioni',
      experienceLevel: 'Avanzato',
      queueNumber: 1,
      referralCode: 'APM-SECURE',
      status: 'in_attesa',
      notes: '=SUM(A1:A10)',
      createdAtIso: '2026-12-12T10:00:00.000Z',
      updatedAtIso: '2026-12-12T10:00:00.000Z',
    };

    const csv = buildWaitlistCsv([maliciousSub]);
    assert.ok(csv.includes("\"'=SUM(A1:A10)\""), 'Formula should be escaped with leading single quote');
  });
});
