import type { AppLanguage } from '../types/trading';

export interface PuPrimeAffiliateDisclosureCopy {
  heading: string;
  shortLine: string;
  paragraphs: readonly [string, string, string, string];
}

export const PU_PRIME_AFFILIATE_DISCLOSURE: Record<
  AppLanguage,
  PuPrimeAffiliateDisclosureCopy
> = {
  en: {
    heading: 'PU Prime Affiliate & Regulatory Disclosure',
    shortLine:
      'Affiliate link (IB compensation / up to 2-pip markup may apply) · PU Prime LLC (St. Vincent & the Grenadines, reg. 271 LLC 2020) · Not EU/CONSOB authorised · CFDs carry high risk of loss.',
    paragraphs: [
      'APM Trading Lab may receive introducing broker (IB) affiliate compensation from PU Prime when users open an account through our link. Under our IB agreement, a markup of up to 2 pips may apply on spreads.',
      'Clients introduced through this link contract with PU Prime LLC, a company registered in St. Vincent and the Grenadines, registration no. 271 LLC 2020.',
      'PU Prime LLC is not authorised by CONSOB or by an EU financial regulator. APM Trading Lab is not a broker, does not hold client funds and does not provide financial advice or portfolio management.',
      'Forex and CFD trading involves high risk and may not be suitable for all investors. You may lose your invested capital.',
    ],
  },
  it: {
    heading: 'Informativa Affiliazione e Regolamentazione PU Prime',
    shortLine:
      'Link affiliato (compenso IB / possibile markup fino a 2 pip) · PU Prime LLC (Saint Vincent e Grenadine, reg. 271 LLC 2020) · Non autorizzata UE/CONSOB · I CFD comportano alto rischio di perdita.',
    paragraphs: [
      'APM Trading Lab può ricevere un compenso di affiliazione (Introducing Broker) da PU Prime quando gli utenti aprono un conto tramite il nostro link. Il contratto IB prevede un possibile markup fino a 2 pip sugli spread.',
      'I clienti presentati tramite questo link stipulano il contratto con PU Prime LLC, società registrata a Saint Vincent e Grenadine, numero di registrazione 271 LLC 2020.',
      'PU Prime LLC non è autorizzata da CONSOB né da un’autorità di vigilanza finanziaria dell’UE. APM Trading Lab non è un broker, non detiene fondi dei clienti e non fornisce consulenza finanziaria né gestione di portafogli.',
      'Il trading su Forex e CFD comporta un rischio elevato e potrebbe non essere adatto a tutti gli investitori. Potresti perdere il capitale investito.',
    ],
  },
  es: {
    heading: 'Divulgación de Afiliación y Regulación de PU Prime',
    shortLine:
      'Enlace afiliado (compensación IB / posible markup hasta 2 pips) · PU Prime LLC (San Vicente y las Granadinas, reg. 271 LLC 2020) · No autorizada UE/CONSOB · Los CFD conllevan alto riesgo de pérdida.',
    paragraphs: [
      'APM Trading Lab puede recibir una compensación de afiliación (Introducing Broker) de PU Prime cuando los usuarios abren una cuenta a través de nuestro enlace. El acuerdo IB contempla un posible markup de hasta 2 pips en los spreads.',
      'Los clientes presentados a través de este enlace contratan con PU Prime LLC, sociedad registrada en San Vicente y las Granadinas, número de registro 271 LLC 2020.',
      'PU Prime LLC no está autorizada por CONSOB ni por un regulador financiero de la UE. APM Trading Lab no es un bróker, no custodia fondos de clientes y no presta asesoramiento financiero ni gestión de carteras.',
      'El trading de Forex y CFD conlleva un alto riesgo y puede no ser adecuado para todos los inversores. Puedes perder el capital invertido.',
    ],
  },
};

export function getPuPrimeAffiliateDisclosure(
  lang: AppLanguage
): PuPrimeAffiliateDisclosureCopy {
  return PU_PRIME_AFFILIATE_DISCLOSURE[lang] ?? PU_PRIME_AFFILIATE_DISCLOSURE.en;
}
