import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Lock,
  Printer,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import type { AcademyProgress } from '../utils/storage';
import {
  buildCertificateCode,
  exportCertificateToPng,
  formatCertificateDate,
  FOUNDER_FULL_NAME,
  FOUNDER_TITLE_EN,
  FOUNDER_TITLE_ES,
  FOUNDER_TITLE_IT,
  OFFICIAL_SITE_DISPLAY,
} from '../utils/certificate';

interface AcademyDiplomaCertificateProps {
  progress: AcademyProgress;
  studentName?: string;
  userUid?: string | null;
  lang: AppLanguage;
  isOwner?: boolean;
  onNavigateToSection?: (section: AppSection) => void;
}

const FounderSignatureSvg: React.FC = () => (
  <svg
    viewBox="0 0 380 88"
    className="w-56 sm:w-64 h-auto mx-auto select-none"
    role="img"
    aria-label={`Firma autografa di ${FOUNDER_FULL_NAME}`}
  >
    <defs>
      <linearGradient id="apm-founder-sig-gold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#C8A22B" />
        <stop offset="38%" stopColor="#F8E49B" />
        <stop offset="68%" stopColor="#E6C35A" />
        <stop offset="100%" stopColor="#BD9420" />
      </linearGradient>
      <linearGradient id="apm-founder-flourish" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#59F6DB" stopOpacity="0" />
        <stop offset="22%" stopColor="#59F6DB" stopOpacity="0.85" />
        <stop offset="78%" stopColor="#59F6DB" stopOpacity="0.7" />
        <stop offset="100%" stopColor="#59F6DB" stopOpacity="0" />
      </linearGradient>
    </defs>
    <g transform="rotate(-2.4 190 46)">
      <text
        x="190"
        y="55"
        textAnchor="middle"
        fill="url(#apm-founder-sig-gold)"
        fontFamily="'Great Vibes', 'Brush Script MT', Georgia, serif"
        fontSize="44"
        fontWeight="400"
        letterSpacing="0.4"
      >
        {FOUNDER_FULL_NAME}
      </text>
      {/* Tapered executive fountain-pen underline flourish */}
      <path
        d="M 46 69 Q 190 58 336 67 Q 192 61.5 46 69 Z"
        fill="url(#apm-founder-flourish)"
      />
    </g>
  </svg>
);

const GoldAcademySealSvg: React.FC = () => (
  <svg
    viewBox="0 0 140 140"
    className="w-24 h-24 sm:w-28 sm:h-28 mx-auto"
    role="img"
    aria-label="Sigillo ufficiale APM Trading Lab Academy"
  >
    <defs>
      <radialGradient id="apm-seal-fill" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgba(212,175,55,0.22)" />
        <stop offset="70%" stopColor="rgba(212,175,55,0.08)" />
        <stop offset="100%" stopColor="rgba(212,175,55,0.02)" />
      </radialGradient>
    </defs>
    <circle cx="70" cy="70" r="64" fill="url(#apm-seal-fill)" />
    <circle
      cx="70"
      cy="70"
      r="62"
      fill="none"
      stroke="#59F6DB"
      strokeWidth="1.5"
      strokeDasharray="3.5 3.5"
    />
    <circle
      cx="70"
      cy="70"
      r="53"
      fill="none"
      stroke="rgba(245,215,127,0.85)"
      strokeWidth="1.2"
    />
    <circle
      cx="70"
      cy="70"
      r="43"
      fill="none"
      stroke="rgba(212,175,55,0.4)"
      strokeWidth="0.9"
    />
    <text
      x="70"
      y="64"
      textAnchor="middle"
      fill="#59F6DB"
      fontSize="22"
      fontWeight="700"
      fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
      letterSpacing="2"
    >
      APM
    </text>
    <text
      x="70"
      y="83"
      textAnchor="middle"
      fill="#59F6DB"
      fontSize="9"
      fontWeight="600"
      fontFamily="JetBrains Mono, monospace"
      letterSpacing="1.5"
    >
      ACADEMY
    </text>
    <text
      x="70"
      y="97"
      textAnchor="middle"
      fill="#A3B4CD"
      fontSize="7.5"
      fontFamily="JetBrains Mono, monospace"
      letterSpacing="1"
    >
      VERIFICATO
    </text>
  </svg>
);

export const AcademyDiplomaCertificate: React.FC<AcademyDiplomaCertificateProps> = ({
  progress,
  studentName,
  userUid = null,
  lang,
  isOwner = false,
  onNavigateToSection,
}) => {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const t = (it: string, en: string, es: string) => (isEn ? en : isEs ? es : it);

  const totalLessons = ACADEMY_CURRICULUM.reduce((a, m) => a + m.lessons.length, 0);
  const doneLessons = progress.completedLessonIds.length;
  const totalQuizzes = ACADEMY_CURRICULUM.length;
  const passedQuizzes = ACADEMY_CURRICULUM.filter(
    (m) => progress.quizScores[m.id]?.passed
  ).length;

  const isGraduated = doneLessons >= totalLessons && passedQuizzes >= totalQuizzes;
  const completionPct = Math.round(
    ((doneLessons + passedQuizzes) / Math.max(1, totalLessons + totalQuizzes)) * 100
  );

  const [recipientName, setRecipientName] = useState(studentName?.trim() || '');
  const [ownerPreviewMode, setOwnerPreviewMode] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (studentName && studentName.trim() && !recipientName) {
      setRecipientName(studentName.trim());
    }
  }, [studentName]);

  const unlockedForExport = isGraduated || (isOwner && ownerPreviewMode);
  const displayRecipientName =
    recipientName.trim() ||
    studentName?.trim() ||
    t('Nome e Cognome Studente', 'Student Full Name', 'Nombre y Apellido del Estudiante');

  const issuedDateIso = useMemo(() => {
    const quizDates = Object.values(progress.quizScores)
      .filter((q) => q.passed && q.dateIso)
      .map((q) => q.dateIso)
      .sort();
    return quizDates[quizDates.length - 1] ?? new Date().toISOString().slice(0, 10);
  }, [progress.quizScores]);

  const certificateCode = useMemo(
    () => buildCertificateCode(displayRecipientName, userUid, issuedDateIso),
    [displayRecipientName, userUid, issuedDateIso]
  );

  const handleDownloadPng = async () => {
    if (!unlockedForExport) return;
    setExportingPng(true);
    try {
      await exportCertificateToPng({
        studentName: displayRecipientName,
        certificateCode,
        issuedDateIso,
        completedLessons: isOwner && ownerPreviewMode ? totalLessons : doneLessons,
        totalLessons,
        passedQuizzes: isOwner && ownerPreviewMode ? totalQuizzes : passedQuizzes,
        totalQuizzes,
        visualQuizBestPct: progress.visualQuizBestPct,
        lang,
      });
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(certificateCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = certificateCode;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Control & Customization Bar (hidden when printing) */}
      <div className="desk-surface p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
              <span className="text-[#59F6DB] inline-flex items-center gap-1.5">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t(
                    'Certificato Ufficiale Accademia',
                    'Official Academy Certificate',
                    'Certificado Oficial de Academia'
                  )}
                </span>
              </span>
              <span className="text-[#4B505A]" aria-hidden="true">·</span>
              {isGraduated ? (
                <span className="text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('Sbloccato · Accademia Superata', 'Unlocked · Academy Passed', 'Desbloqueado · Academia Aprobada')}</span>
                </span>
              ) : (
                <span className="text-[#A3B4CD] inline-flex items-center gap-1 font-mono tabular-nums">
                  <Lock className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span>
                    {doneLessons}/{totalLessons} {t('lezioni', 'lessons', 'lecciones')} · {passedQuizzes}/{totalQuizzes} quiz ({completionPct}%)
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#A3B4CD] leading-relaxed">
              {isGraduated
                ? t(
                    'Complimenti! Hai superato tutta l’Accademia. Controlla il tuo nome e scarica il certificato ufficiale firmato da Alexandru P. Minea.',
                    'Congratulations! You passed the entire Academy. Verify your name and download your official signed certificate.',
                    '¡Felicidades! Superaste toda la Academia. Verifica tu nombre y descarga tu certificado oficial firmado.'
                  )
                : t(
                    'Al completamento di tutte le 30 lezioni e dei 10 quiz di verifica, questo attestato firmato da Alexandru P. Minea si sblocca automaticamente per il download in PNG HD e stampa PDF.',
                    'Upon completing all 30 lessons and passing all 10 quizzes, this official signed diploma unlocks automatically for HD PNG download and PDF printing.',
                    'Al completar las 30 lecciones y aprobar los 10 cuestionarios, este diploma firmado se desbloquea automáticamente para descarga PNG HD e impresión PDF.'
                  )}
            </p>
          </div>

          {isOwner && !isGraduated && (
            <button
              type="button"
              onClick={() => setOwnerPreviewMode((v) => !v)}
              className={`min-h-[38px] px-3.5 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                ownerPreviewMode
                  ? 'bg-[#59F6DB]/15 border-[#59F6DB] text-[#59F6DB]'
                  : 'bg-[#080E1B] border-white/[0.12] text-[#D4D7DE] hover:border-[#59F6DB]/60'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>
                {ownerPreviewMode
                  ? 'Anteprima Owner Attiva'
                  : 'Testa Diploma Completo (Owner)'}
              </span>
            </button>
          )}
        </div>

        {/* Progress Bar when still studying */}
        {!isGraduated && (
          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#59F6DB] transition-all duration-300"
                style={{ width: `${Math.max(2, completionPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* Recipient Name + Export Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/[0.06] items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <label
              htmlFor="certificate-recipient-name"
              className="block text-xs font-medium text-[#D4D7DE]"
            >
              {t(
                'Nome e Cognome stampato sul Certificato',
                'Full Name Printed on Certificate',
                'Nombre Completo Impreso en el Certificado'
              )}
            </label>
            <input
              id="certificate-recipient-name"
              type="text"
              maxLength={60}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder={t('Es. Marco Rossi', 'e.g. Marco Rossi', 'Ej. Marco Rossi')}
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#080E1B] border border-white/[0.1] text-sm text-white placeholder:text-[#636872] focus:outline-none focus:border-[#59F6DB]"
            />
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center lg:justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="desk-btn-ghost min-h-[40px] px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedId ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{t('ID Copiato', 'ID Copied', 'ID Copiado')}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span className="font-mono">{certificateCode}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!unlockedForExport}
              onClick={() => window.print()}
              className="desk-btn-ghost min-h-[40px] px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{t('Stampa / Salva PDF', 'Print / Save PDF', 'Imprimir / Guardar PDF')}</span>
            </button>

            <button
              type="button"
              disabled={!unlockedForExport || exportingPng}
              onClick={() => void handleDownloadPng()}
              className="desk-btn-gold min-h-[40px] px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {exportingPng
                  ? t('Generazione PNG...', 'Generating PNG...', 'Generando PNG...')
                  : t('Scarica Certificato PNG', 'Download PNG Certificate', 'Descargar Certificado PNG')}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* OFFICIAL FRAMED DIPLOMA PREVIEW & PRINT SURFACE */}
      <article
        id="apm-official-certificate"
        aria-label={t('Certificato Ufficiale APM Trading Lab', 'Official APM Trading Lab Certificate', 'Certificado Oficial APM Trading Lab')}
        className="relative overflow-hidden rounded-xl bg-[#06070A] border border-[#59F6DB]/50 p-4 sm:p-6"
      >
        {/* Subtle top radial gold sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.12),transparent_70%)]"
        />

        {/* Inner Architectural Hairline Frame */}
        <div className="relative rounded-lg border border-white/[0.1] px-5 py-8 sm:px-10 sm:py-12 space-y-8">
          {/* Corner Gold Architectural Ticks */}
          <span aria-hidden="true" className="absolute top-0 left-0 h-6 w-6 border-t-2 border-l-2 border-[#59F6DB]" />
          <span aria-hidden="true" className="absolute top-0 right-0 h-6 w-6 border-t-2 border-r-2 border-[#59F6DB]" />
          <span aria-hidden="true" className="absolute bottom-0 left-0 h-6 w-6 border-b-2 border-l-2 border-[#59F6DB]" />
          <span aria-hidden="true" className="absolute bottom-0 right-0 h-6 w-6 border-b-2 border-r-2 border-[#59F6DB]" />

          {/* Status Strip for Locked Preview (non-intrusive, clean metadata) */}
          {!unlockedForExport && (
            <div className="flex items-center justify-center gap-2 text-[11px] font-mono text-[#59F6DB] print:hidden">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  `Anteprima · Completa ${totalLessons - doneLessons} lezioni e ${totalQuizzes - passedQuizzes} quiz per sbloccare il rilascio`,
                  `Preview · Complete ${totalLessons - doneLessons} lessons and ${totalQuizzes - passedQuizzes} quizzes to unlock release`,
                  `Vista previa · Completa ${totalLessons - doneLessons} lecciones y ${totalQuizzes - passedQuizzes} cuestionarios para desbloquear`
                )}
              </span>
            </div>
          )}

          {/* 1. Brand Logo + Official Site */}
          <div className="text-center space-y-3">
            <div className="inline-flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-[#0E1728] border border-[#59F6DB]/40 p-1.5 mx-auto">
              <img
                src="/assets/aistudio/apm-icon-crown.webp"
                alt="Logo APM Trading Lab"
                width={72}
                height={72}
                className="h-full w-full object-contain rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <p className="font-display font-bold tracking-[0.16em] text-base sm:text-lg text-[#F1F6FF]">
                APM TRADING LAB
              </p>
              <p className="font-mono text-xs tracking-[0.18em] text-[#59F6DB]">
                {OFFICIAL_SITE_DISPLAY}
              </p>
            </div>

            <div className="w-40 h-px mx-auto bg-gradient-to-r from-transparent via-[#59F6DB]/60 to-transparent" />
          </div>

          {/* 2. Title & Recipient Name */}
          <div className="text-center space-y-4 max-w-2xl mx-auto">
            <p className="text-xs sm:text-sm font-medium tracking-[0.18em] text-[#59F6DB]">
              {t(
                'CERTIFICATO DI COMPLETAMENTO ACCADEMIA',
                'ACADEMY COMPLETION CERTIFICATE',
                'CERTIFICADO DE FINALIZACIÓN DE ACADEMIA'
              )}
            </p>

            <p className="text-xs sm:text-sm text-[#A3B4CD]">
              {t('Si attesta che', 'This is to certify that', 'Se certifica que')}
            </p>

            <div className="space-y-3">
              <h2 className="text-3xl sm:text-5xl font-display font-bold text-white tracking-tight text-balance">
                {displayRecipientName}
              </h2>
              <div className="w-64 sm:w-80 h-px mx-auto bg-gradient-to-r from-transparent via-[#59F6DB]/70 to-transparent" />
            </div>

            <p className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed">
              {t(
                'ha completato e superato con successo il percorso formativo completo Da Principiante a Esperto su APM Trading Lab, acquisendo le basi strutturali di lettura del grafico, price action, gestione del rischio, piano operativo e disciplina sui mercati finanziari.',
                'has successfully completed and passed the full Beginner-to-Expert Trading Academy on APM Trading Lab, covering chart reading, price action, risk management, trading plans, and execution discipline.',
                'ha completado y superado con éxito el programa formativo completo De Principiante a Experto en APM Trading Lab, abarcando lectura de gráficos, acción del precio, gestión del riesgo y disciplina operativa.'
              )}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#59F6DB] pt-1">
              <span>
                {isOwner && ownerPreviewMode ? totalLessons : doneLessons}/{totalLessons}{' '}
                {t('Lezioni', 'Lessons', 'Lecciones')}
              </span>
              <span className="text-[#4B505A]" aria-hidden="true">·</span>
              <span>
                {isOwner && ownerPreviewMode ? totalQuizzes : passedQuizzes}/{totalQuizzes}{' '}
                {t('Quiz Superati', 'Quizzes Passed', 'Cuestionarios')}
              </span>
              {progress.visualQuizBestPct !== undefined && (
                <>
                  <span className="text-[#4B505A]" aria-hidden="true">·</span>
                  <span>
                    {t('Quiz Visivo', 'Visual Quiz', 'Quiz Visual')}: {progress.visualQuizBestPct}%
                  </span>
                </>
              )}
            </div>
          </div>

          {/* 3. Signature, Official Gold Seal & Verification Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center pt-6 border-t border-white/[0.08]">
            {/* Left: Issue Date, Code, Site */}
            <div className="space-y-2.5 text-center md:text-left">
              <div>
                <p className="text-[11px] font-mono text-[#A3B4CD]">
                  {t('Data di rilascio', 'Issue date', 'Fecha de emisión')}
                </p>
                <p className="text-sm font-semibold text-[#F1F6FF] mt-0.5">
                  {formatCertificateDate(issuedDateIso, lang)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono text-[#A3B4CD]">
                  {t('ID Verifica Certificato', 'Certificate ID', 'ID Certificado')}
                </p>
                <p className="text-xs font-mono font-semibold text-[#59F6DB] mt-0.5">
                  {certificateCode}
                </p>
              </div>
              <p className="text-[11px] font-mono text-[#A3B4CD]">
                {t('Sito ufficiale', 'Official site', 'Sitio oficial')}:{' '}
                <span className="text-[#F1F6FF]">{OFFICIAL_SITE_DISPLAY}</span>
              </p>
            </div>

            {/* Center: Embossed Official Gold Seal */}
            <div className="py-1">
              <GoldAcademySealSvg />
            </div>

            {/* Right: Founder Signature (Alexandru P. Minea) */}
            <div className="text-center space-y-1.5">
              <FounderSignatureSvg />
              <div className="w-52 h-px mx-auto bg-white/[0.2]" />
              <p className="text-sm font-display font-semibold text-[#F1F6FF] pt-0.5">
                {FOUNDER_FULL_NAME}
              </p>
              <p className="text-xs text-[#59F6DB]">
                {t(FOUNDER_TITLE_IT, FOUNDER_TITLE_EN, FOUNDER_TITLE_ES)}
              </p>
            </div>
          </div>

          {/* Quiet Educational Authenticity Note */}
          <p className="text-center text-[11px] text-[#6B7280] pt-2">
            {t(
              `Attestato formativo ufficiale APM Trading Lab (${OFFICIAL_SITE_DISPLAY}) · Valore esclusivamente didattico, non costituisce abilitazione o consulenza finanziaria.`,
              `Official APM Trading Lab educational certificate (${OFFICIAL_SITE_DISPLAY}) · Educational completion record only, not financial advice.`,
              `Certificado formativo oficial APM Trading Lab (${OFFICIAL_SITE_DISPLAY}) · Valor exclusivamente educativo, sin asesoramiento financiero.`
            )}
          </p>
        </div>
      </article>

      {/* UPCOMING NEXT STEP: CHALLENGE ACCOUNT ROADMAP BRIDGE */}
      <div className="desk-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-lg bg-[#59F6DB]/12 border border-[#59F6DB]/30 flex items-center justify-center text-[#59F6DB] shrink-0">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold text-[#59F6DB]">
                {t('Prossimo Step · Conto Challenge', 'Next Step · Challenge Account', 'Próximo Paso · Cuenta Challenge')}
              </span>
              <span className="text-[#4B505A]" aria-hidden="true">·</span>
              <span className="text-[#A3B4CD]">
                {t('In arrivo per i diplomati dell’Accademia', 'Coming soon for Academy graduates', 'Próximamente para graduados de la Academia')}
              </span>
            </div>
            <p className="text-xs text-[#C5CBD6] leading-relaxed max-w-2xl">
              {t(
                'Dopo il superamento dell’Accademia introdurremo un Conto Challenge dedicato con obiettivi e regole di drawdown verificate (es. Target +8%, Drawdown Giornaliero max 4%, Drawdown Totale max 8%). Nel frattempo puoi già allenarti con gli stessi limiti nella Dashboard Conti Demo.',
                'After Academy graduation, we will introduce a dedicated Challenge Account with verified profit targets and drawdown rules. Meanwhile, you can practice with identical limits on your Demo Accounts Dashboard.',
                'Tras superar la Academia introduciremos una Cuenta Challenge con objetivos y límites de drawdown verificados. Mientras tanto puedes practicar en el Panel de Cuentas Demo.'
              )}
            </p>
          </div>
        </div>

        {onNavigateToSection && (
          <button
            type="button"
            onClick={() => onNavigateToSection('dashboard')}
            className="desk-btn-ghost min-h-[40px] px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
            <span>{t('Apri Conti Demo', 'Open Demo Accounts', 'Abrir Cuentas Demo')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
