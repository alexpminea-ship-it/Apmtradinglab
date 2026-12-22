import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  CandleBar,
  CoordinatorDecision,
  MarketAsset,
  Mt5BridgeStatus,
} from '../types/trading';
import {
  APM_FULL_SITE_FEATURES,
  buildAssetPromoContext,
  formatPromoHashtags,
  FULL_SITE_TOPIC_DEFAULT,
  generateLocalPromoDraft,
  getGoalDefaultCta,
  normalizePromoDraftDomain,
  pickNextPromoAngle,
  PROMO_ANGLE_LABELS,
  PROMO_FORMAT_DIMS,
  PROMO_PRESETS,
  PROMO_THEME_META,
  retargetReelBeatsDuration,
  type PromoDraft,
  type PromoFormat,
  type PromoGoal,
  type PromoLanguage,
  type PromoReelDuration,
  type PromoThemeId,
  type PromoTradeOutcome,
} from '../utils/promoStudioEngine';
import {
  applySingleBotOptimization,
  auditReelWithBotSquad,
  buildPlatformCopyPacks,
  ensurePlatformPacks,
  optimizeDraftWithAllBots,
  PLATFORM_LIMITS,
  type PlatformCopyPack,
  type ReelBotId,
  type SocialPlatformId,
} from '../utils/reelBotAnalyzer';
import {
  drawPromoStudioFrame,
  exportPromoCarouselAllPng,
  exportPromoCopyKitTxt,
  exportPromoPng,
  exportPromoReelVideo,
  loadApmCrownIconImage,
  loadApmLogoImage,
} from '../utils/promoCanvasRenderer';

const ContentStudio3D = React.lazy(() =>
  import('./ContentStudio3D').then((m) => ({ default: m.ContentStudio3D }))
);

interface ContentStudioPanelProps {
  authUser?: User | null;
  assets?: MarketAsset[];
  squadDecision?: CoordinatorDecision | null;
  mt5Status?: Mt5BridgeStatus | null;
}

const STORAGE_KEY = 'apm_promo_studio_drafts_v2';

const GOAL_OPTIONS: Array<{ id: PromoGoal; label: Record<PromoLanguage, string> }> = [
  {
    id: 'full_site',
    label: {
      it: 'Sito Completo (Tutti i 10 strumenti)',
      en: 'Full Site (All 10 tools)',
      es: 'Web Completa (Las 10 secciones)',
    },
  },
  { id: 'telegram', label: { it: 'Telegram Segnali', en: 'Telegram Signals', es: 'Telegram Señales' } },
  { id: 'website', label: { it: 'Sito & Strumenti', en: 'Site & Tools', es: 'Web y Herramientas' } },
  { id: 'fptrading', label: { it: 'FP Trading / Bot', en: 'FP Trading / Bot', es: 'FP Trading / Bot' } },
  { id: 'instagram', label: { it: 'Crescita IG', en: 'IG Growth', es: 'Crecimiento IG' } },
];

const FORMAT_OPTIONS: Array<{ id: PromoFormat; label: Record<PromoLanguage, string> }> = [
  { id: 'reel', label: { it: 'Reel 9:16', en: 'Reel 9:16', es: 'Reel 9:16' } },
  { id: 'carousel', label: { it: 'Carosello 4:5', en: 'Carousel 4:5', es: 'Carrusel 4:5' } },
  { id: 'post', label: { it: 'Post 4:5', en: 'Post 4:5', es: 'Post 4:5' } },
  { id: 'story', label: { it: 'Story 9:16', en: 'Story 9:16', es: 'Story 9:16' } },
];

const PLATFORM_TABS: Array<{ id: SocialPlatformId; label: string }> = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube Shorts' },
  { id: 'x', label: 'X (Twitter)' },
];

export const ContentStudioPanel: React.FC<ContentStudioPanelProps> = ({
  authUser,
  assets = [],
}) => {
  const [savedDrafts, setSavedDrafts] = useState<PromoDraft[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PromoDraft[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, 12).map(normalizePromoDraftDomain);
        }
      }
    } catch {
      // ignore storage errors
    }
    const seed = generateLocalPromoDraft({
      language: 'it',
      format: 'reel',
      promoGoal: 'telegram',
      themeId: 'market_terminal',
      durationSec: 12,
      topic: 'Sala Segnali Telegram gratuita su Oro e Forex con livelli chiari Entry, SL, TP',
      asset: assets.find((a) => a.symbol === 'XAUUSD') ?? assets[0],
      fallbackSymbol: 'XAUUSD',
    });
    seed.platformPacks = buildPlatformCopyPacks(seed, buildAssetPromoContext(assets.find((a) => a.symbol === 'XAUUSD') ?? assets[0], 'XAUUSD'));
    return [seed];
  });

  const [draft, setDraft] = useState<PromoDraft>(() => savedDrafts[0]);
  const [editorTab, setEditorTab] = useState<'bots' | 'platforms' | 'slides' | 'history'>('bots');
  const [activePlatform, setActivePlatform] = useState<SocialPlatformId>('instagram');
  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [reelSec, setReelSec] = useState<number>(0);
  const [reelPlaying, setReelPlaying] = useState<boolean>(false);
  const [showSafeGuides, setShowSafeGuides] = useState<boolean>(false);
  const [show3DRoom, setShow3DRoom] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
  const [bgImageEl, setBgImageEl] = useState<HTMLImageElement | null>(null);
  const [logoImgEl, setLogoImgEl] = useState<HTMLImageElement | null>(null);
  const [crownImgEl, setCrownImgEl] = useState<HTMLImageElement | null>(null);
  const [liveBars, setLiveBars] = useState<CandleBar[]>([]);
  const [liveFeedReady, setLiveFeedReady] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    loadApmLogoImage().then((img) => {
      if (active && img) setLogoImgEl(img);
    });
    loadApmCrownIconImage().then((img) => {
      if (active && img) setCrownImgEl(img);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedDrafts.slice(0, 12)));
    } catch {
      // ignore quota errors
    }
  }, [savedDrafts]);

  useEffect(() => {
    if (!bgImageUrl) {
      setBgImageEl(null);
      return;
    }
    const img = new Image();
    img.onload = () => setBgImageEl(img);
    img.src = bgImageUrl;
    return () => {
      img.onload = null;
    };
  }, [bgImageUrl]);

  const assetChoices = useMemo(() => (assets.length > 0 ? assets.slice(0, 16) : []), [assets]);

  const matchedAsset = useMemo(
    () => assets.find((a) => a.symbol.toUpperCase() === draft.assetSymbol.toUpperCase()),
    [assets, draft.assetSymbol]
  );

  const assetContext = useMemo(
    () => buildAssetPromoContext(matchedAsset, draft.assetSymbol || 'XAUUSD'),
    [matchedAsset, draft.assetSymbol]
  );

  // Fetch REAL TradingView Live candlesticks for the selected asset!
  useEffect(() => {
    const sym = (draft.assetSymbol || 'XAUUSD').toUpperCase();
    const controller = new AbortController();
    setLiveFeedReady(false);

    fetch(`/api/market-candles?symbol=${encodeURIComponent(sym)}&timeframe=15m&bars=36`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { bars?: CandleBar[] } | null) => {
        if (controller.signal.aborted) return;
        if (data?.bars && Array.isArray(data.bars) && data.bars.length >= 10) {
          setLiveBars(data.bars);
          setLiveFeedReady(true);
        } else {
          setLiveBars([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLiveBars([]);
        }
      });

    return () => controller.abort();
  }, [draft.assetSymbol]);

  const platformPacks = useMemo(
    () => ensurePlatformPacks(draft, assetContext),
    [draft, assetContext]
  );

  const audit = useMemo(
    () => auditReelWithBotSquad(draft, assetContext),
    [draft, assetContext]
  );

  // Smooth Reel animation playback
  useEffect(() => {
    if (!reelPlaying || draft.format !== 'reel') return;
    const stepMs = 50;
    const id = window.setInterval(() => {
      setReelSec((prev) => {
        const next = prev + stepMs / 1000;
        return next >= draft.durationSec ? 0 : Number(next.toFixed(2));
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [reelPlaying, draft.format, draft.durationSec]);

  // Live Canvas render with real candlesticks & official APM logo
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawPromoStudioFrame(canvas, draft, {
      slideIndex,
      elapsedSec: reelSec,
      showSafeGuides,
      assetContext,
      liveBars,
      bgImage: bgImageEl,
      logoImage: logoImgEl,
      crownIconImage: crownImgEl,
    });
  }, [draft, slideIndex, reelSec, showSafeGuides, assetContext, liveBars, bgImageEl, logoImgEl, crownImgEl]);

  const showNotice = (type: 'ok' | 'warn', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const commitDraftToHistory = (next: PromoDraft) => {
    setDraft(next);
    setSavedDrafts((prev) => [next, ...prev.filter((d) => d.id !== next.id)].slice(0, 12));
  };

  const patchDraft = (patch: Partial<PromoDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const updatePlatformPack = (
    platform: SocialPlatformId,
    patch: Partial<PlatformCopyPack>
  ) => {
    setDraft((prev) => {
      const currentPacks = ensurePlatformPacks(prev, assetContext);
      return {
        ...prev,
        platformPacks: {
          ...currentPacks,
          [platform]: {
            ...currentPacks[platform],
            ...patch,
          },
        },
      };
    });
  };

  const handleRebuildPacks = () => {
    const packs = buildPlatformCopyPacks(draft, assetContext);
    commitDraftToHistory({ ...draft, platformPacks: packs });
    showNotice('ok', 'Caption e descrizioni rigenerate per Instagram, TikTok, YouTube Shorts e X.');
  };

  const handleRunBotFix = (botId: ReelBotId) => {
    const updated = applySingleBotOptimization(draft, botId, assetContext);
    commitDraftToHistory(updated);
    const botName = audit.bots.find((b) => b.id === botId)?.name ?? 'Bot';
    showNotice('ok', `${botName} ha applicato l’ottimizzazione.`);
  };

  const handleOptimizeAll = () => {
    const updated = optimizeDraftWithAllBots(draft, assetContext);
    commitDraftToHistory(updated);
    showNotice('ok', 'Tutti i 6 Bot hanno ottimizzato Hook, Ritmo, Engagement, Candele, Social e Anti-Ban.');
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PROMO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const targetAsset =
      assets.find((a) => a.symbol.toUpperCase() === preset.preferredSymbol) ?? assets[0];
    const generated = generateLocalPromoDraft({
      language: draft.language,
      format: preset.format,
      promoGoal: preset.goal,
      themeId: preset.themeId,
      durationSec: draft.durationSec,
      topic: preset.topic[draft.language],
      asset: targetAsset,
      fallbackSymbol: preset.preferredSymbol,
      tradeOutcome: draft.tradeOutcome ?? 'tp_hit',
    });
    const ctx = buildAssetPromoContext(targetAsset, preset.preferredSymbol);
    generated.platformPacks = buildPlatformCopyPacks(generated, ctx);
    setSlideIndex(0);
    setReelSec(0);
    setReelPlaying(false);
    commitDraftToHistory(generated);
    showNotice('ok', `Template "${preset.label[draft.language]}" caricato con candele e testi per i 4 social.`);
  };

  const handleRotateAngleLocal = () => {
    const nextAngle = pickNextPromoAngle(draft.angleId);
    const base = generateLocalPromoDraft({
      language: draft.language,
      format: draft.format,
      promoGoal: draft.promoGoal,
      themeId: draft.themeId,
      durationSec: draft.durationSec,
      topic: draft.topic,
      asset: matchedAsset,
      fallbackSymbol: draft.assetSymbol,
      angleId: nextAngle,
      tradeOutcome: draft.tradeOutcome ?? 'tp_hit',
    });
    base.platformPacks = buildPlatformCopyPacks(base, assetContext);
    const optimized = optimizeDraftWithAllBots(base, assetContext);
    setSlideIndex(0);
    setReelSec(0);
    setReelPlaying(false);
    commitDraftToHistory(optimized);
    showNotice(
      'ok',
      `Nuovo angolo "${PROMO_ANGLE_LABELS[nextAngle][draft.language]}" pronto: 4 scene, 6 slide e 4 caption anti-ban ottimizzate.`
    );
  };

  const handleGenerateAll = async () => {
    if (draft.topic.trim().length < 3) {
      showNotice('warn', 'Scrivi prima un tema (es. "Sala Segnali Oro XAUUSD").');
      return;
    }

    const nextAngle = pickNextPromoAngle(draft.angleId);
    const localBase = generateLocalPromoDraft({
      language: draft.language,
      format: draft.format,
      promoGoal: draft.promoGoal,
      themeId: draft.themeId,
      durationSec: draft.durationSec,
      topic: draft.topic,
      asset: matchedAsset,
      fallbackSymbol: draft.assetSymbol,
      angleId: nextAngle,
      tradeOutcome: draft.tradeOutcome ?? 'tp_hit',
    });

    setAiLoading(true);
    try {
      if (!authUser) {
        localBase.platformPacks = buildPlatformCopyPacks(localBase, assetContext);
        const optimized = optimizeDraftWithAllBots(localBase, assetContext);
        setSlideIndex(0);
        setReelSec(0);
        setReelPlaying(false);
        commitDraftToHistory(optimized);
        showNotice(
          'ok',
          `Tutto generato ("${PROMO_ANGLE_LABELS[nextAngle][draft.language]}"): Reel 4 scene, 6 slide, 4 social anti-ban & 6 Bot ottimizzati.`
        );
        return;
      }

      const token = await authUser.getIdToken();
      const res = await fetch('/api/social-studio/generate-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          language: draft.language,
          format: draft.format,
          promoGoal: draft.promoGoal,
          topic: draft.topic,
          assetSymbol: assetContext.symbol,
          livePrice: assetContext.price,
          changePct: assetContext.changePct,
          durationSec: draft.durationSec,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        copy?: Partial<PromoDraft>;
      };

      if (!res.ok || !data.copy) {
        throw new Error(data.error || 'Generazione AI non disponibile.');
      }

      const rawPacks = data.copy.platformPacks;
      const mergedDraft: PromoDraft = {
        ...localBase,
        id: `promo_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        createdAtIso: new Date().toISOString(),
        hook: data.copy.hook ?? localBase.hook,
        hookTag: data.copy.hookTag ?? localBase.hookTag,
        mistakeLine: data.copy.mistakeLine ?? localBase.mistakeLine,
        proLine: data.copy.proLine ?? localBase.proLine,
        statBadge: data.copy.statBadge ?? localBase.statBadge,
        subtitle: data.copy.subtitle ?? localBase.subtitle,
        caption: data.copy.caption ?? localBase.caption,
        pinnedComment: data.copy.pinnedComment ?? localBase.pinnedComment,
        hashtags: data.copy.hashtags ?? localBase.hashtags,
        ctaText: data.copy.ctaText ?? localBase.ctaText,
        pollQuestion: data.copy.pollQuestion ?? localBase.pollQuestion,
        pollOptions: data.copy.pollOptions ?? localBase.pollOptions,
        disclaimer: data.copy.disclaimer ?? localBase.disclaimer,
        audioNote: data.copy.audioNote ?? localBase.audioNote,
        slides: data.copy.slides?.length ? data.copy.slides : localBase.slides,
        reelBeats: data.copy.reelBeats?.length ? data.copy.reelBeats : localBase.reelBeats,
        aiPowered: true,
      };
      mergedDraft.platformPacks = rawPacks
        ? {
            instagram: { ...rawPacks.instagram, platform: 'instagram' },
            tiktok: { ...rawPacks.tiktok, platform: 'tiktok' },
            youtube: { ...rawPacks.youtube, platform: 'youtube' },
            x: { ...rawPacks.x, platform: 'x' },
          }
        : buildPlatformCopyPacks(mergedDraft, assetContext);

      const optimized = optimizeDraftWithAllBots(mergedDraft, assetContext);
      setSlideIndex(0);
      setReelSec(0);
      setReelPlaying(false);
      commitDraftToHistory(optimized);
      showNotice(
        'ok',
        'Campagna AI completa generata e ottimizzata dai 6 Bot per Instagram, TikTok, YouTube Shorts e X.'
      );
    } catch {
      localBase.platformPacks = buildPlatformCopyPacks(localBase, assetContext);
      const optimized = optimizeDraftWithAllBots(localBase, assetContext);
      setSlideIndex(0);
      setReelSec(0);
      setReelPlaying(false);
      commitDraftToHistory(optimized);
      showNotice(
        'ok',
        `Tutto generato ("${PROMO_ANGLE_LABELS[nextAngle][draft.language]}"): Reel 4 scene, 6 slide, 4 caption anti-ban e 6 Bot pronti.`
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportPrimary = async () => {
    if (audit.hasVeto) {
      showNotice(
        'warn',
        `Blocco Anti-Ban attivo: clicca "Metti in Regola" (${audit.flaggedTerms.join(', ')}) prima di esportare.`
      );
      setEditorTab('bots');
      return;
    }

    try {
      if (draft.format === 'reel') {
        setReelPlaying(false);
        setExportProgress(0);
        const res = await exportPromoReelVideo(draft, {
          assetContext,
          liveBars,
          bgImage: bgImageEl,
          logoImage: logoImgEl,
          crownIconImage: crownImgEl,
          onProgress: (pct) => setExportProgress(pct),
        });
        setExportProgress(null);
        showNotice('ok', `Reel scaricato (${res.durationSec}s): ${res.filename}`);
      } else if (draft.format === 'carousel') {
        const files = await exportPromoCarouselAllPng(draft, {
          assetContext,
          liveBars,
          bgImage: bgImageEl,
          logoImage: logoImgEl,
          crownIconImage: crownImgEl,
        });
        showNotice('ok', `Esportate ${files.length} slide PNG 1080×1350.`);
      } else {
        const file = await exportPromoPng(draft, {
          slideIndex: 0,
          assetContext,
          liveBars,
          bgImage: bgImageEl,
          logoImage: logoImgEl,
          crownIconImage: crownImgEl,
        });
        showNotice('ok', `Grafica PNG scaricata: ${file}`);
      }
      commitDraftToHistory(draft);
    } catch (err) {
      setExportProgress(null);
      showNotice('warn', err instanceof Error ? err.message : 'Errore durante export.');
    }
  };

  const handleExportCoverPng = async () => {
    try {
      const file = await exportPromoPng(draft, {
        coverOnly: true,
        elapsedSec: Math.max(0.25, draft.durationSec * 0.08),
        assetContext,
        liveBars,
        bgImage: bgImageEl,
        logoImage: logoImgEl,
        crownIconImage: crownImgEl,
      });
      showNotice('ok', `Copertina Reel 1080×1920 scaricata: ${file}`);
    } catch (err) {
      showNotice('warn', err instanceof Error ? err.message : 'Errore export copertina.');
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showNotice('warn', 'Copia non consentita dal browser.');
    }
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNotice('warn', 'Seleziona un file immagine (PNG, JPG o WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBgImageUrl(reader.result);
        showNotice('ok', 'Sfondo personalizzato applicato con velo di contrasto.');
      }
    };
    reader.readAsDataURL(file);
  };

  const updateSlide = (idx: number, patch: Partial<PromoDraft['slides'][number]>) => {
    patchDraft({
      slides: draft.slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    });
  };

  const updateBeat = (idx: number, patch: Partial<PromoDraft['reelBeats'][number]>) => {
    patchDraft({
      reelBeats: draft.reelBeats.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    });
  };

  const activeDim = PROMO_FORMAT_DIMS[draft.format];
  const currentPack = platformPacks[activePlatform];
  const currentLimit = PLATFORM_LIMITS[activePlatform];
  const isOverCaptionLimit = currentPack.caption.length > currentLimit.maxCaption;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div className="space-y-1">
          <p className="text-xs text-[#8EA2BF]">
            APM Trading Lab · Instagram, TikTok, YouTube Shorts &amp; X · Candele reali TradingView &amp; Controllo Anti-Ban
          </p>
          <h2 className="text-xl sm:text-2xl font-display font-semibold text-[#F1F6FF] tracking-tight">
            Studio Reel &amp; Post con Squadra 6 Bot
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PROMO_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleApplyPreset(p.id)}
              className="px-3 py-1.5 rounded-lg bg-[#0E1728] border border-white/[0.1] hover:border-[#59F6DB]/60 text-xs text-[#D4D7DE] hover:text-[#59F6DB] transition-colors whitespace-nowrap shrink-0"
            >
              {p.label[draft.language]}
            </button>
          ))}
        </div>
      </div>

      {/* Live 6-Bot Summary Strip */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
            <span className="text-[#8EA2BF]">Punteggio Video</span>
            <span
              className={`font-mono font-bold tabular-nums text-sm ${
                audit.hasVeto
                  ? 'text-[#FF8AA3]'
                  : audit.overallScore >= 82
                    ? 'text-[#57EDC4]'
                    : 'text-[#FCD34D]'
              }`}
            >
              {audit.overallScore}/100
            </span>
          </div>
          <span aria-hidden="true" className="text-white/15">·</span>
          <div className="flex items-center gap-1.5">
            {audit.hasVeto ? (
              <>
                <ShieldAlert className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
                <span className="text-[#FF8AA3] font-medium">
                  VETO Anti-Ban ({audit.flaggedTerms.length})
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4 text-[#16C784]" aria-hidden="true" />
                <span className="text-[#57EDC4] font-medium">Anti-Ban OK su 4 piattaforme</span>
              </>
            )}
          </div>
          <span aria-hidden="true" className="text-white/15 hidden sm:inline">·</span>
          <span className="text-[#8EA2BF] font-mono tabular-nums hidden sm:inline">
            Lettura ~{audit.estimatedReadSec}s / {draft.durationSec}s
          </span>
        </div>

        <button
          type="button"
          onClick={handleOptimizeAll}
          className="gold-metallic-btn px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
          Ottimizza Tutto (6 Bot)
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
            notice.type === 'warn'
              ? 'bg-[#241A08] border-[#D97706]/50 text-[#FCD34D]'
              : 'bg-[#081F17] border-[#16A34A]/50 text-[#57EDC4]'
          }`}
        >
          {notice.type === 'warn' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Main 2-Column Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Controls */}
        <div className="xl:col-span-5 rounded-xl bg-[#0E1728] border border-white/[0.08] p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 space-y-1.5">
              <span className="text-xs font-medium text-[#A3B4CD] block">Formato</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.06]">
                {FORMAT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSlideIndex(0);
                      setReelSec(0);
                      setReelPlaying(false);
                      patchDraft({ format: f.id });
                    }}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      draft.format === f.id
                        ? 'bg-[#59F6DB] text-[#060B15]'
                        : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {f.label[draft.language]}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-4 space-y-1.5">
              <span className="text-xs font-medium text-[#A3B4CD] block">Lingua</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.06]">
                {(['it', 'en', 'es'] as PromoLanguage[]).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => {
                      const nextCta = getGoalDefaultCta(draft.promoGoal, lng);
                      const updated = { ...draft, language: lng, ctaText: nextCta };
                      updated.platformPacks = buildPlatformCopyPacks(updated, assetContext);
                      setDraft(updated);
                    }}
                    className={`py-1.5 text-[11px] font-mono uppercase rounded-md transition-colors ${
                      draft.language === lng
                        ? 'bg-white/[0.14] text-[#F1F6FF]'
                        : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {lng}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#A3B4CD] block">Cosa vuoi sponsorizzare?</span>
            <div className="grid grid-cols-2 gap-2">
              {GOAL_OPTIONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    if (g.id === 'full_site') {
                      const generated = generateLocalPromoDraft({
                        language: draft.language,
                        format: draft.format,
                        promoGoal: 'full_site',
                        themeId: draft.themeId,
                        durationSec: draft.durationSec,
                        topic: FULL_SITE_TOPIC_DEFAULT[draft.language],
                        asset: matchedAsset,
                        fallbackSymbol: draft.assetSymbol || 'XAUUSD',
                        tradeOutcome: draft.tradeOutcome ?? 'tp_hit',
                      });
                      generated.platformPacks = buildPlatformCopyPacks(generated, assetContext);
                      const optimized = optimizeDraftWithAllBots(generated, assetContext);
                      setSlideIndex(0);
                      setReelSec(0);
                      setReelPlaying(false);
                      commitDraftToHistory(optimized);
                      showNotice(
                        'ok',
                        'Modalità Sito Completo attiva: tutte le 10 sezioni di APM Trading Lab caricate in Reel, Carosello, Post, Story e nei 4 social.'
                      );
                      return;
                    }
                    const nextCta = getGoalDefaultCta(g.id, draft.language);
                    if (draft.promoGoal === 'full_site') {
                      const fallbackTopic =
                        g.id === 'telegram'
                          ? 'Sala Segnali Telegram gratuita su Oro e Forex con livelli chiari Entry, SL, TP'
                          : g.id === 'fptrading'
                            ? 'Bot MT5 in arrivo con priorità di accesso tramite partner FP Trading'
                            : g.id === 'instagram'
                              ? 'Disciplina, gestione rischio 1% e struttura grafica su Oro e Forex'
                              : 'Strumenti gratuiti su apm-trading-lab.ai.studio: Academy, calcolatore 1% e journal';
                      const generated = generateLocalPromoDraft({
                        language: draft.language,
                        format: draft.format,
                        promoGoal: g.id,
                        themeId: draft.themeId,
                        durationSec: draft.durationSec,
                        topic: fallbackTopic,
                        asset: matchedAsset,
                        fallbackSymbol: draft.assetSymbol || 'XAUUSD',
                        tradeOutcome: draft.tradeOutcome ?? 'tp_hit',
                      });
                      generated.platformPacks = buildPlatformCopyPacks(generated, assetContext);
                      setSlideIndex(0);
                      setReelSec(0);
                      setReelPlaying(false);
                      commitDraftToHistory(generated);
                      return;
                    }
                    const updated = { ...draft, promoGoal: g.id, ctaText: nextCta };
                    updated.platformPacks = buildPlatformCopyPacks(updated, assetContext);
                    setDraft(updated);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border text-left transition-colors whitespace-nowrap truncate ${
                    g.id === 'full_site' ? 'col-span-2 flex items-center justify-between gap-2' : ''
                  } ${
                    draft.promoGoal === g.id
                      ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]'
                      : 'bg-[#060B15] border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF]'
                  }`}
                >
                  <span className="truncate">{g.label[draft.language]}</span>
                  {g.id === 'full_site' && (
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#59F6DB]" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>

            {draft.promoGoal === 'full_site' && (
              <div className="rounded-lg bg-[#060B15] border border-[#59F6DB]/25 p-3 space-y-2">
                <div className="text-[11px] font-medium text-[#59F6DB]">
                  10 sezioni incluse automaticamente nei Reel, Post, Caroselli e nelle 4 caption social:
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-[#A3B4CD]">
                  {APM_FULL_SITE_FEATURES.map((feat) => (
                    <div key={feat.id} className="truncate">
                      <span className="font-mono text-[#59F6DB] mr-1">{feat.num}</span>
                      {feat.title[draft.language]}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#A3B4CD] block">Stile Grafico (Candele ad alta visibilità)</span>
            <div className="grid grid-cols-2 gap-2">
              {PROMO_THEME_META.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => patchDraft({ themeId: th.id as PromoThemeId })}
                  className={`rounded-lg border p-2.5 text-left transition-colors flex items-center gap-2.5 ${
                    draft.themeId === th.id
                      ? 'border-[#59F6DB] bg-[#59F6DB]/10'
                      : 'border-white/[0.08] bg-[#060B15] hover:border-white/[0.2]'
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-md bg-gradient-to-br ${th.swatch} border border-white/15 shrink-0`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#F1F6FF] truncate">
                      {th.label[draft.language]}
                    </span>
                    <span className="block text-[10px] text-[#8EA2BF] truncate">
                      {th.desc[draft.language]}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="promo-asset-select" className="text-[#A3B4CD] font-medium block">
                Asset &amp; candele dal vivo
              </label>
              <select
                id="promo-asset-select"
                value={draft.assetSymbol}
                onChange={(e) => patchDraft({ assetSymbol: e.target.value })}
                className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#F1F6FF] font-mono focus:outline-none focus:border-[#59F6DB]"
              >
                {assetChoices.length > 0 ? (
                  assetChoices.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} ({a.price})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="XAUUSD">XAUUSD</option>
                    <option value="EURUSD">EURUSD</option>
                    <option value="BTCUSD">BTCUSD</option>
                    <option value="NAS100">NAS100</option>
                  </>
                )}
              </select>
            </div>

            {draft.format === 'reel' ? (
              <div className="space-y-1">
                <span className="text-[#A3B4CD] font-medium block">Durata Reel</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.08]">
                  {([8, 12, 15] as PromoReelDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => {
                        setReelSec(0);
                        patchDraft({
                          durationSec: dur,
                          reelBeats: retargetReelBeatsDuration(draft.reelBeats, dur),
                        });
                      }}
                      className={`py-1.5 text-[11px] font-mono tabular-nums rounded-md transition-colors ${
                        draft.durationSec === dur
                          ? 'bg-[#59F6DB] text-[#060B15]'
                          : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {dur}s
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <span className="text-[#A3B4CD] font-medium block">Sfondo opzionale</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2 px-2.5 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/60 text-[#D4D7DE] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {bgImageUrl ? 'Cambia foto' : 'Carica foto'}
                  </button>
                  {bgImageUrl && (
                    <button
                      type="button"
                      onClick={() => setBgImageUrl(null)}
                      aria-label="Rimuovi sfondo"
                      className="p-2 rounded-lg bg-[#060B15] border border-white/[0.12] text-[#8EA2BF] hover:text-[#FF8AA3]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {draft.promoGoal !== 'full_site' && (
            <div className="space-y-1.5 text-xs">
              <span className="text-[#A3B4CD] font-medium block">
                Esito grafico operazione (Reel, Post, Carosello e Story)
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.08]">
                {(
                  [
                    { id: 'tp_hit' as PromoTradeOutcome, label: 'Raggiunge TP' },
                    { id: 'sl_hit' as PromoTradeOutcome, label: 'Colpisce SL' },
                    { id: 'setup_only' as PromoTradeOutcome, label: 'Solo Setup' },
                  ] as const
                ).map((opt) => {
                  const active = (draft.tradeOutcome ?? 'tp_hit') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patchDraft({ tradeOutcome: opt.id })}
                      className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                        active
                          ? opt.id === 'sl_hit'
                            ? 'bg-[#EA3943] text-white'
                            : opt.id === 'tp_hit'
                              ? 'bg-[#16C784] text-[#060B15] font-semibold'
                              : 'bg-[#59F6DB] text-[#060B15] font-semibold'
                          : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {draft.format === 'reel' && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#8EA2BF]">Foto o screenshot dietro il Reel (opzionale)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/60 text-[#D4D7DE] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {bgImageUrl ? 'Cambia' : 'Carica'}
                </button>
                {bgImageUrl && (
                  <button
                    type="button"
                    onClick={() => setBgImageUrl(null)}
                    aria-label="Rimuovi sfondo"
                    className="p-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] text-[#8EA2BF] hover:text-[#FF8AA3]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleBgUpload}
            className="hidden"
          />

          <div className="space-y-2.5 text-xs pt-1 border-t border-white/[0.06]">
            <label htmlFor="promo-topic-input" className="text-[#A3B4CD] font-medium block">
              Tema o messaggio da promuovere
            </label>
            <textarea
              id="promo-topic-input"
              rows={2}
              value={draft.topic}
              onChange={(e) => patchDraft({ topic: e.target.value })}
              placeholder="Es. Sala Segnali Telegram XAUUSD con livelli chiari Entry, SL, TP e R:R..."
              className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2.5 text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB] resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleGenerateAll}
                disabled={aiLoading}
                className="gold-metallic-btn py-2.5 px-4 rounded-lg font-semibold text-xs inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {aiLoading ? 'Genero campagna...' : 'Genera Tutto'}
              </button>
              <button
                type="button"
                onClick={handleRotateAngleLocal}
                className="py-2.5 px-4 rounded-lg bg-[#060B15] border border-white/[0.14] hover:border-[#59F6DB]/60 text-[#F1F6FF] font-medium text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Cambia Angolo
              </button>
            </div>
            <p className="text-[11px] text-[#8EA2BF] leading-snug">
              Angolo attivo: <span className="text-[#59F6DB] font-medium">{PROMO_ANGLE_LABELS[draft.angleId ?? 'contrarian'][draft.language]}</span> · Genera insieme Hook, 4 scene video, 6 slide, 4 caption anti-ban e ottimizzazione 6 Bot.
            </p>
          </div>
        </div>

        {/* Right: Live Preview Canvas & Direct Exports */}
        <div className="xl:col-span-7 rounded-xl bg-[#0E1728] border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#8EA2BF] flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#F1F6FF]">{activeDim.ratioLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {draft.format === 'reel' ? `720×1280 (${draft.durationSec}s)` : `${activeDim.width}×${activeDim.height}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className={liveFeedReady ? 'text-[#57EDC4]' : 'text-[#8EA2BF]'}>
                {liveFeedReady ? 'Candele reali TradingView' : 'Candele simulate'}
              </span>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#8EA2BF] cursor-pointer">
              <input
                type="checkbox"
                checked={showSafeGuides}
                onChange={(e) => setShowSafeGuides(e.target.checked)}
                className="accent-[#59F6DB]"
              />
              Guide area sicura
            </label>
          </div>

          <div className="rounded-xl bg-[#060B15] border border-white/[0.06] p-4 flex items-center justify-center min-h-[440px]">
            <canvas
              ref={canvasRef}
              className="max-h-[540px] w-auto max-w-full rounded-lg border border-white/[0.08]"
            />
          </div>

          {draft.format === 'reel' && (
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-lg bg-[#060B15] border border-white/[0.08] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setReelPlaying((p) => !p)}
                  aria-label={reelPlaying ? 'Metti in pausa' : 'Riproduci anteprima Reel'}
                  className="h-8 w-8 rounded-md bg-[#59F6DB] text-[#060B15] flex items-center justify-center shrink-0"
                >
                  {reelPlaying ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, draft.durationSec - 0.1)}
                  step={0.1}
                  value={reelSec}
                  onChange={(e) => {
                    setReelPlaying(false);
                    setReelSec(Number(e.target.value));
                  }}
                  className="flex-1 accent-[#59F6DB]"
                />
                <span className="text-xs font-mono tabular-nums text-[#59F6DB] w-16 text-right">
                  {reelSec.toFixed(1)}s / {draft.durationSec}s
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(draft.promoGoal === 'full_site'
                  ? [
                      { idx: 0, label: '1 · Hook' },
                      { idx: 1, label: '2 · Sez. 01–06' },
                      { idx: 2, label: '3 · Sez. 07–10' },
                      { idx: 3, label: '4 · Logo & CTA' },
                    ]
                  : [
                      { idx: 0, label: '1 · Hook' },
                      { idx: 1, label: '2 · Confronto' },
                      { idx: 2, label: '3 · Live Chart' },
                      { idx: 3, label: '4 · Logo & CTA' },
                    ]
                ).map((sc) => {
                  const beat = draft.reelBeats[sc.idx];
                  const active = beat ? reelSec >= beat.startSec && reelSec < beat.endSec : sc.idx === 0;
                  return (
                    <button
                      key={sc.idx}
                      type="button"
                      onClick={() => {
                        setReelPlaying(false);
                        setReelSec(beat ? Number((beat.startSec + 0.35).toFixed(2)) : sc.idx * (draft.durationSec / 4));
                      }}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'bg-[#59F6DB]/20 border border-[#59F6DB]/60 text-[#59F6DB]'
                          : 'bg-[#060B15] border border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {sc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {draft.format === 'carousel' && draft.slides.length > 0 && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                disabled={slideIndex === 0}
                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                className="px-3 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] text-[#F1F6FF] disabled:opacity-40 whitespace-nowrap"
              >
                Precedente
              </button>
              <div className="flex items-center gap-1.5">
                {draft.slides.map((s, idx) => (
                  <button
                    key={s.slideNumber}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    className={`h-7 w-7 rounded-md font-mono text-[11px] tabular-nums transition-colors ${
                      slideIndex === idx
                        ? 'bg-[#59F6DB] text-[#060B15] font-bold'
                        : 'bg-[#060B15] border border-white/[0.08] text-[#8EA2BF] hover:text-[#F1F6FF]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={slideIndex >= draft.slides.length - 1}
                onClick={() => setSlideIndex((i) => Math.min(draft.slides.length - 1, i + 1))}
                className="px-3 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] text-[#F1F6FF] disabled:opacity-40 whitespace-nowrap"
              >
                Successiva
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportPrimary}
              disabled={exportProgress !== null}
              className="flex-1 min-w-[200px] gold-metallic-btn py-2.5 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              {draft.format === 'reel' ? (
                <Film className="h-4 w-4" aria-hidden="true" />
              ) : draft.format === 'carousel' ? (
                <Layers className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
              )}
              {exportProgress !== null
                ? `Esportazione video ${exportProgress}%...`
                : draft.format === 'reel'
                  ? `Scarica Video Reel (${draft.durationSec}s)`
                  : draft.format === 'carousel'
                    ? `Scarica tutte le ${draft.slides.length} slide PNG`
                    : 'Scarica Grafica PNG'}
            </button>

            {draft.format === 'reel' && (
              <button
                type="button"
                onClick={handleExportCoverPng}
                className="py-2.5 px-4 rounded-lg bg-[#060B15] border border-white/[0.14] hover:border-[#59F6DB]/60 text-xs font-medium text-[#59F6DB] inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                Copertina PNG
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const file = exportPromoCopyKitTxt(draft, assetContext);
                showNotice('ok', `Kit completo 4 social scaricato: ${file}`);
              }}
              className="py-2.5 px-4 rounded-lg bg-[#060B15] border border-white/[0.14] hover:border-white/[0.28] text-xs font-medium text-[#D4D7DE] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Kit 4 Social .TXT
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Workspace: 6 Bots Analysis / 4 Platform Captions / Scene Editor / History */}
      <div className="rounded-xl bg-[#0E1728] border border-white/[0.08] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.06]">
            {[
              { id: 'bots' as const, label: `Squadra 6 Bot (${audit.overallScore}/100)` },
              { id: 'platforms' as const, label: 'IG · TikTok · YT · X' },
              {
                id: 'slides' as const,
                label:
                  draft.format === 'reel'
                    ? 'Scene & Voiceover'
                    : draft.format === 'carousel'
                      ? 'Slide Carosello'
                      : 'Testi Grafica',
              },
              { id: 'history' as const, label: `Bozze (${savedDrafts.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEditorTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  editorTab === tab.id
                    ? 'bg-white/[0.12] text-[#F1F6FF]'
                    : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShow3DRoom((v) => !v)}
            className="text-xs text-[#8EA2BF] hover:text-[#59F6DB] whitespace-nowrap shrink-0"
          >
            {show3DRoom ? 'Nascondi Studio 3D' : 'Apri Studio 3D'}
          </button>
        </div>

        <div className="p-5">
          {/* TAB 1: 6-Bot Video Analysis, Engagement & Anti-Ban Audit */}
          {editorTab === 'bots' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {audit.bots.map((bot) => (
                <div
                  key={bot.id}
                  className="rounded-xl bg-[#060B15] border border-white/[0.08] p-4 flex flex-col justify-between gap-3 text-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F1F6FF] truncate">{bot.name}</div>
                        <div className="text-[11px] text-[#8EA2BF] truncate">{bot.role}</div>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          bot.verdict === 'veto'
                            ? 'text-[#FF8AA3]'
                            : bot.verdict === 'optimal'
                              ? 'text-[#57EDC4]'
                              : 'text-[#FCD34D]'
                        }`}
                      >
                        {bot.score}
                      </span>
                    </div>

                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          bot.verdict === 'veto'
                            ? 'bg-[#EA3943]'
                            : bot.verdict === 'optimal'
                              ? 'bg-[#16C784]'
                              : 'bg-[#59F6DB]'
                        }`}
                        style={{ width: `${bot.score}%` }}
                      />
                    </div>

                    <ul className="space-y-1.5 text-[11px] text-[#A3B4CD] leading-relaxed">
                      {bot.findings.map((f, idx) => (
                        <li key={idx}>• {f}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-medium ${
                        bot.verdict === 'veto'
                          ? 'text-[#FF8AA3]'
                          : bot.verdict === 'optimal'
                            ? 'text-[#57EDC4]'
                            : 'text-[#FCD34D]'
                      }`}
                    >
                      {bot.summary}
                    </span>

                    {bot.fixLabel && (
                      <button
                        type="button"
                        onClick={() => handleRunBotFix(bot.id)}
                        className="px-2.5 py-1 rounded-md bg-[#59F6DB]/15 border border-[#59F6DB]/40 hover:bg-[#59F6DB]/25 text-[#59F6DB] text-[11px] font-medium whitespace-nowrap shrink-0"
                      >
                        {bot.fixLabel}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: Ready-to-Post Captions & Anti-Ban Descriptions for Instagram, TikTok, YouTube Shorts, X */}
          {editorTab === 'platforms' && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#060B15] border border-white/[0.06]">
                  {PLATFORM_TABS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActivePlatform(p.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        activePlatform === p.id
                          ? 'bg-[#59F6DB] text-[#060B15]'
                          : 'text-[#8EA2BF] hover:text-[#F1F6FF]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleRebuildPacks}
                  className="px-3 py-1.5 rounded-lg bg-[#060B15] border border-white/[0.12] hover:border-[#59F6DB]/60 text-[#D4D7DE] hover:text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Rigenera dai testi del Reel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3">
                  {activePlatform === 'youtube' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#F1F6FF]">
                          Titolo SEO YouTube Shorts ({(currentPack.title ?? '').length}/90)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(currentPack.title ?? '', 'yt_title')}
                          className="text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center gap-1"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          {copiedKey === 'yt_title' ? 'Copiato' : 'Copia'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={currentPack.title ?? ''}
                        onChange={(e) => updatePlatformPack('youtube', { title: e.target.value })}
                        className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#F1F6FF]"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F1F6FF]">
                        {activePlatform === 'youtube'
                          ? 'Descrizione completa'
                          : activePlatform === 'x'
                            ? 'Post X (limite 280 caratteri)'
                            : `Caption pronta (${currentLimit.label})`}
                        <span
                          className={`ml-2 font-mono tabular-nums text-[11px] ${
                            isOverCaptionLimit ? 'text-[#FF8AA3]' : 'text-[#8EA2BF]'
                          }`}
                        >
                          {currentPack.caption.length}/{currentLimit.maxCaption}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(currentPack.caption, `${activePlatform}_cap`)}
                        className="text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {copiedKey === `${activePlatform}_cap` ? 'Copiata' : 'Copia'}
                      </button>
                    </div>
                    <textarea
                      rows={activePlatform === 'x' ? 5 : 9}
                      value={currentPack.caption}
                      onChange={(e) => updatePlatformPack(activePlatform, { caption: e.target.value })}
                      className={`w-full rounded-lg bg-[#060B15] border p-3 text-[#A3B4CD] leading-relaxed ${
                        isOverCaptionLimit ? 'border-[#EA3943]' : 'border-white/[0.12]'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {activePlatform === 'x' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#F1F6FF]">
                          Risposta Thread 2 (Disclaimer + Link · {(currentPack.threadReply ?? '').length}/280)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(currentPack.threadReply ?? '', 'x_reply')}
                          className="text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center gap-1"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          {copiedKey === 'x_reply' ? 'Copiata' : 'Copia'}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={currentPack.threadReply ?? ''}
                        onChange={(e) => updatePlatformPack('x', { threadReply: e.target.value })}
                        className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] p-3 text-[#A3B4CD]"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F1F6FF]">Commento fissato (engagement)</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(currentPack.pinnedComment, `${activePlatform}_pin`)}
                        className="text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {copiedKey === `${activePlatform}_pin` ? 'Copiato' : 'Copia'}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={currentPack.pinnedComment}
                      onChange={(e) => updatePlatformPack(activePlatform, { pinnedComment: e.target.value })}
                      className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] p-3 text-[#A3B4CD]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F1F6FF]">
                        Hashtag consigliati ({currentLimit.idealTagsMin}–{currentLimit.idealTagsMax} per {currentLimit.label})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(formatPromoHashtags(currentPack.hashtags), `${activePlatform}_tags`)}
                        className="text-[#59F6DB] hover:text-[#F1F6FF] inline-flex items-center gap-1"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {copiedKey === `${activePlatform}_tags` ? 'Copiati' : 'Copia'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={formatPromoHashtags(currentPack.hashtags)}
                      onChange={(e) =>
                        updatePlatformPack(activePlatform, {
                          hashtags: e.target.value
                            .split(/\s+/)
                            .map((t) => t.replace(/^#+/, '').trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#59F6DB] font-mono"
                    />
                  </div>

                  <div className="rounded-lg bg-[#060B15] border border-white/[0.08] p-3 space-y-1">
                    <div className="text-[11px] font-medium text-[#57EDC4]">
                      Disclaimer Anti-Ban {currentLimit.label}
                    </div>
                    <p className="text-[11px] text-[#8EA2BF] leading-relaxed">
                      {currentPack.disclaimer}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Slides / Reel Scenes Editor */}
          {editorTab === 'slides' && (
            <div className="space-y-4">
              {draft.format === 'reel' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-lg bg-[#060B15] border border-white/[0.08] p-4 text-xs">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#59F6DB] block">Etichetta Hook (Scena 1)</label>
                      <input
                        type="text"
                        value={draft.hookTag ?? ''}
                        onChange={(e) => patchDraft({ hookTag: e.target.value })}
                        placeholder="XAUUSD · FERMATI 3 SECONDI"
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#65F0BA] block">Badge Dato Chiave (Scena 1)</label>
                      <input
                        type="text"
                        value={draft.statBadge ?? ''}
                        onChange={(e) => patchDraft({ statBadge: e.target.value })}
                        placeholder="R:R 1:2.0 · STOP LOSS DEFINITO"
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#FF9096] block">Errore Comune (Scena 2 — Rosso)</label>
                      <input
                        type="text"
                        value={draft.mistakeLine ?? ''}
                        onChange={(e) => patchDraft({ mistakeLine: e.target.value })}
                        placeholder="Entrare sull’impulso senza Stop Loss"
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#65F0BA] block">Metodo APM (Scena 2 — Verde)</label>
                      <input
                        type="text"
                        value={draft.proLine ?? ''}
                        onChange={(e) => patchDraft({ proLine: e.target.value })}
                        placeholder="Entry, Stop Loss fisso e rischio max 1%"
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {draft.reelBeats.map((beat, idx) => (
                      <div
                        key={`${beat.secondRange}-${idx}`}
                        className="rounded-lg bg-[#060B15] border border-white/[0.08] p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[#59F6DB] tabular-nums">
                            Scena {idx + 1} · {beat.secondRange}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReelPlaying(false);
                              setReelSec(beat.startSec + 0.35);
                            }}
                            className="text-[11px] text-[#8EA2BF] hover:text-[#59F6DB]"
                          >
                            Vedi anteprima
                          </button>
                        </div>
                        <input
                          type="text"
                          value={beat.visualText}
                          onChange={(e) => updateBeat(idx, { visualText: e.target.value })}
                          placeholder="Titolo a schermo"
                          className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                        />
                        <textarea
                          rows={2}
                          value={beat.action}
                          onChange={(e) => updateBeat(idx, { action: e.target.value })}
                          placeholder="Sottotitolo a schermo"
                          className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#A3B4CD] resize-none"
                        />
                        <input
                          type="text"
                          value={beat.voiceover}
                          onChange={(e) => updateBeat(idx, { voiceover: e.target.value })}
                          placeholder="Frase voiceover parlata"
                          className="w-full rounded-md bg-[#0E1728] border border-white/[0.08] px-2.5 py-1.5 text-[#8EA2BF]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : draft.format === 'carousel' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {draft.slides.map((sl, idx) => (
                    <div
                      key={sl.slideNumber}
                      className={`rounded-lg bg-[#060B15] border p-4 space-y-2 text-xs ${
                        slideIndex === idx ? 'border-[#59F6DB]/60' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <input
                          type="text"
                          value={sl.kicker}
                          onChange={(e) => updateSlide(idx, { kicker: e.target.value })}
                          className="font-mono text-[11px] text-[#59F6DB] bg-transparent border-b border-transparent focus:border-[#59F6DB] focus:outline-none w-36"
                        />
                        <button
                          type="button"
                          onClick={() => setSlideIndex(idx)}
                          className="text-[11px] text-[#8EA2BF] hover:text-[#59F6DB]"
                        >
                          Anteprima
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sl.heading}
                        onChange={(e) => updateSlide(idx, { heading: e.target.value })}
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#F1F6FF]"
                      />
                      <textarea
                        rows={3}
                        value={sl.body}
                        onChange={(e) => updateSlide(idx, { body: e.target.value })}
                        className="w-full rounded-md bg-[#0E1728] border border-white/[0.1] px-2.5 py-1.5 text-[#A3B4CD] resize-none"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-[#A3B4CD] font-medium block">Titolo principale</label>
                    <input
                      type="text"
                      value={draft.hook}
                      onChange={(e) => patchDraft({ hook: e.target.value })}
                      className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#F1F6FF]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[#A3B4CD] font-medium block">Testo pulsante CTA</label>
                    <input
                      type="text"
                      value={draft.ctaText}
                      onChange={(e) => patchDraft({ ctaText: e.target.value })}
                      className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#F1F6FF]"
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[#A3B4CD] font-medium block">Sottotitolo</label>
                    <input
                      type="text"
                      value={draft.subtitle}
                      onChange={(e) => patchDraft({ subtitle: e.target.value })}
                      className="w-full rounded-lg bg-[#060B15] border border-white/[0.12] px-3 py-2 text-[#F1F6FF]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Saved Drafts History */}
          {editorTab === 'history' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {savedDrafts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSlideIndex(0);
                    setReelSec(0);
                    setReelPlaying(false);
                    setDraft(item);
                  }}
                  className={`rounded-lg border p-3.5 text-left transition-colors space-y-1 ${
                    item.id === draft.id
                      ? 'border-[#59F6DB]/70 bg-[#59F6DB]/10'
                      : 'border-white/[0.08] bg-[#060B15] hover:border-white/[0.2]'
                  }`}
                >
                  <div className="text-[11px] font-mono text-[#8EA2BF]">
                    {PROMO_FORMAT_DIMS[item.format].ratioLabel} · {item.language.toUpperCase()} · {item.assetSymbol}
                  </div>
                  <div className="font-semibold text-[#F1F6FF] truncate">{item.hook}</div>
                  <div className="text-[11px] text-[#8EA2BF] truncate">{item.topic}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {show3DRoom && (
        <React.Suspense
          fallback={
            <div className="h-[340px] rounded-xl bg-[#0E1728] border border-white/[0.08] flex items-center justify-center text-xs text-[#8EA2BF]">
              Caricamento Studio 3D...
            </div>
          }
        >
          <ContentStudio3D
            debateLog={[]}
            selectedAgent="SOCIAL_COORDINATOR"
            onSelectAgent={() => {}}
          />
        </React.Suspense>
      )}
    </div>
  );
};
