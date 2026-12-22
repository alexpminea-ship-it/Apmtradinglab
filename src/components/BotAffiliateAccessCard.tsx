import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_BROKER_AFFILIATE_URL } from '../data/marketData';
import {
  fetchMyBotAccessRequest,
  FP_MARKETS_AFFILIATE_CODE,
  prepareBrokerScreenshotFiles,
  saveMyBotAccessRequest,
  triggerVerifiedBotDownload,
  verifyBrokerScreenshotWithBot,
} from '../services/botAccessService';
import type {
  AppLanguage,
  BotAccessRequestRecord,
} from '../types/trading';
import { PuPrimeAffiliateDisclosure } from './PuPrimeAffiliateDisclosure';

interface BotAffiliateAccessCardProps {
  authUser: User | null;
  userDisplayName?: string;
  lang: AppLanguage;
  isOwner?: boolean;
  isDelegatedViewer?: boolean;
  affiliateUrl?: string;
  onPartnerClick?: (partnerName: string) => void;
  onGoToAccount?: () => void;
}

/**
 * While true, downloadable MT5 Bot access remains temporarily locked for
 * non-owner accounts pending official public release. Users still register
 * via the FP Trading affiliate link to reserve priority access with no
 * minimum deposit required by APM Trading Lab.
 */
const BOT_DOWNLOAD_TEMPORARILY_LOCKED = true;

export const BotAffiliateAccessCard: React.FC<BotAffiliateAccessCardProps> = ({
  authUser,
  userDisplayName,
  lang,
  isOwner = false,
  isDelegatedViewer = false,
  affiliateUrl = OFFICIAL_BROKER_AFFILIATE_URL,
  onPartnerClick,
  onGoToAccount,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const [record, setRecord] = useState<BotAccessRequestRecord | null>(null);
  const [loadingRecord, setLoadingRecord] = useState(false);

  const [brokerAccountId, setBrokerAccountId] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [analysisPayload, setAnalysisPayload] = useState<{
    base64: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
    thumb: string;
    fileName: string;
  } | null>(null);

  const [preparingImage, setPreparingImage] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  useEffect(() => {
    if (!authUser) {
      setRecord(null);
      return;
    }
    let cancelled = false;
    setLoadingRecord(true);
    void fetchMyBotAccessRequest(authUser.uid)
      .then((res) => {
        if (cancelled) return;
        setRecord(res);
        if (res?.brokerAccountId) {
          setBrokerAccountId(res.brokerAccountId);
        }
      })
      .catch(() => {
        // Ignore silent fetch error on initial mount
      })
      .finally(() => {
        if (!cancelled) setLoadingRecord(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const canDownloadBot =
    isOwner ||
    isDelegatedViewer ||
    (!BOT_DOWNLOAD_TEMPORARILY_LOCKED && record?.status === 'verified');

  const isRegistrationSubmitted =
    record?.status === 'verified' || record?.status === 'pending_review';

  const handleCopyAffiliate = async () => {
    try {
      await navigator.clipboard.writeText(affiliateUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard blocked in iframe fallback ignored cleanly
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setPreparingImage(true);
    try {
      const prepared = await prepareBrokerScreenshotFiles(file);
      setAnalysisPayload({
        base64: prepared.analysisBase64,
        mimeType: prepared.analysisMimeType,
        thumb: prepared.thumbnailDataUrl,
        fileName: file.name,
      });
      setPreviewUrl(
        prepared.thumbnailDataUrl ||
          `data:${prepared.analysisMimeType};base64,${prepared.analysisBase64}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not read screenshot.'
            : isEs
              ? 'No se pudo leer la captura.'
              : 'Errore nella lettura dello screenshot.'
      );
    } finally {
      setPreparingImage(false);
    }
  };

  const handleVerifyWithBot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      setErrorMsg(
        isEn
          ? 'Please sign in with Google first to submit your PU Prime registration.'
          : isEs
            ? 'Inicia sesión con Google primero para enviar tu registro en PU Prime.'
            : 'Effettua prima l’accesso con Google per inviare la conferma di iscrizione.'
      );
      return;
    }
    if (!analysisPayload) {
      setErrorMsg(
        isEn
          ? 'Please upload a screenshot confirming your PU Prime registration.'
          : isEs
            ? 'Sube una captura que confirme tu registro en PU Prime.'
            : 'Carica prima uno screenshot che mostri la registrazione sul portale PU Prime.'
      );
      return;
    }

    setErrorMsg('');
    setVerifying(true);
    try {
      const verification = await verifyBrokerScreenshotWithBot(authUser, {
        imageBase64: analysisPayload.base64,
        mimeType: analysisPayload.mimeType,
        brokerAccountId: brokerAccountId.trim(),
        declaredDepositEur: 0,
      });

      const saved = await saveMyBotAccessRequest(authUser, {
        displayName: userDisplayName || authUser.displayName || 'Trader APM',
        brokerAccountId: brokerAccountId.trim(),
        declaredDepositEur: 0,
        screenshotThumb: analysisPayload.thumb,
        verification,
      });

      setRecord(saved);
      if (saved.brokerAccountId) {
        setBrokerAccountId(saved.brokerAccountId);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Error while verifying the screenshot.'
            : isEs
              ? 'Error al verificar la captura.'
              : 'Errore durante la verifica automatica dello screenshot.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadBot = () => {
    triggerVerifiedBotDownload({
      holderName: userDisplayName || authUser?.displayName || 'APM Member',
      brokerAccountId: record?.brokerAccountId || brokerAccountId || 'PU-VERIFIED',
    });
    setDownloadedNotice(true);
    setTimeout(() => setDownloadedNotice(false), 4000);
  };

  return (
    <section
      aria-label={
        isEn
          ? 'Bot Access & PU Prime Affiliate Registration'
          : isEs
            ? 'Acceso al Bot y Registro Afiliado PU Prime'
            : 'Accesso Bot & Iscrizione Affiliata PU Prime'
      }
      className="rounded-2xl obsidian-panel border border-[#59F6DB]/30 overflow-hidden"
    >
      {/* Top Executive Header */}
      <div className="p-5 sm:p-6 border-b border-white/[0.08] bg-gradient-to-r from-[#59F6DB]/12 via-[#0E1728] to-[#080E1B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/40 text-[#59F6DB] shrink-0">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#59F6DB]">
              {isEn
                ? `Official Affiliate Access · PU Prime affid ${FP_MARKETS_AFFILIATE_CODE}`
                : isEs
                  ? `Acceso Afiliado Oficial · PU Prime affid ${FP_MARKETS_AFFILIATE_CODE}`
                  : `Accesso Ufficiale Bot · PU Prime affid ${FP_MARKETS_AFFILIATE_CODE}`}
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-[#F1F6FF] mt-0.5">
              {isEn
                ? 'APM Trading Lab Bot — Temporarily Locked'
                : isEs
                  ? 'Bot APM Trading Lab — Bloqueado Temporalmente'
                  : 'Bot APM Trading Lab — Bloccato Momentaneamente'}
            </h3>
            <p className="text-xs sm:text-sm text-[#A3B4CD] mt-1 leading-relaxed max-w-2xl">
              {isEn
                ? 'The downloadable MetaTrader 5 Bot (.mq5) is temporarily locked while we complete the final release checks. To reserve priority access when it opens, you still need to register on PU Prime via our official affiliate link — no minimum deposit is required by the site.'
                : isEs
                  ? 'La descarga del Bot MetaTrader 5 (.mq5) está bloqueada temporalmente mientras preparamos el lanzamiento final. Para reservar acceso prioritario, igualmente debes registrarte en PU Prime mediante nuestro enlace afiliado oficial (sin depósito mínimo exigido por el sitio).'
                  : 'Il download del Bot MetaTrader 5 (.mq5) è momentaneamente bloccato in attesa del rilascio ufficiale. Per restare in lista prioritaria quando verrà aperto, devi comunque registrarti su PU Prime tramite il nostro link affiliato ufficiale — non è richiesto alcun deposito minimo dal sito.'}
            </p>
          </div>
        </div>

        {/* Status Indicator */}
        <div className="shrink-0">
          {canDownloadBot ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#22C55E]/12 border border-[#22C55E]/35 text-xs font-semibold text-[#57EDC4]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {isEn ? 'Owner Access Active' : isEs ? 'Acceso Propietario' : 'Accesso Owner Attivo'}
              </span>
            </div>
          ) : isRegistrationSubmitted ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/35 text-xs font-semibold text-[#FCD34D]">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Registered · Awaiting Release'
                  : isEs
                    ? 'Registrado · En Espera'
                    : 'Registrato · Bot in Rilascio'}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/35 text-xs font-semibold text-[#FCD34D]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Temporarily Locked'
                  : isEs
                    ? 'Bloqueado Temporalmente'
                    : 'Bloccato Momentaneamente'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3-Step Workflow Grid */}
      <div className="p-5 sm:p-6 space-y-6">
        <PuPrimeAffiliateDisclosure lang={lang} variant="card" />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Step 1 */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#59F6DB]">
                  Step 01
                </span>
                <span className="text-[10px] font-mono text-[#A3B4CD]">
                  affid {FP_MARKETS_AFFILIATE_CODE}
                </span>
              </div>
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Register on PU Prime via Affiliate Link'
                  : isEs
                    ? 'Regístrate en PU Prime con el Enlace'
                    : 'Registrati su PU Prime dal Link Affiliato'}
              </h4>
              <p className="text-xs text-[#A3B4CD] mt-1.5 leading-relaxed">
                {isEn
                  ? 'Optional PU Prime account registration via our IB affiliate link below. APM Trading Lab may receive IB compensation (a markup of up to 2 pips may apply on spreads). No minimum deposit is required by APM Trading Lab.'
                  : isEs
                    ? 'Registro opcional en PU Prime mediante nuestro enlace IB inferior. APM Trading Lab puede recibir compensación IB (posible markup hasta 2 pips en spreads). Sin depósito mínimo exigido por el sitio.'
                    : 'Registrazione facoltativa su PU Prime tramite il link IB qui sotto. APM Trading Lab può ricevere compenso IB (possibile markup fino a 2 pip sugli spread). Nessun deposito minimo richiesto dal sito.'}
              </p>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2">
                <a
                  href={affiliateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onPartnerClick?.('PU Prime (Bot Affiliate)')}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-lg gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 text-center"
                >
                  <span>
                    {isEn
                      ? 'Register on PU Prime'
                      : isEs
                        ? 'Registrarse en PU Prime'
                        : 'Registrati su PU Prime'}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyAffiliate()}
                  title={
                    isEn
                      ? 'Copy affiliate link'
                      : isEs
                        ? 'Copiar enlace afiliado'
                        : 'Copia link affiliato'
                  }
                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#0E1728] border border-white/[0.10] hover:border-[#59F6DB]/50 text-[#A3B4CD] hover:text-[#59F6DB] inline-flex items-center justify-center transition-colors"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-[#57EDC4]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <PuPrimeAffiliateDisclosure lang={lang} variant="short" className="text-left" />
            </div>
          </div>

          {/* Step 2 */}
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#59F6DB]">
                  Step 02
                </span>
                <span className="text-[10px] font-mono font-semibold text-[#6EE7B7]">
                  {isEn ? 'NO DEPOSIT REQ.' : isEs ? 'SIN DEPÓSITO' : 'SENZA DEPOSITO'}
                </span>
              </div>
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Confirm Your Registration'
                  : isEs
                    ? 'Confirma tu Registro'
                    : 'Conferma la Tua Iscrizione'}
              </h4>
              <p className="text-xs text-[#A3B4CD] mt-1.5 leading-relaxed">
                {isEn
                  ? 'Sign in with Google on this site and upload a quick screenshot of your PU Prime portal or welcome email so we can attach your profile to the priority queue.'
                  : isEs
                    ? 'Inicia sesión con Google y sube una captura rápida de tu portal o email de bienvenida de PU Prime para añadir tu perfil a la lista prioritaria.'
                    : 'Accedi con Google qui sotto e carica uno screenshot del portale PU Prime o dell’email di conferma iscrizione per registrare la tua priorità senza dover versare alcun importo minimo.'}
              </p>
            </div>
            <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 text-[11px] text-[#A3B4CD]">
              {isEn
                ? 'Tip: you can hide personal details; just keep the PU Prime name visible.'
                : isEs
                  ? 'Consejo: puedes ocultar datos personales; deja visible el nombre PU Prime.'
                  : 'Consiglio: oscura pure eventuali dati sensibili, lasciando visibile il nome PU Prime.'}
            </div>
          </div>

          {/* Step 3 */}
          <div className="rounded-xl bg-[#080E1B] border border-[#F59E0B]/25 p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#FCD34D]">
                  Step 03
                </span>
                <span className="text-[10px] font-mono text-[#FCD34D]">
                  {isEn ? 'LOCKED' : isEs ? 'BLOQUEADO' : 'IN ATTESA'}
                </span>
              </div>
              <h4 className="text-sm font-semibold text-[#F1F6FF]">
                {isEn
                  ? 'Bot Download Temporarily Locked'
                  : isEs
                    ? 'Descarga del Bot Bloqueada'
                    : 'Download Bot Bloccato Momentaneamente'}
              </h4>
              <p className="text-xs text-[#A3B4CD] mt-1.5 leading-relaxed">
                {isEn
                  ? 'The MT5 file (.mq5) is currently paused for public download. Meanwhile, you can watch the Live Bot Preview and follow the automated Telegram Signal Room for free.'
                  : isEs
                    ? 'El archivo MT5 (.mq5) está pausado temporalmente. Mientras tanto puedes ver la Vista Previa del Bot en vivo y seguir la Sala de Señales de Telegram.'
                    : 'Il file MT5 (.mq5) non è ancora scaricabile dal pubblico. Nel frattempo puoi seguire in diretta l’Anteprima Bot sul sito e la Sala Segnali Telegram ufficiale (@apmtradinglab).'}
              </p>
            </div>
            <div className="rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/25 px-3 py-2 text-[11px] text-[#FCD34D] flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Registered members receive priority unlock'
                  : isEs
                    ? 'Acceso prioritario para usuarios registrados'
                    : 'Priorità riservata agli iscritti confermati'}
              </span>
            </div>
          </div>
        </div>

        {/* Owner / Delegated Viewer Vault */}
        {canDownloadBot && (
          <div className="rounded-xl bg-gradient-to-br from-[#22C55E]/10 via-[#080E1B] to-[#59F6DB]/10 border border-[#22C55E]/35 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-[#57EDC4]">
                  <ShieldCheck className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isOwner
                      ? 'Accesso Fondatore Attivo — Download Riservato Owner'
                      : isDelegatedViewer
                        ? 'Accesso Delegato Attivo — Download Riservato'
                        : 'Download Bot Pronto'}
                  </span>
                </div>
                <p className="text-xs text-[#A3B4CD] leading-relaxed">
                  Il download pubblico resta bloccato momentaneamente per gli altri utenti; come amministratore puoi scaricare il file MetaTrader 5 (.mq5) in qualsiasi momento.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadBot}
                className="min-h-[46px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Scarica Bot PU Prime (.mq5)</span>
              </button>
            </div>

            {downloadedNotice && (
              <div
                role="status"
                className="rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/35 px-3.5 py-2 text-xs text-[#57EDC4] flex items-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Download avviato: APM_Trading_Lab_PU_Prime_Bot.mq5! Copia il file in MT5 -&gt; File -&gt; Apri Scheda Dati -&gt; MQL5/Experts, compila in MetaEditor (F7) e attiva &quot;Algo Trading&quot;.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Temporarily Locked Registration & Priority Form (non-owners) */}
        {!canDownloadBot && (
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-5 space-y-5">
            {/* Explicit Lock Notice */}
            <div className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-4 py-3 flex items-start gap-3">
              <Lock className="h-4 w-4 text-[#FCD34D] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#FDE68A] leading-relaxed">
                <strong className="text-[#FCD34D]">
                  {isEn
                    ? 'Download temporarily paused:'
                    : isEs
                      ? 'Descarga pausada temporalmente:'
                      : 'Download momentaneamente bloccato:'}
                </strong>{' '}
                {isEn
                  ? 'The MT5 Bot cannot be downloaded yet. Please complete your registration on PU Prime and send your confirmation below so your account is ready as soon as we unlock public access.'
                  : isEs
                    ? 'El Bot MT5 aún no está disponible para descarga. Completa tu registro en PU Prime y envía la confirmación abajo para tener acceso prioritario al lanzamiento.'
                    : 'il file MT5 del Bot non è ancora sbloccato al pubblico. Completa comunque l’iscrizione su PU Prime dal link affiliato e invia qui sotto la conferma per restare in lista prioritaria (senza alcun deposito minimo richiesto dal sito).'}
              </div>
            </div>

            {!authUser ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-[#F1F6FF]">
                    {isEn
                      ? 'Sign in with Google to save your registration'
                      : isEs
                        ? 'Inicia sesión con Google para guardar tu registro'
                        : 'Accedi con Google per registrare la tua iscrizione'}
                  </h4>
                  <p className="text-xs text-[#A3B4CD]">
                    {isEn
                      ? 'We save your priority status on your personal account so you are ready when the Bot unlocks.'
                      : isEs
                        ? 'Guardamos tu estado prioritario en tu cuenta personal para cuando se desbloquee el Bot.'
                        : 'Salviamo lo stato della tua iscrizione sul tuo account personale così sarai pronto appena il Bot verrà sbloccato.'}
                  </p>
                </div>
                {onGoToAccount && (
                  <button
                    type="button"
                    onClick={onGoToAccount}
                    className="min-h-[42px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Sign in with Google'
                        : isEs
                          ? 'Continuar con Google'
                          : 'Accedi con Google'}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleVerifyWithBot(e)} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#F1F6FF]">
                      {isEn
                        ? 'Confirm PU Prime Registration (Priority Queue)'
                        : isEs
                          ? 'Confirmar Registro PU Prime (Lista Prioritaria)'
                          : 'Conferma Iscrizione PU Prime (Lista Prioritaria)'}
                    </h4>
                    <p className="text-xs text-[#A3B4CD] mt-0.5">
                      {isEn
                        ? 'Upload a screenshot of your PU Prime account portal or welcome email (PNG, JPG, WebP).'
                        : isEs
                          ? 'Sube una captura del portal PU Prime o del email de bienvenida (PNG, JPG, WebP).'
                          : 'Carica uno screenshot del portale PU Prime o dell’email di registrazione (PNG, JPG, WebP).'}
                    </p>
                  </div>
                  {loadingRecord && (
                    <span className="text-[11px] text-[#A3B4CD]">
                      {isEn ? 'Checking status...' : isEs ? 'Comprobando estado...' : 'Controllo stato...'}
                    </span>
                  )}
                </div>

                <div className="max-w-md">
                  <label
                    htmlFor="fp-account-id"
                    className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
                  >
                    {isEn
                      ? 'PU Prime Account / Client ID (optional)'
                      : isEs
                        ? 'ID de Cliente o Cuenta PU Prime (opcional)'
                        : 'ID Cliente o Numero Conto PU Prime (opzionale)'}
                  </label>
                  <input
                    id="fp-account-id"
                    type="text"
                    value={brokerAccountId}
                    onChange={(e) => setBrokerAccountId(e.target.value)}
                    maxLength={40}
                    placeholder={isEn ? 'e.g. 5128490' : isEs ? 'Ej. 5128490' : 'Es. 5128490'}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0E1728] border border-white/[0.10] text-sm text-[#F1F6FF] font-mono focus:outline-none focus:border-[#59F6DB]"
                  />
                </div>

                {/* Upload Dropzone */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_220px] gap-4 items-stretch">
                  <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#59F6DB]/40 hover:border-[#59F6DB] bg-[#0E1728] px-4 py-6 cursor-pointer transition-colors text-center">
                    <Upload className="h-6 w-6 text-[#59F6DB]" aria-hidden="true" />
                    <div className="text-xs font-semibold text-[#F1F6FF]">
                      {preparingImage
                        ? isEn
                          ? 'Optimizing screenshot...'
                          : isEs
                            ? 'Optimizando captura...'
                            : 'Ottimizzazione screenshot in corso...'
                        : analysisPayload
                          ? `${isEn ? 'Selected' : isEs ? 'Archivo listo' : 'File pronto'}: ${analysisPayload.fileName}`
                          : isEn
                            ? 'Click to select your PU Prime registration screenshot'
                            : isEs
                              ? 'Haz clic para seleccionar la captura de PU Prime'
                              : 'Clicca per caricare lo screenshot di iscrizione PU Prime'}
                    </div>
                    <p className="text-[11px] text-[#A3B4CD]">
                      {isEn
                        ? 'Show PU Prime portal / welcome email (no deposit required)'
                        : isEs
                          ? 'Muestra el portal o email de PU Prime (sin depósito requerido)'
                          : 'Mostra portale o email di conferma PU Prime (nessun deposito richiesto)'}
                    </p>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleFileSelected(e)}
                      disabled={preparingImage || verifying}
                      className="sr-only"
                    />
                  </label>

                  <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] p-2.5 flex items-center justify-center min-h-[124px] overflow-hidden">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={
                          isEn
                            ? 'PU Prime registration screenshot preview'
                            : isEs
                              ? 'Vista previa de captura PU Prime'
                              : 'Anteprima screenshot iscrizione PU Prime'
                        }
                        className="max-h-[140px] w-auto object-contain rounded-lg"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-[11px] text-[#6B7280]">
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                        <span>
                          {isEn
                            ? 'Screenshot preview'
                            : isEs
                              ? 'Vista previa'
                              : 'Anteprima screenshot'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FF8AA3] flex items-start gap-2"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#A3B4CD]">
                    {isEn
                      ? 'The screenshot is checked securely to confirm your PU Prime registration.'
                      : isEs
                        ? 'La captura se verifica de forma segura solo para confirmar tu registro en PU Prime.'
                        : 'Lo screenshot viene verificato in modo sicuro solo per confermare l’iscrizione a PU Prime.'}
                  </p>
                  <button
                    type="submit"
                    disabled={verifying || preparingImage || !analysisPayload}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45"
                  >
                    <Bot className={`h-4 w-4 ${verifying ? 'animate-pulse' : ''}`} aria-hidden="true" />
                    <span>
                      {verifying
                        ? isEn
                          ? 'Checking registration...'
                          : isEs
                            ? 'Comprobando registro...'
                            : 'Controllo iscrizione...'
                        : isEn
                          ? 'Submit Registration'
                          : isEs
                            ? 'Enviar Confirmación'
                            : 'Invia Conferma Iscrizione'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Latest Registration Check Result */}
            {record && (
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  record.status === 'rejected'
                    ? 'bg-[#EF4444]/8 border-[#EF4444]/30'
                    : 'bg-[#F59E0B]/8 border-[#F59E0B]/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {record.status === 'rejected' ? (
                      <>
                        <XCircle className="h-4 w-4 text-[#FF8AA3]" aria-hidden="true" />
                        <span className="text-[#FF8AA3]">
                          {isEn
                            ? 'Registration Not Recognized — Try a Clear Screenshot'
                            : isEs
                              ? 'Registro No Reconocido — Sube una Captura Clara'
                              : 'Iscrizione Non Riconosciuta — Riprova con uno Screenshot Nitido'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 text-[#FCD34D]" aria-hidden="true" />
                        <span className="text-[#FCD34D]">
                          {isEn
                            ? 'Registered in Priority Queue — Bot Temporarily Locked'
                            : isEs
                              ? 'En Lista Prioritaria — Bot Bloqueado Temporalmente'
                              : 'Iscrizione in Lista Prioritaria — Bot Momentaneamente Bloccato'}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[#A3B4CD]">
                    {isEn ? 'AI Confidence' : isEs ? 'Confianza Bot' : 'Confidenza Bot'}: {record.botConfidencePct}%
                  </span>
                </div>

                <p className="text-xs text-[#E5E7EB] leading-relaxed">
                  {record.botSummary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between">
                    <span className="text-[#A3B4CD]">
                      {isEn ? 'PU Prime Broker' : isEs ? 'Bróker PU Prime' : 'Broker PU Prime'}
                    </span>
                    <span
                      className={
                        record.botChecks.brokerDetected
                          ? 'text-[#57EDC4] font-semibold'
                          : 'text-[#FF8AA3] font-semibold'
                      }
                    >
                      {record.botChecks.brokerDetected
                        ? isEn ? 'Detected' : isEs ? 'Detectado' : 'Rilevato'
                        : isEn ? 'Not found' : isEs ? 'No encontrado' : 'Non trovato'}
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#0E1728] border border-white/[0.06] px-3 py-2 flex items-center justify-between">
                    <span className="text-[#A3B4CD]">
                      {isEn ? 'Registration / Account' : isEs ? 'Registro / Cuenta' : 'Iscrizione / Conto'}
                    </span>
                    <span
                      className={
                        record.botChecks.accountOpened
                          ? 'text-[#57EDC4] font-semibold'
                          : 'text-[#FF8AA3] font-semibold'
                      }
                    >
                      {record.botChecks.accountOpened
                        ? isEn ? 'Confirmed' : isEs ? 'Confirmado' : 'Confermata'
                        : isEn ? 'Pending review' : isEs ? 'Por verificar' : 'Da verificare'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
