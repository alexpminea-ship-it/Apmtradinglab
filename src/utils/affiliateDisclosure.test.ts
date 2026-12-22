import assert from 'node:assert/strict';
import test from 'node:test';
import { getPuPrimeAffiliateDisclosure } from './affiliateDisclosure';
import { getLocalizedLegalDocuments } from '../i18n/localizedData';
import type { AppLanguage } from '../types/trading';

const LANGUAGES: AppLanguage[] = ['en', 'it', 'es'];

test('English PU Prime disclosure contains the exact required legal sentences without zero-extra-cost claims', () => {
  const en = getPuPrimeAffiliateDisclosure('en');
  assert.deepEqual(en.paragraphs, [
    'APM Trading Lab may receive introducing broker (IB) affiliate compensation from PU Prime when users open an account through our link. Under our IB agreement, a markup of up to 2 pips may apply on spreads.',
    'Clients introduced through this link contract with PU Prime LLC, a company registered in St. Vincent and the Grenadines, registration no. 271 LLC 2020.',
    'PU Prime LLC is not authorised by CONSOB or by an EU financial regulator. APM Trading Lab is not a broker, does not hold client funds and does not provide financial advice or portfolio management.',
    'Forex and CFD trading involves high risk and may not be suitable for all investors. You may lose your invested capital.',
  ]);
  assert.doesNotMatch(en.paragraphs.join(' '), /no additional cost|zero extra/i);
});

test('all supported languages include PU Prime LLC, registration 271 LLC 2020, 2-pip IB disclosure, and CONSOB non-authorisation in disclosure & legal docs', () => {
  for (const lang of LANGUAGES) {
    const disclosure = getPuPrimeAffiliateDisclosure(lang);
    const joined = disclosure.paragraphs.join(' ');
    assert.equal(disclosure.paragraphs.length, 4);
    assert.match(joined, /PU Prime LLC/);
    assert.match(joined, /271 LLC 2020/);
    assert.match(joined, /CONSOB/);
    assert.match(joined, /Forex/);
    assert.match(joined, /CFD/);
    assert.match(joined, /2 pip/i);
    assert.doesNotMatch(joined, /no additional cost|senza alcun costo aggiuntivo|sin ningún coste adicional|zero extra|2023-00231|Saint Lucia|ASIC|Lloyd|Mauritius/i);

    const docs = getLocalizedLegalDocuments(lang);
    const affiliateDoc = docs.find((d) => d.id === 'affiliazioni');
    assert.ok(affiliateDoc, `Missing affiliazioni legal doc for ${lang}`);
    const legalJoined = affiliateDoc.paragraphs.join(' ');
    assert.match(legalJoined, /PU Prime LLC/);
    assert.match(legalJoined, /271 LLC 2020/);
    assert.match(legalJoined, /CONSOB/);
    assert.doesNotMatch(legalJoined, /no additional cost|senza alcun costo aggiuntivo|sin ningún coste adicional|zero extra|2023-00231|Saint Lucia|ASIC|Lloyd|Mauritius/i);
  }
});
