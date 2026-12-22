import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  Cpu,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  getTranslations,
  tExperience,
  tMarket,
} from '../i18n/translations';
import type {
  AppLanguage,
  AssetClass,
  ExperienceLevel,
  UserProfileData,
} from '../types/trading';
import { compressAvatarFile } from '../utils/avatarImage';
import {
  buildUserReferralCode,
  getCapturedReferralCode,
  getOrCreateGuestReferralCode,
} from '../utils/referral';
import { TraderAvatar } from './TraderAvatar';
import { ReferralInviteCard } from './ReferralInviteCard';
import { BotAffiliateAccessCard } from './BotAffiliateAccessCard';

interface AccountSectionProps {
  authReady: boolean;
  authUser: User | null;
  profile: UserProfileData | null;
  authBusy: boolean;
  authError: string;
  strategiesCount: number;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (input: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    preferredMarket: AssetClass;
    acceptedEducationalTerms: boolean;
    photoUrl?: string;
    bio?: string;
  }) => Promise<void>;
  lang: AppLanguage;
  isOwner?: boolean;
  isDelegatedViewer?: boolean;
  onOpenBotPanel?: () => void;
  onOpenOwnerPanel?: () => void;
  onOpenOwnerUsers?: () => void;
  onOpenPremium?: () => void;
  onPartnerClick?: (partnerName: string) => void;
}

const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  'Principiante',
  'Intermedio',
  'Avanzato',
];

const MARKETS: AssetClass[] = [
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

export const AccountSection: React.FC<AccountSectionProps> = ({
  authReady,
  authUser,
  profile,
  authBusy,
  authError,
  strategiesCount,
  onGoogleSignIn,
  onSignOut,
  onSaveProfile,
  lang,
  isOwner = false,
  isDelegatedViewer = false,
  onOpenBotPanel,
  onOpenOwnerPanel,
  onOpenOwnerUsers,
  onOpenPremium,
  onPartnerClick,
}) => {
  const t = getTranslations(lang);
  const [displayName, setDisplayName] = useState(
    profile?.displayName ?? authUser?.displayName ?? ''
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel ?? 'Principiante'
  );
  const [preferredMarket, setPreferredMarket] = useState<AssetClass>(
    profile?.preferredMarket ?? 'Metalli'
  );
  const [termsAccepted, setTermsAccepted] = useState<boolean>(
    profile?.acceptedEducationalTerms ?? false
  );
  const [photoUrl, setPhotoUrl] = useState<string>(profile?.photoUrl ?? '');
  const [bio, setBio] = useState<string>(profile?.bio ?? '');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName ?? authUser?.displayName ?? '');
    if (profile) {
      setExperienceLevel(profile.experienceLevel);
      setPreferredMarket(profile.preferredMarket);
      setTermsAccepted(profile.acceptedEducationalTerms);
      setPhotoUrl(profile.photoUrl ?? '');
      setBio(profile.bio ?? '');
    }
  }, [profile, authUser?.displayName]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Errore elaborazione foto profilo.'
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = displayName.trim();
    if (clean.length < 2 || clean.length > 60) {
      setFormError(t.account.errNameLength);
      return;
    }
    if (!termsAccepted) {
      setFormError(t.account.errTermsRequired);
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: clean,
        experienceLevel,
        preferredMarket,
        acceptedEducationalTerms: true,
        photoUrl,
        bio: bio.trim().slice(0, 220),
      });
      setSavedNotice(
        profile ? t.account.updatedToast : t.account.completedToast
      );
      setTimeout(() => setSavedNotice(''), 3500);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? t.account.errSaveGeneric
          : t.account.errSaveUnexpected
      );
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return (
      <section className="max-w-2xl mx-auto rounded-xl obsidian-panel p-6">
        <p className="text-sm text-[#A3B4CD]">{t.account.checking}</p>
      </section>
    );
  }

  if (!authUser) {
    const regCopy =
      lang === 'en'
        ? {
            kicker: 'FREE WORKSPACE · 10-SECOND SETUP',
            cardTitle: 'Sign in with Google',
            cardSub: 'Instant access to your personal cloud desk — zero passwords to remember.',
            trust1: '100% free · No credit card required',
            trust2: 'Educational & demo workspace · No profit claims',
            trust3: 'Sync across mobile and desktop automatically',
            benefit4: 'Save multi-account P&L calendar, drawdown rules, and weekly reviews in the cloud.',
          }
        : lang === 'es'
          ? {
              kicker: 'WORKSPACE GRATUITO · ACCESO EN 10 SEGUNDOS',
              cardTitle: 'Acceso rápido con Google',
              cardSub: 'Entra al instante en tu espacio personal en la nube sin contraseñas.',
              trust1: '100% gratis · Sin tarjeta requerida',
              trust2: 'Entorno educativo y demo · Sin promesas de ganancia',
              trust3: 'Sincronización automática en móvil y escritorio',
              benefit4: 'Guarda cuentas demo/live, calendario P&L y reglas de drawdown en la nube.',
            }
          : {
              kicker: 'ACCOUNT GRATUITO · ATTIVAZIONE IN 10 SECONDI',
              cardTitle: 'Accedi o Registrati con Google',
              cardSub: 'Un solo clic per attivare il tuo workspace cloud personale — nessuna password da ricordare.',
              trust1: '100% gratuito · Nessuna carta richiesta',
              trust2: 'Ambiente educativo e demo · Nessuna promessa di guadagno',
              trust3: 'Sincronizzato automaticamente su smartphone e desktop',
              benefit4: 'Salva conti Demo/Live, calendario P&L mensile, checklist e strategie nel cloud.',
            };

    return (
      <section
        aria-label={t.account.guestAria}
        className="max-w-4xl mx-auto space-y-6"
      >
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B0D14] via-[#080E1B] to-[#060B15] border border-white/[0.09] p-5 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#59F6DB]/55 to-transparent"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
            {/* Heading & Subtitle */}
            <div className="min-w-0 lg:col-span-7 space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
                {regCopy.kicker}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#F1F6FF] tracking-tight leading-tight [text-wrap:balance]">
                {t.account.guestTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#B0B5C0] leading-relaxed">
                {t.account.guestSubtitle}
              </p>
            </div>

            {/* Right on Desktop / Immediately Above the Fold on Mobile: Focused 1-Click Sign-In Card */}
            <div className="min-w-0 lg:col-span-5 lg:row-span-2 lg:col-start-8 lg:row-start-1 rounded-xl bg-[#080E1B] border border-[#59F6DB]/30 p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#59F6DB]/15 border border-[#59F6DB]/35 text-[#59F6DB]">
                    <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-white">
                    {regCopy.cardTitle}
                  </h3>
                </div>
                <p className="text-xs text-[#A3B4CD] leading-relaxed">
                  {regCopy.cardSub}
                </p>
              </div>

              <div className="space-y-3">
                {authError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-3.5 py-2.5 text-xs text-[#FF8AA3]"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void onGoogleSignIn()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl gold-metallic-btn text-sm font-semibold inline-flex items-center justify-center gap-2.5 disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {authBusy ? t.account.connectingGoogle : t.account.googleBtn}
                  </span>
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-1.5 text-[11px] text-[#A3B4CD]">
                <div>· {regCopy.trust1}</div>
                <div>· {regCopy.trust2}</div>
                <div>· {regCopy.trust3}</div>
              </div>
            </div>

            {/* Benefits Checklist (Below heading on desktop, below CTA on mobile) */}
            <ul className="min-w-0 lg:col-span-7 space-y-3 text-xs sm:text-sm text-[#D4D7DE] pt-1">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Zero paid courses: Academy (10 modules), Risk Calculator & Demo Journal are 100% free.'
                    : lang === 'es'
                      ? 'Cero cursos de pago: Academy (10 módulos), Calculadora y Diario Demo son 100% gratis.'
                      : 'Non paghi mai per studiare: Academy (10 moduli), Calcolatore Rischio e Diario Demo sono 100% gratuiti.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Step-by-step guided roadmap right after registration so you always know what to study next.'
                    : lang === 'es'
                      ? 'Ruta guiada paso a paso tras registrarte para saber siempre qué estudiar y practicar.'
                      : 'Percorso guidato passo passo subito dopo la registrazione per sapere sempre cosa studiare e simulare.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#59F6DB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Personal Referral link & Crown Credits: invite friends to unlock advanced reports and ranks for free.'
                    : lang === 'es'
                      ? 'Enlace Referral y Crown Credits: invita amigos para desbloquear reportes y niveles gratis.'
                      : 'Link Referral personale e Crown Credits: invita amici per sbloccare report e livelli Silver/Gold/King gratis.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#57EDC4] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'Optional next step when ready: explore partner broker & MIDAS MARKET only after demo practice.'
                    : lang === 'es'
                      ? 'Paso opcional más adelante: accede al broker partner y MIDAS MARKET solo cuando estés listo.'
                      : 'Possibilità di operare più avanti: scopri broker partner e sala MIDAS MARKET solo quando ti senti pronto.'}
                </span>
              </li>
            </ul>
          </div>

          {/* 4-Step Post-Signup Path Preview Strip */}
          <div className="mt-6 pt-5 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
            {(lang === 'en'
              ? [
                  { n: '01', t: 'Free Account', d: '1-click Google setup' },
                  { n: '02', t: 'Study at 0 €', d: 'Academy & Risk Demo' },
                  { n: '03', t: 'Invite Friends', d: 'Earn Crown Credits' },
                  { n: '04', t: 'Trade When Ready', d: 'Broker & MIDAS Room' },
                ]
              : lang === 'es'
                ? [
                    { n: '01', t: 'Cuenta Gratis', d: 'Registro Google en 10s' },
                    { n: '02', t: 'Estudia a 0 €', d: 'Academy y Diario Demo' },
                    { n: '03', t: 'Invita Amigos', d: 'Gana Crown Credits' },
                    { n: '04', t: 'Opera Más Adelante', d: 'Broker y MIDAS MARKET' },
                  ]
                : [
                    { n: '01', t: 'Account Gratis', d: 'Accesso Google in 10s' },
                    { n: '02', t: 'Studia a 0 €', d: 'Academy & Calcolatore' },
                    { n: '03', t: 'Invita Amici', d: 'Referral & Crown Credits' },
                    { n: '04', t: 'Opera Più Avanti', d: 'Broker & MIDAS MARKET' },
                  ]
            ).map((item) => (
              <div key={item.n} className="min-w-0">
                <div className="text-[11px] font-mono font-bold text-[#59F6DB] tabular-nums">
                  {item.n} · {item.t}
                </div>
                <div className="text-[11px] text-[#A3B4CD] mt-0.5">{item.d}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl obsidian-panel p-5 border border-white/[0.08]">
          <ReferralInviteCard
            referralCode={getOrCreateGuestReferralCode()}
            userUid={null}
            referredByCode={getCapturedReferralCode()}
            lang={lang}
            compact
            onOpenPremium={onOpenPremium}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t.account.profileAria}
      className="max-w-2xl mx-auto rounded-xl obsidian-panel p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3">
          {photoUrl || profile?.displayName ? (
            <TraderAvatar
              name={displayName || profile?.displayName || authUser.displayName || 'Trader'}
              photoUrl={photoUrl}
              size="md"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#59F6DB]/15 border border-white/[0.12] text-[#59F6DB] shrink-0">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div>
            <h2 className="text-lg font-semibold text-[#F1F6FF]">
              {profile
                ? `${t.account.accountPrefix}${profile.displayName}`
                : t.account.completeTitle}
            </h2>
            <p className="text-xs text-[#A3B4CD]">
              {authUser.email ?? t.account.verifiedFallback}
              {profile && (
                <>
                  {' '}
                  ·{' '}
                  <span className="text-[#59F6DB]">
                    {t.account.registeredBadge}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#A3B4CD] hover:text-[#F1F6FF] hover:border-[#59F6DB]/45 transition-colors inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.account.signOutBtn}</span>
        </button>
      </div>

      {(isOwner || isDelegatedViewer) && (onOpenBotPanel || onOpenOwnerPanel || onOpenOwnerUsers) && (
        <div className="rounded-xl bg-[#080E1B] border border-[#59F6DB]/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <BarChart3
              className="h-4 w-4 text-[#59F6DB] shrink-0"
              aria-hidden="true"
            />
            <span className="font-semibold text-[#59F6DB]">
              {isOwner
                ? t.account.ownerBadge
                : lang === 'en'
                  ? 'Full Access (Read-Only + Personal Bot)'
                  : 'Accesso Completo (Solo Lettura + Bot Personale)'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenBotPanel && (
              <button
                type="button"
                onClick={onOpenBotPanel}
                className="min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isOwner
                    ? (lang === 'en' ? 'Open AI Trading Bots' : 'Apri Trading Bot AI')
                    : (lang === 'en' ? 'Open My Personal Bot' : 'Apri il Mio Bot')}
                </span>
              </button>
            )}
            {onOpenOwnerUsers && (
              <button
                type="button"
                onClick={onOpenOwnerUsers}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0C0D14] border border-white/[0.12] hover:border-[#59F6DB]/60 text-[#59F6DB] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                {t.account.openUsersListBtn}
              </button>
            )}
            {onOpenOwnerPanel && (
              <button
                type="button"
                onClick={onOpenOwnerPanel}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0C0D14] border border-white/[0.12] hover:border-[#59F6DB]/60 text-[#59F6DB] text-xs font-semibold whitespace-nowrap transition-colors"
              >
                {isOwner
                  ? t.account.openOwnerPanelBtn
                  : (lang === 'en' ? 'Overview (Read-Only)' : 'Pannello (Solo Lettura)')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Personal Referral Invite Card (available to every signed-in user, owner, and delegated friend) */}
      <ReferralInviteCard
        referralCode={buildUserReferralCode(authUser.uid)}
        userUid={authUser.uid}
        userDisplayName={profile?.displayName ?? authUser.displayName ?? null}
        userEmail={authUser.email ?? null}
        referredByCode={getCapturedReferralCode()}
        lang={lang}
        onOpenPremium={onOpenPremium}
      />

      {profile && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3 border-b border-white/[0.08] text-xs">
          <div>
            <div className="text-[#A3B4CD]">{t.account.studyLevel}</div>
            <div className="text-sm font-semibold text-[#F1F6FF] mt-0.5">
              {tExperience(profile.experienceLevel, lang)}
            </div>
          </div>
          <div>
            <div className="text-[#A3B4CD]">{t.account.preferredMarket}</div>
            <div className="text-sm font-semibold text-[#59F6DB] mt-0.5">
              {tMarket(profile.preferredMarket, lang)}
            </div>
          </div>
          <div>
            <div className="text-[#A3B4CD]">{t.account.syncedStrategies}</div>
            <div className="text-sm font-mono font-semibold text-[#59F6DB] tabular-nums mt-0.5">
              {strategiesCount}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Photo Avatar Uploader */}
        <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <TraderAvatar
            name={displayName || authUser.displayName || 'Trader'}
            photoUrl={photoUrl}
            size="xl"
          />
          <div className="flex-1 space-y-2">
            <div>
              <div className="text-xs font-semibold text-[#F1F6FF]">
                {lang === 'en' ? 'Profile Photo (Public on Social Demo)' : 'Foto Profilo (Visibile in Social & Chat)'}
              </div>
              <p className="text-[11px] text-[#A3B4CD] mt-0.5">
                {lang === 'en'
                  ? 'Upload JPG, PNG or WebP — automatically cropped and optimized.'
                  : 'Carica un’immagine JPG, PNG o WebP: viene ritagliata e compressa automaticamente.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/40 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 cursor-pointer">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {photoBusy
                    ? lang === 'en'
                      ? 'Processing...'
                      : lang === 'es'
                        ? 'Procesando...'
                        : 'Elaborazione...'
                    : photoUrl
                      ? lang === 'en'
                        ? 'Change Photo'
                        : lang === 'es'
                          ? 'Cambiar Foto'
                          : 'Cambia Foto'
                      : lang === 'en'
                        ? 'Upload Photo'
                        : lang === 'es'
                          ? 'Subir Foto'
                          : 'Carica Foto'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={(e) => void handlePhotoChange(e)}
                  className="sr-only"
                />
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/15 hover:border-[#EF4444]/40 text-xs text-[#A3B4CD] hover:text-[#FF8AA3] inline-flex items-center gap-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Remove' : lang === 'es' ? 'Quitar' : 'Rimuovi'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-display-name"
            className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
          >
            {t.account.nameLabel}
          </label>
          <input
            id="reg-display-name"
            type="text"
            minLength={2}
            maxLength={60}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t.account.namePlaceholder}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
          />
        </div>

        <div>
          <label
            htmlFor="reg-bio"
            className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
          >
            {lang === 'en'
              ? 'Bio / Trading Style (Optional, max 220 chars)'
              : 'Bio / Approccio di Studio (Opzionale, max 220 caratteri)'}
          </label>
          <textarea
            id="reg-bio"
            rows={2}
            maxLength={220}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'E.g. Intraday Gold & EURUSD scalping, strict 1% demo risk.'
                : 'Es. Studio price action su Oro e Forex, rischio massimo 1% per setup demo.'
            }
            className="w-full px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB] resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="reg-experience"
              className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
            >
              {t.account.expLabel}
            </label>
            <select
              id="reg-experience"
              value={experienceLevel}
              onChange={(e) =>
                setExperienceLevel(e.target.value as ExperienceLevel)
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {tExperience(lvl, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="reg-market"
              className="block text-xs font-medium text-[#A3B4CD] mb-1.5"
            >
              {t.account.marketLabel}
            </label>
            <select
              id="reg-market"
              value={preferredMarket}
              onChange={(e) =>
                setPreferredMarket(e.target.value as AssetClass)
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-sm text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
            >
              {MARKETS.map((m) => (
                <option key={m} value={m}>
                  {tMarket(m, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-start gap-3 cursor-pointer select-none min-h-[44px] pt-1">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-white/[0.12] bg-[#080E1B] accent-[#59F6DB] shrink-0"
          />
          <span className="text-xs text-[#A3B4CD] leading-relaxed">
            {t.account.termsConfirm}
          </span>
        </label>

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#FF8AA3]"
          >
            {formError}
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="rounded-xl bg-[#59F6DB]/12 border border-[#59F6DB]/40 px-3 py-2 text-xs text-[#59F6DB] flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-sm font-semibold disabled:opacity-50"
        >
          {saving
            ? t.account.savingBtn
            : profile
              ? t.account.updateBtn
              : t.account.completeBtn}
        </button>
      </form>

      {/* Bot Download Unlock via FP Trading Affiliate & AI Screenshot Verification */}
      <BotAffiliateAccessCard
        authUser={authUser}
        userDisplayName={profile?.displayName ?? authUser.displayName ?? undefined}
        lang={lang}
        isOwner={isOwner}
        isDelegatedViewer={isDelegatedViewer}
        onPartnerClick={onPartnerClick}
      />
    </section>
  );
};
