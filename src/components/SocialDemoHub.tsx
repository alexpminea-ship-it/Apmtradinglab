import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Award,
  BookMarked,
  Calculator,
  Camera,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { tMarket } from '../i18n/translations';
import {
  addSocialComment,
  createCommunityPost,
  deleteCommunityPost,
  deleteSocialComment,
  deleteSocialTradePost,
  fetchMySocialTraderProfile,
  loadActiveSocialFollows,
  loadCommunityPosts,
  loadPublicSocialPosts,
  loadPublicSocialTraders,
  loadSocialComments,
  publishDemoTradePost,
  syncMySocialTraderProfile,
  toggleFollowTrader,
} from '../services/socialService';
import type {
  AppLanguage,
  AssetClass,
  CommunityPostTopic,
  ExperienceLevel,
  JournalDraftPreset,
  JournalEntry,
  MarketAsset,
  SocialCommunityPost,
  SocialPostComment,
  SocialTradePost,
  SocialTraderProfile,
  Timeframe,
  UserProfileData,
} from '../types/trading';
import { compressAvatarFile } from '../utils/avatarImage';
import {
  calculateTradeFinancials,
  evaluateLiveSlTpStatus,
} from '../utils/calculations';
import {
  computeDemoTradingScore,
  filterSocialPosts,
  getScoreTier,
  sortSocialTraders,
  type LeaderboardSortKey,
} from '../utils/socialScoring';
import { SocialChatPanel } from './SocialChatPanel';
import { TraderAvatar } from './TraderAvatar';

interface SocialDemoHubProps {
  authUser: User | null;
  userProfile: UserProfileData | null;
  journalEntries: JournalEntry[];
  assets: MarketAsset[];
  lang: AppLanguage;
  onAddJournalEntry: (entry: JournalEntry) => void;
  onCopySetupToJournal: (preset: JournalDraftPreset) => void;
  onSimulateInCalculator: (asset: MarketAsset) => void;
  onGoToAccount: () => void;
  onSaveProfile?: (input: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    preferredMarket: AssetClass;
    acceptedEducationalTerms: boolean;
    photoUrl?: string;
    bio?: string;
  }) => Promise<void>;
  pendingShareEntry?: JournalEntry | null;
  onClearPendingShare?: () => void;
}

type SocialTab = 'feed' | 'community' | 'chat' | 'leaderboard' | 'following';
type PublishMode = 'from_journal' | 'new_trade';

const COMMUNITY_TOPICS: CommunityPostTopic[] = [
  'Analisi',
  'Idea Demo',
  'Psicologia',
  'Domanda',
];

const TIMEFRAMES: Timeframe[] = ['5m', '15m', '30m', '1H', '4H', 'Daily', '1W'];
const MARKETS: Array<AssetClass | 'Tutti'> = [
  'Tutti',
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

const DEMO_CAPITAL_KEY = 'apm_demo_capital_eur_v1';
const DEMO_BIO_KEY = 'apm_demo_bio_v1';

function loadSavedDemoCapital(): number {
  try {
    const raw = window.localStorage.getItem(DEMO_CAPITAL_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 10 ? n : 1000;
  } catch {
    return 1000;
  }
}

function loadSavedBio(): string {
  try {
    return window.localStorage.getItem(DEMO_BIO_KEY) ?? '';
  } catch {
    return '';
  }
}

function formatDateLabel(iso: string, lang: AppLanguage): string {
  if (!iso) return '—';
  try {
    const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
    return new Date(iso).toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export const SocialDemoHub: React.FC<SocialDemoHubProps> = ({
  authUser,
  userProfile,
  journalEntries,
  assets,
  lang,
  onAddJournalEntry,
  onCopySetupToJournal,
  onSimulateInCalculator,
  onGoToAccount,
  onSaveProfile,
  pendingShareEntry,
  onClearPendingShare,
}) => {
  const [activeTab, setActiveTab] = useState<SocialTab>('feed');
  const [loading, setLoading] = useState(true);
  const [syncBusy, setSyncBusy] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [followBusyUid, setFollowBusyUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Community state (from Firestore)
  const [traders, setTraders] = useState<SocialTraderProfile[]>([]);
  const [mySocialProfile, setMySocialProfile] = useState<SocialTraderProfile | null>(null);
  const [posts, setPosts] = useState<SocialTradePost[]>([]);
  const [communityPosts, setCommunityPosts] = useState<SocialCommunityPost[]>([]);
  const [comments, setComments] = useState<SocialPostComment[]>([]);
  const [followingUids, setFollowingUids] = useState<Set<string>>(new Set());
  const [followersCountMap, setFollowersCountMap] = useState<Record<string, number>>({});

  // Personal demo profile settings (photo, name, bio, capital)
  const [demoCapitalEur, setDemoCapitalEur] = useState<number>(() => loadSavedDemoCapital());
  const [bioInput, setBioInput] = useState<string>(() => loadSavedBio());
  const [displayNameInput, setDisplayNameInput] = useState<string>(
    userProfile?.displayName ?? authUser?.displayName ?? ''
  );
  const [photoInput, setPhotoInput] = useState<string>(userProfile?.photoUrl ?? '');
  const [photoBusy, setPhotoBusy] = useState<boolean>(false);
  const [isPublicProfile, setIsPublicProfile] = useState<boolean>(true);
  const [profileSettingsOpen, setProfileSettingsOpen] = useState<boolean>(false);

  // Community board composer & filters
  const [communityTopic, setCommunityTopic] = useState<CommunityPostTopic>('Analisi');
  const [communitySymbolTag, setCommunitySymbolTag] = useState<string>('');
  const [communityContent, setCommunityContent] = useState<string>('');
  const [communityPosting, setCommunityPosting] = useState<boolean>(false);
  const [communityTopicFilter, setCommunityTopicFilter] = useState<CommunityPostTopic | 'Tutti'>('Tutti');
  const [communitySearch, setCommunitySearch] = useState<string>('');

  // Comments inline expansion & drafts
  const [expandedCommentsIds, setExpandedCommentsIds] = useState<Set<string>>(new Set());
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentBusyId, setCommentBusyId] = useState<string | null>(null);

  // Private Chat & Trader Profile Inspector Modal
  const [chatTargetTrader, setChatTargetTrader] = useState<SocialTraderProfile | null>(null);
  const [inspectedTrader, setInspectedTrader] = useState<SocialTraderProfile | null>(null);

  // Feed & Leaderboard filters
  const [onlyFollowingFeed, setOnlyFollowingFeed] = useState<boolean>(false);
  const [selectedTraderFilterUid, setSelectedTraderFilterUid] = useState<string | null>(null);
  const [marketFilter, setMarketFilter] = useState<AssetClass | 'Tutti'>('Tutti');
  const [outcomeFilter, setOutcomeFilter] = useState<SocialTradePost['outcome'] | 'Tutti'>('Tutti');
  const [searchQuery, setSearchQuery] = useState('');
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSortKey>('score');

  // Publish Modal State
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishMode, setPublishMode] = useState<PublishMode>(
    journalEntries.length > 0 ? 'from_journal' : 'new_trade'
  );
  const [selectedJournalId, setSelectedJournalId] = useState<string>(
    journalEntries[0]?.id ?? ''
  );
  const [shareRationale, setShareRationale] = useState('');

  // New trade fields inside publish modal
  const defaultAsset = assets[0];
  const [newSymbol, setNewSymbol] = useState(defaultAsset?.symbol ?? 'XAUUSD');
  const [newTimeframe, setNewTimeframe] = useState<Timeframe>(defaultAsset?.timeframe ?? '1H');
  const [newDirection, setNewDirection] = useState<'Rialzista' | 'Ribassista'>('Rialzista');
  const [newEntryPrice, setNewEntryPrice] = useState(
    defaultAsset ? defaultAsset.price.toFixed(defaultAsset.decimals) : '2680'
  );
  const [newSl, setNewSl] = useState(
    defaultAsset ? defaultAsset.invalidationLevel.toFixed(defaultAsset.decimals) : '2660'
  );
  const [newTp, setNewTp] = useState(
    defaultAsset ? defaultAsset.targetZone.toFixed(defaultAsset.decimals) : '2720'
  );
  const [newSize, setNewSize] = useState('0.10');
  const [newOutcome, setNewOutcome] = useState<JournalEntry['outcome']>('In corso');

  const isVerifiedAccount = Boolean(authUser && authUser.emailVerified && userProfile);

  const myScoreBreakdown = useMemo(
    () => computeDemoTradingScore(journalEntries, demoCapitalEur),
    [journalEntries, demoCapitalEur]
  );

  useEffect(() => {
    if (userProfile) {
      setDisplayNameInput(userProfile.displayName);
      if (userProfile.photoUrl !== undefined) setPhotoInput(userProfile.photoUrl);
      if (userProfile.bio && !bioInput) setBioInput(userProfile.bio);
    }
  }, [userProfile, bioInput]);

  const refreshCommunity = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [
        loadedTraders,
        loadedPosts,
        loadedCommunity,
        loadedComments,
        followSummary,
        mine,
      ] = await Promise.all([
        loadPublicSocialTraders(),
        loadPublicSocialPosts(),
        loadCommunityPosts(),
        loadSocialComments(),
        loadActiveSocialFollows(),
        authUser ? fetchMySocialTraderProfile(authUser.uid) : Promise.resolve(null),
      ]);
      setTraders(loadedTraders);
      setPosts(loadedPosts);
      setCommunityPosts(loadedCommunity);
      setComments(loadedComments);
      setFollowingUids(followSummary.followingUids);
      setFollowersCountMap(followSummary.followersCountMap);
      if (mine) {
        setMySocialProfile(mine);
        setDemoCapitalEur(mine.demoCapitalEur);
        if (mine.bio) setBioInput(mine.bio);
        if (mine.photoUrl) setPhotoInput(mine.photoUrl);
        setIsPublicProfile(mine.isPublic);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Unable to load Social Demo community.'
            : 'Impossibile caricare i dati Social Demo.'
      );
    } finally {
      setLoading(false);
    }
  }, [authUser, lang]);

  useEffect(() => {
    void refreshCommunity();
  }, [refreshCommunity]);

  // Open share modal pre-selected if navigated from TradingJournal "Social" button
  useEffect(() => {
    if (!pendingShareEntry) return;
    setPublishMode('from_journal');
    setSelectedJournalId(pendingShareEntry.id);
    setShareRationale(pendingShareEntry.notes ?? '');
    setPublishModalOpen(true);
    onClearPendingShare?.();
  }, [pendingShareEntry, onClearPendingShare]);

  const handlePersistLocalPrefs = (cap: number, bio: string) => {
    try {
      window.localStorage.setItem(DEMO_CAPITAL_KEY, String(cap));
      window.localStorage.setItem(DEMO_BIO_KEY, bio);
    } catch {
      // ignore
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setPhotoBusy(true);
    try {
      const compressed = await compressAvatarFile(file);
      setPhotoInput(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore caricamento foto.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSyncMyProfile = async (overridePublic?: boolean) => {
    if (!authUser || !userProfile) {
      onGoToAccount();
      return;
    }
    const targetPublic = typeof overridePublic === 'boolean' ? overridePublic : isPublicProfile;
    setIsPublicProfile(targetPublic);
    setSyncBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const cleanName = displayNameInput.trim().slice(0, 60);
      const nextName = cleanName.length >= 2 ? cleanName : userProfile.displayName;
      const cleanBio = bioInput.trim().slice(0, 220);

      if (onSaveProfile) {
        await onSaveProfile({
          displayName: nextName,
          experienceLevel: userProfile.experienceLevel,
          preferredMarket: userProfile.preferredMarket,
          acceptedEducationalTerms: userProfile.acceptedEducationalTerms,
          photoUrl: photoInput,
          bio: cleanBio,
        });
      }

      handlePersistLocalPrefs(demoCapitalEur, cleanBio);
      const saved = await syncMySocialTraderProfile({
        user: authUser,
        userProfile: {
          ...userProfile,
          displayName: nextName,
          photoUrl: photoInput,
          bio: cleanBio,
        },
        entries: journalEntries,
        demoCapitalEur,
        bio: cleanBio,
        isPublic: targetPublic,
      });
      setMySocialProfile(saved);
      setTraders((prev) => {
        const others = prev.filter((t) => t.uid !== saved.uid);
        return saved.isPublic ? [saved, ...others] : others;
      });
      setFeedback(
        saved.isPublic
          ? lang === 'en'
            ? `Demo profile & photo synced · Score ${saved.tradingScore}/1000 (${saved.scoreTier}).`
            : `Profilo, foto e score sincronizzati · ${saved.tradingScore}/1000 (${saved.scoreTier}).`
          : lang === 'en'
            ? 'Demo profile updated (hidden from public leaderboard).'
            : 'Profilo Demo aggiornato (nascosto dalla classifica pubblica).'
      );
      setProfileSettingsOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore durante sincronizzazione profilo.'
      );
    } finally {
      setSyncBusy(false);
    }
  };

  const handleOpenChatWithTrader = (trader: SocialTraderProfile) => {
    if (!isVerifiedAccount) {
      onGoToAccount();
      return;
    }
    if (authUser && trader.uid === authUser.uid) return;
    setInspectedTrader(null);
    setChatTargetTrader(trader);
    setActiveTab('chat');
  };

  const resolveTraderByUid = useCallback(
    (
      uid: string,
      fallbackName: string,
      fallbackPhoto?: string,
      fallbackScore?: number
    ): SocialTraderProfile => {
      const found = traders.find((t) => t.uid === uid);
      if (found) return found;
      const score = fallbackScore ?? 0;
      return {
        uid,
        displayName: fallbackName,
        experienceLevel: 'Principiante',
        preferredMarket: 'Metalli',
        bio: '',
        photoUrl: fallbackPhoto ?? '',
        demoCapitalEur: 1000,
        tradingScore: score,
        scoreTier: getScoreTier(score),
        winRatePct: 0,
        totalTrades: 0,
        closedTrades: 0,
        netPnlEur: 0,
        roiPct: 0,
        avgRR: 0,
        disciplinePct: 100,
        isPublic: true,
        createdAtIso: '',
        updatedAtIso: '',
      };
    },
    [traders]
  );

  const toggleCommentsSection = (parentId: string) => {
    setExpandedCommentsIds((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) next.delete(parentId);
      else next.add(parentId);
      return next;
    });
  };

  const handleSubmitComment = async (
    parentType: 'trade' | 'community',
    parentId: string
  ) => {
    if (!authUser || !userProfile || !isVerifiedAccount) {
      onGoToAccount();
      return;
    }
    const text = (commentDrafts[parentId] ?? '').trim();
    if (!text) return;

    setCommentBusyId(parentId);
    setErrorMsg('');
    try {
      const created = await addSocialComment({
        user: authUser,
        authorName: userProfile.displayName,
        authorPhotoUrl: userProfile.photoUrl,
        authorScore: myScoreBreakdown.tradingScore,
        parentType,
        parentId,
        text,
      });
      setComments((prev) => [...prev, created]);
      setCommentDrafts((prev) => ({ ...prev, [parentId]: '' }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore invio commento.');
    } finally {
      setCommentBusyId(null);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setErrorMsg('');
    try {
      await deleteSocialComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore eliminazione commento.');
    }
  };

  const handleCreateCommunityPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !userProfile || !isVerifiedAccount) {
      onGoToAccount();
      return;
    }
    if (communityContent.trim().length < 2) return;

    setCommunityPosting(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const created = await createCommunityPost({
        user: authUser,
        authorName: userProfile.displayName,
        authorPhotoUrl: userProfile.photoUrl,
        entries: journalEntries,
        demoCapitalEur,
        topic: communityTopic,
        symbolTag: communitySymbolTag,
        content: communityContent,
      });
      setCommunityPosts((prev) => [created, ...prev]);
      setCommunityContent('');
      setCommunitySymbolTag('');
      setFeedback('Post pubblicato nella bacheca della community.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore pubblicazione post.');
    } finally {
      setCommunityPosting(false);
    }
  };

  const handleDeleteCommunityPost = async (postId: string) => {
    setErrorMsg('');
    try {
      await deleteCommunityPost(postId);
      setCommunityPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore rimozione post.');
    }
  };

  const handleToggleFollow = async (targetUid: string) => {
    if (!authUser || !authUser.emailVerified) {
      onGoToAccount();
      return;
    }
    if (targetUid === authUser.uid) return;
    const currentlyFollowing = followingUids.has(targetUid);
    setFollowBusyUid(targetUid);
    setErrorMsg('');
    try {
      const nextState = await toggleFollowTrader(
        authUser.uid,
        targetUid,
        currentlyFollowing
      );
      setFollowingUids((prev) => {
        const copy = new Set(prev);
        if (nextState) copy.add(targetUid);
        else copy.delete(targetUid);
        return copy;
      });
      setFollowersCountMap((prev) => ({
        ...prev,
        [targetUid]: Math.max(0, (prev[targetUid] ?? 0) + (nextState ? 1 : -1)),
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore aggiornamento follow.');
    } finally {
      setFollowBusyUid(null);
    }
  };

  const handleAssetSelectionInModal = (sym: string) => {
    setNewSymbol(sym);
    const found = assets.find((a) => a.symbol === sym);
    if (found) {
      setNewTimeframe(found.timeframe);
      setNewDirection(found.bias === 'Ribassista' ? 'Ribassista' : 'Rialzista');
      setNewEntryPrice(found.price.toFixed(found.decimals));
      setNewSl(found.invalidationLevel.toFixed(found.decimals));
      setNewTp(found.targetZone.toFixed(found.decimals));
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !userProfile) {
      onGoToAccount();
      return;
    }

    setPublishBusy(true);
    setFeedback('');
    setErrorMsg('');

    try {
      let targetEntry: JournalEntry | undefined;
      let updatedJournalList = journalEntries;

      if (publishMode === 'from_journal') {
        targetEntry = journalEntries.find((item) => item.id === selectedJournalId);
        if (!targetEntry) {
          throw new Error(
            lang === 'en'
              ? 'Select a valid trade from your Demo Journal.'
              : 'Seleziona un’operazione valida dal tuo Demo Journal.'
          );
        }
      } else {
        const asset = assets.find((a) => a.symbol === newSymbol) ?? assets[0];
        if (!asset) throw new Error('Asset non trovato.');
        const ePrice = Math.max(0.00001, Number(newEntryPrice) || asset.price);
        const slPrice = Math.max(0, Number(newSl) || 0);
        const tpPrice = Math.max(0, Number(newTp) || 0);
        const lots = Math.max(0.001, Number(newSize) || 0.1);
        const comparePrice =
          newOutcome === 'Profitto' && tpPrice > 0
            ? tpPrice
            : newOutcome === 'Perdita' && slPrice > 0
              ? slPrice
              : asset.price;

        const fin = calculateTradeFinancials({
          asset,
          direction: newDirection,
          entryPrice: ePrice,
          comparePrice,
          stopLoss: slPrice,
          takeProfit: tpPrice,
          lots,
          assets,
        });

        targetEntry = {
          id: `demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          symbol: asset.symbol,
          market: asset.category,
          timeframe: newTimeframe,
          direction: newDirection,
          entryPrice: ePrice,
          exitPrice: newOutcome === 'In corso' ? 0 : comparePrice,
          stopLoss: slPrice,
          takeProfit: tpPrice,
          sizeUnits: lots,
          pips: fin.pips,
          pnlEur: fin.pnlEur,
          rrAchieved: newOutcome === 'In corso' ? fin.plannedRR : fin.realizedRR,
          outcome: newOutcome,
          emotion: 'Disciplinato',
          notes:
            shareRationale.trim() ||
            (lang === 'en' ? 'Shared demo setup' : 'Setup demo condiviso'),
          dateIso: new Date().toISOString().slice(0, 10),
        };
        onAddJournalEntry(targetEntry);
        updatedJournalList = [targetEntry, ...journalEntries];
      }

      const published = await publishDemoTradePost({
        user: authUser,
        authorName: userProfile.displayName,
        authorPhotoUrl: userProfile.photoUrl,
        entries: updatedJournalList,
        demoCapitalEur,
        entry: targetEntry,
        rationale: shareRationale.trim() || targetEntry.notes,
      });

      // Also sync public trader profile score so leaderboard stays fresh
      const synced = await syncMySocialTraderProfile({
        user: authUser,
        userProfile,
        entries: updatedJournalList,
        demoCapitalEur,
        bio: bioInput,
        isPublic: true,
      });
      setMySocialProfile(synced);
      setIsPublicProfile(true);
      setTraders((prev) => [synced, ...prev.filter((t) => t.uid !== synced.uid)]);
      setPosts((prev) => [published, ...prev.filter((p) => p.id !== published.id)]);
      setPublishModalOpen(false);
      setShareRationale('');
      setActiveTab('feed');
      setFeedback(
        lang === 'en'
          ? `Demo investment on ${published.symbol} published to Social Feed.`
          : `Operazione demo su ${published.symbol} pubblicata nel Feed Social.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore pubblicazione operazione demo.'
      );
    } finally {
      setPublishBusy(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setErrorMsg('');
    try {
      await deleteSocialTradePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Errore eliminazione post.');
    }
  };

  const sortedLeaderboard = useMemo(
    () => sortSocialTraders(traders, leaderboardSort, followersCountMap),
    [traders, leaderboardSort, followersCountMap]
  );

  const filteredPosts = useMemo(() => {
    const base = filterSocialPosts(posts, {
      onlyFollowing: onlyFollowingFeed,
      followingUids,
      market: marketFilter,
      outcome: outcomeFilter,
      searchQuery,
    });
    if (selectedTraderFilterUid) {
      return base.filter((p) => p.authorUid === selectedTraderFilterUid);
    }
    return base;
  }, [
    posts,
    onlyFollowingFeed,
    followingUids,
    marketFilter,
    outcomeFilter,
    searchQuery,
    selectedTraderFilterUid,
  ]);

  const followedTradersList = useMemo(
    () =>
      sortSocialTraders(
        traders.filter((t) => followingUids.has(t.uid)),
        'score',
        followersCountMap
      ),
    [traders, followingUids, followersCountMap]
  );

  const selectedTraderFilterName = useMemo(() => {
    if (!selectedTraderFilterUid) return null;
    return (
      traders.find((t) => t.uid === selectedTraderFilterUid)?.displayName ??
      posts.find((p) => p.authorUid === selectedTraderFilterUid)?.authorName ??
      'Trader'
    );
  }, [selectedTraderFilterUid, traders, posts]);

  return (
    <section
      aria-label={lang === 'en' ? 'Social Demo Trading' : 'Social Trading Conti Demo'}
      className="space-y-6"
    >
      {/* Top Workspace Header */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-6 border border-white/[0.08] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#59F6DB]">
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Demo Accounts Community'
                  : lang === 'es'
                    ? 'Comunidad Cuentas Demo'
                    : 'Community Conti Demo · Zero Denaro Reale'}
              </span>
              <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#A3B4CD]">
                {traders.length} trader · {posts.length} setup
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-[#F1F6FF] tracking-tight">
              {lang === 'en'
                ? 'Social Demo Trading & Score Leaderboard'
                : lang === 'es'
                  ? 'Social Trading Demo y Puntuación'
                  : 'Social Demo Trading & Punteggio Trader'}
            </h2>
            <p className="text-xs text-[#A3B4CD] max-w-2xl leading-relaxed">
              {lang === 'en'
                ? 'Follow verified demo traders, track live demo setups with real quotes, compare objective Trading Scores (0–1000), and copy ideas straight to your Demo Journal or R:R Calculator.'
                : 'Segui i profili simulati degli altri trader, confronta le loro operazioni demo sui dati indicativi di mercato, valuta il Punteggio Disciplina (0–1000) e copia i setup nel tuo Journal o Calcolatore.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void refreshCommunity()}
              disabled={loading}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB]/60 text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#59F6DB] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{lang === 'en' ? 'Refresh' : 'Aggiorna'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isVerifiedAccount) {
                  onGoToAccount();
                  return;
                }
                setPublishMode(journalEntries.length > 0 ? 'from_journal' : 'new_trade');
                setSelectedJournalId(journalEntries[0]?.id ?? '');
                setShareRationale('');
                setPublishModalOpen(true);
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {lang === 'en'
                  ? 'Share Demo Trade'
                  : 'Condividi Investimento Demo'}
              </span>
            </button>
          </div>
        </div>

        {/* My Demo Trading Score Strip (computed from real JournalEntry[]) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 rounded-xl bg-[#080E1B] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium text-[#A3B4CD]">
                  {lang === 'en' ? 'Your Demo Trading Score' : 'Il Tuo Punteggio Trading Demo'}
                </div>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span
                    data-testid="my-trading-score"
                    className="text-3xl font-mono font-bold tabular-nums text-[#59F6DB]"
                  >
                    {myScoreBreakdown.tradingScore}
                  </span>
                  <span className="text-xs font-mono text-[#A3B4CD]">/ 1000</span>
                  <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                  <span className="text-xs font-semibold text-[#F1F6FF]">
                    {myScoreBreakdown.tier}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProfileSettingsOpen((v) => !v)}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-[#59F6DB] text-[11px] font-semibold text-[#59F6DB] whitespace-nowrap shrink-0"
              >
                {profileSettingsOpen
                  ? lang === 'en'
                    ? 'Close'
                    : 'Chiudi'
                  : lang === 'en'
                    ? 'Demo Settings'
                    : 'Imposta Conto Demo'}
              </button>
            </div>

            {/* 4 Sub-score Bars (0..250 each) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
              {[
                {
                  label: 'Win Rate',
                  val: myScoreBreakdown.winRateScore,
                  hint: `${myScoreBreakdown.winRatePct}%`,
                },
                {
                  label: 'R:R & PF',
                  val: myScoreBreakdown.expectancyScore,
                  hint: `${myScoreBreakdown.avgRR}R`,
                },
                {
                  label: 'Disciplina',
                  val: myScoreBreakdown.disciplineScore,
                  hint: `${myScoreBreakdown.disciplinePct}%`,
                },
                {
                  label: 'ROI & Costanza',
                  val: myScoreBreakdown.roiAndConsistencyScore,
                  hint: `${myScoreBreakdown.roiPct >= 0 ? '+' : ''}${myScoreBreakdown.roiPct}%`,
                },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg bg-[#060B15] border border-white/[0.06] px-2.5 py-2 space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px] text-[#A3B4CD]">
                    <span className="truncate">{metric.label}</span>
                    <span className="text-[#F1F6FF]">{metric.hint}</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#59F6DB]"
                      style={{ width: `${Math.min(100, (metric.val / 250) * 100)}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-[#59F6DB]">
                    {metric.val}/250 pt
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right KPIs + Profile Sync Action */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">Capitale Demo</div>
              <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#F1F6FF]">
                {demoCapitalEur.toFixed(0)} €
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#A3B4CD] mt-0.5">
                {myScoreBreakdown.totalTrades} op. ({myScoreBreakdown.openTrades} live)
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">P&amp;L Demo Netto</div>
              <div
                className={`mt-1 text-lg font-mono font-bold tabular-nums ${
                  myScoreBreakdown.netPnlEur >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                }`}
              >
                {myScoreBreakdown.netPnlEur >= 0 ? '+' : ''}
                {myScoreBreakdown.netPnlEur.toFixed(2)} €
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#A3B4CD] mt-0.5">
                ROI {myScoreBreakdown.roiPct >= 0 ? '+' : ''}
                {myScoreBreakdown.roiPct}%
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5">
              <div className="text-[11px] text-[#A3B4CD]">Rete Seguiti</div>
              <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#59F6DB]">
                {followingUids.size}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#A3B4CD] mt-0.5">
                {authUser ? followersCountMap[authUser.uid] ?? 0 : 0} follower
              </div>
            </div>

            <div className="rounded-xl bg-[#080E1B] border border-white/[0.08] p-3.5 flex flex-col justify-between gap-2">
              <div className="text-[11px] text-[#A3B4CD]">
                {mySocialProfile?.isPublic
                  ? 'Pubblicato in Classifica'
                  : isVerifiedAccount
                    ? 'Non ancora pubblicato'
                    : 'Account richiesto'}
              </div>
              {isVerifiedAccount ? (
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void handleSyncMyProfile(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] whitespace-nowrap transition-colors disabled:opacity-50"
                >
                  {syncBusy
                    ? 'Salvataggio...'
                    : mySocialProfile
                      ? 'Aggiorna Classifica'
                      : 'Entra in Classifica'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToAccount}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg gold-metallic-btn text-xs font-bold whitespace-nowrap"
                >
                  Accedi / Completa Profilo
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Adaptive Auto-Bot Coming Soon Callout */}
        <div className="rounded-xl bg-gradient-to-r from-[#59F6DB]/15 via-[#59F6DB]/5 to-[#080E1B] border border-white/[0.12] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[#59F6DB] shrink-0">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-[#59F6DB]">
                {lang === 'en'
                  ? 'Adaptive Automated Bot Coming Soon for Every Registered Account'
                  : 'Bot Automatico Adattivo in Arrivo a Breve per Tutti gli Iscritti'}
              </div>
              <p className="text-[11px] text-[#A3B4CD] leading-relaxed">
                {lang === 'en'
                  ? 'We are developing a quantitative educational simulator that tests rule-based strategies across trend, breakout, and mean-reversion regimes to study risk management. It will be available for educational testing to registered users.'
                  : 'Stiamo sviluppando un simulatore quantitativo che adatta le decisioni didattiche alle diverse condizioni di mercato (Trend, Breakout, Mean-Reversion, Range) per studiare la gestione del rischio e la disciplina. Sarà accessibile a scopo formativo per tutti gli iscritti.'}
              </p>
            </div>
          </div>
        </div>

        {/* Expandable Demo Account Settings Drawer (Photo, Name, Bio, Capital) */}
        {profileSettingsOpen && (
          <div className="rounded-xl bg-[#080E1B] border border-white/[0.12] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  Modifica Profilo Pubblico, Foto e Conto Demo
                </h3>
                <p className="text-xs text-[#A3B4CD]">
                  Nessun dato privato (email) viene mai mostrato: solo foto, nickname, mercato, bio e punteggio demo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPublicProfile((v) => !v)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isPublicProfile
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#4ADE80]'
                    : 'bg-[#0E1728] border-white/15 text-[#A3B4CD]'
                }`}
              >
                {isPublicProfile ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isPublicProfile ? 'Visibile in Classifica' : 'Profilo Nascosto'}
                </span>
              </button>
            </div>

            {/* Avatar uploader row */}
            <div className="rounded-xl bg-[#060B15] border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <TraderAvatar
                name={displayNameInput || userProfile?.displayName || 'Trader'}
                photoUrl={photoInput}
                size="lg"
              />
              <div className="flex-1 space-y-1.5">
                <div className="text-xs font-semibold text-[#F1F6FF]">
                  Foto Profilo Community &amp; Chat
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[34px] px-3 py-1 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/40 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{photoBusy ? 'Compressione...' : photoInput ? 'Cambia Foto' : 'Carica Foto'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/*"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="sr-only"
                    />
                  </label>
                  {photoInput && (
                    <button
                      type="button"
                      onClick={() => setPhotoInput('')}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0E1728] border border-white/15 hover:border-[#EF4444]/40 text-xs text-[#A3B4CD] hover:text-[#FF8AA3] inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'en' ? 'Remove' : lang === 'es' ? 'Quitar' : 'Rimuovi'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[#A3B4CD] mb-1 font-medium">
                  {lang === 'en'
                    ? 'Public Nickname'
                    : lang === 'es'
                      ? 'Apodo Público'
                      : 'Nickname Pubblico'}
                </label>
                <input
                  type="text"
                  minLength={2}
                  maxLength={60}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
              <div>
                <label className="block text-[#A3B4CD] mb-1 font-medium">
                  {lang === 'en'
                    ? 'Demo Account Capital (€)'
                    : lang === 'es'
                      ? 'Capital Cuenta Demo (€)'
                      : 'Capitale Conto Demo (€)'}
                </label>
                <input
                  type="number"
                  min={10}
                  max={10000000}
                  step={10}
                  value={demoCapitalEur}
                  onChange={(e) => setDemoCapitalEur(Math.max(10, Number(e.target.value) || 1000))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[#A3B4CD] mb-1 font-medium">
                  {lang === 'en'
                    ? 'Bio / Trading Approach (max 220 chars)'
                    : lang === 'es'
                      ? 'Bio / Enfoque Estratégico (máx 220 car.)'
                      : 'Bio / Approccio Strategico (max 220 caratteri)'}
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'e.g. Intraday Gold & London FX, fixed 1% risk per trade.'
                      : lang === 'es'
                        ? 'Ej. Intradía en Oro y Forex Londres, riesgo fijo 1% por operación.'
                        : 'Es. Intraday su Oro e Forex sessione Londra, rischio fisso 1% per trade.'
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#060B15] border border-white/[0.08] text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleSyncMyProfile()}
                disabled={syncBusy || !isVerifiedAccount}
                className="min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold whitespace-nowrap disabled:opacity-50"
              >
                {syncBusy
                  ? lang === 'en'
                    ? 'Syncing...'
                    : lang === 'es'
                      ? 'Sincronizando...'
                      : 'Sincronizzazione...'
                  : lang === 'en'
                    ? 'Save Profile, Photo & Score'
                    : lang === 'es'
                      ? 'Guardar Perfil, Foto y Score'
                      : 'Salva Profilo, Foto e Score'}
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div className="rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 px-4 py-2.5 text-xs text-[#57EDC4]">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-2.5 text-xs text-[#FF8AA3]"
          >
            {errorMsg}
          </div>
        )}
      </div>

      {/* Workspace Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#080E1B] p-1.5 border border-white/[0.08] w-full sm:w-auto"
          role="tablist"
        >
          {(
            [
              {
                id: 'feed',
                label:
                  lang === 'en'
                    ? `Demo Trades (${posts.length})`
                    : lang === 'es'
                      ? `Trades Demo (${posts.length})`
                      : `Investimenti Demo (${posts.length})`,
                icon: Share2,
              },
              {
                id: 'community',
                label:
                  lang === 'en'
                    ? `Community Board (${communityPosts.length})`
                    : lang === 'es'
                      ? `Muro Social (${communityPosts.length})`
                      : `Bacheca Social (${communityPosts.length})`,
                icon: MessageCircle,
              },
              {
                id: 'chat',
                label:
                  lang === 'en'
                    ? 'Private Chat'
                    : lang === 'es'
                      ? 'Chat Privado'
                      : 'Chat Privata',
                icon: MessageSquare,
              },
              {
                id: 'leaderboard',
                label:
                  lang === 'en'
                    ? `Leaderboard (${traders.length})`
                    : lang === 'es'
                      ? `Ranking (${traders.length})`
                      : `Classifica (${traders.length})`,
                icon: Award,
              },
              {
                id: 'following',
                label:
                  lang === 'en'
                    ? `Following (${followedTradersList.length})`
                    : lang === 'es'
                      ? `Siguiendo (${followedTradersList.length})`
                      : `Seguiti (${followedTradersList.length})`,
                icon: Users,
              },
            ] as Array<{ id: SocialTab; label: string; icon: typeof Share2 }>
          ).map((tabItem) => {
            const TabIcon = tabItem.icon;
            return (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tabItem.id}
                onClick={() => setActiveTab(tabItem.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === tabItem.id
                    ? 'gold-metallic-btn font-semibold'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        {selectedTraderFilterUid && activeTab === 'feed' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#A3B4CD]">
              {lang === 'en'
                ? 'Trader filter:'
                : lang === 'es'
                  ? 'Filtro trader:'
                  : 'Filtro trader:'}{' '}
              <strong className="text-[#59F6DB]">{selectedTraderFilterName}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSelectedTraderFilterUid(null)}
              className="px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.12] text-[#F1F6FF] hover:border-[#59F6DB] inline-flex items-center gap-1"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>
                {lang === 'en' ? 'Show All' : lang === 'es' ? 'Mostrar Todos' : 'Mostra Tutti'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: LIVE DEMO INVESTMENTS FEED */}
      {activeTab === 'feed' && (
        <div className="space-y-4">
          {/* Filters Toolbar */}
          <div className="obsidian-panel rounded-xl p-3.5 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg bg-[#080E1B] p-0.5 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setOnlyFollowingFeed(false)}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    !onlyFollowingFeed
                      ? 'gold-metallic-btn font-semibold'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {lang === 'en' ? `All (${posts.length})` : lang === 'es' ? `Todos (${posts.length})` : `Tutti (${posts.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyFollowingFeed(true)}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    onlyFollowingFeed
                      ? 'gold-metallic-btn font-semibold'
                      : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {lang === 'en'
                    ? `Following (${followingUids.size})`
                    : lang === 'es'
                      ? `Siguiendo (${followingUids.size})`
                      : `Solo Seguiti (${followingUids.size})`}
                </button>
              </div>

              <select
                value={marketFilter}
                onChange={(e) => setMarketFilter(e.target.value as AssetClass | 'Tutti')}
                aria-label={
                  lang === 'en'
                    ? 'Filter market'
                    : lang === 'es'
                      ? 'Filtrar mercado'
                      : 'Filtra mercato'
                }
                className="min-h-[36px] px-3 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF]"
              >
                {MARKETS.map((m) => (
                  <option key={m} value={m}>
                    {m === 'Tutti'
                      ? lang === 'en'
                        ? 'All Markets'
                        : lang === 'es'
                          ? 'Todos los Mercados'
                          : 'Tutti i Mercati'
                      : tMarket(m, lang)}
                  </option>
                ))}
              </select>

              <select
                value={outcomeFilter}
                onChange={(e) =>
                  setOutcomeFilter(e.target.value as SocialTradePost['outcome'] | 'Tutti')
                }
                aria-label={
                  lang === 'en'
                    ? 'Filter outcome'
                    : lang === 'es'
                      ? 'Filtrar resultado'
                      : 'Filtra esito'
                }
                className="min-h-[36px] px-3 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF]"
              >
                <option value="Tutti">
                  {lang === 'en' ? 'All Outcomes' : lang === 'es' ? 'Todos' : 'Tutti gli Esiti'}
                </option>
                <option value="In corso">
                  {lang === 'en' ? 'Open (Live)' : lang === 'es' ? 'Abiertas (Live)' : 'In corso (Live)'}
                </option>
                <option value="Profitto">
                  {lang === 'en' ? 'Closed in Profit' : lang === 'es' ? 'Cerradas en Ganancia' : 'Chiusi in Profitto'}
                </option>
                <option value="Perdita">
                  {lang === 'en' ? 'Closed in Loss' : lang === 'es' ? 'Cerradas en Pérdida' : 'Chiusi in Perdita'}
                </option>
              </select>
            </div>

            <div className="relative min-w-[210px] flex-1 sm:flex-initial">
              <Search
                className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search asset, trader or notes...'
                    : lang === 'es'
                      ? 'Buscar activo, trader o notas...'
                      : 'Cerca asset, trader o note...'
                }
                className="w-full min-h-[36px] pl-9 pr-3 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] placeholder-[#8EA2BF]/70 focus:outline-none focus:border-[#59F6DB]"
              />
            </div>
          </div>

          {loading ? (
            <div className="obsidian-panel rounded-xl p-8 text-center text-xs text-[#A3B4CD]">
              {lang === 'en'
                ? 'Loading community demo trades...'
                : lang === 'es'
                  ? 'Cargando operaciones demo de la comunidad...'
                  : 'Caricamento investimenti demo della community...'}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="obsidian-panel rounded-xl p-10 text-center space-y-3 border border-white/[0.08]">
              <Share2 className="h-8 w-8 text-[#59F6DB]/50 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  {onlyFollowingFeed
                    ? 'Nessuna operazione dai trader che segui'
                    : 'Nessuna operazione demo trovata'}
                </h3>
                <p className="text-xs text-[#A3B4CD] max-w-md mx-auto">
                  {onlyFollowingFeed
                    ? 'Vai nella scheda Classifica Punteggio e clicca "Segui" sui profili demo per vedere qui i loro setup pubblicati.'
                    : 'Pubblica la tua prima operazione dal tuo Trading Journal demo oppure crea un nuovo setup da condividere con la community.'}
                </p>
              </div>
              <div className="pt-1 flex flex-wrap justify-center gap-2">
                {onlyFollowingFeed ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('leaderboard')}
                    className="min-h-[38px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold whitespace-nowrap"
                  >
                    Esplora Classifica Trader
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isVerifiedAccount) {
                        onGoToAccount();
                        return;
                      }
                      setPublishModalOpen(true);
                    }}
                    className="min-h-[38px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold whitespace-nowrap"
                  >
                    + Pubblica il Primo Setup Demo
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredPosts.map((post) => {
                const matchedAsset = assets.find((a) => a.symbol === post.symbol);
                const dec = matchedAsset?.decimals ?? 2;
                const isOpen = post.outcome === 'In corso';
                const isMine = authUser?.uid === post.authorUid;
                const isFollowingAuthor = followingUids.has(post.authorUid);

                const liveEval = matchedAsset
                  ? evaluateLiveSlTpStatus({
                      entry: {
                        symbol: post.symbol,
                        market: post.market,
                        direction: post.direction,
                        entryPrice: post.entryPrice,
                        stopLoss: post.stopLoss,
                        takeProfit: post.takeProfit,
                        sizeUnits: post.sizeUnits,
                      },
                      asset: matchedAsset,
                      assets,
                    })
                  : null;

                const displayPips =
                  isOpen && liveEval ? liveEval.floatingPips : post.pips;
                const displayPnl =
                  isOpen && liveEval ? liveEval.floatingPnlEur : post.pnlEur;
                const displayRR =
                  isOpen && liveEval ? liveEval.floatingRR : post.rrAchieved;

                return (
                  <article
                    key={post.id}
                    className="obsidian-panel rounded-xl p-4 sm:p-5 border border-white/[0.08] space-y-3"
                  >
                    {/* Post Author + Asset Header */}
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#59F6DB]/10">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedTrader(
                              resolveTraderByUid(
                                post.authorUid,
                                post.authorName,
                                post.authorPhotoUrl,
                                post.authorScore
                              )
                            )
                          }
                          className="inline-flex items-center gap-2 text-left group"
                        >
                          <TraderAvatar
                            name={post.authorName}
                            photoUrl={post.authorPhotoUrl}
                            size="sm"
                          />
                          <span className="font-semibold text-[#F1F6FF] group-hover:text-[#59F6DB] transition-colors">
                            {post.authorName}
                          </span>
                        </button>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#59F6DB]">
                          Score {post.authorScore}/1000
                        </span>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span className="text-[#A3B4CD]">{post.authorTier}</span>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span className="font-mono text-[#A3B4CD]">
                          {formatDateLabel(post.createdAtIso, lang)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenChatWithTrader(
                                  resolveTraderByUid(
                                    post.authorUid,
                                    post.authorName,
                                    post.authorPhotoUrl,
                                    post.authorScore
                                  )
                                )
                              }
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs font-medium text-[#59F6DB] hover:border-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Messaggio</span>
                            </button>
                            <button
                              type="button"
                              disabled={followBusyUid === post.authorUid}
                              onClick={() => void handleToggleFollow(post.authorUid)}
                              className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                isFollowingAuthor
                                  ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                                  : 'bg-[#080E1B] border-white/[0.08] text-[#F1F6FF] hover:border-[#59F6DB]'
                              }`}
                            >
                              {isFollowingAuthor ? (
                                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{isFollowingAuthor ? 'Seguito' : 'Segui Trader'}</span>
                            </button>
                          </>
                        )}
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post.id)}
                            aria-label="Rimuovi post social"
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/10 text-xs text-[#A3B4CD] hover:text-[#EF4444] hover:border-[#EF4444]/40 inline-flex items-center gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Rimuovi</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Trade Summary Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-bold text-[#F1F6FF]">
                          {post.symbol}
                        </span>
                        <span className="font-mono text-xs text-[#59F6DB]">
                          {post.timeframe}
                        </span>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-semibold ${
                            post.direction === 'Rialzista'
                              ? 'text-[#4ADE80]'
                              : 'text-[#FF8AA3]'
                          }`}
                        >
                          {post.direction === 'Rialzista' ? (
                            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{post.direction}</span>
                        </span>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            isOpen
                              ? 'text-[#59F6DB]'
                              : post.outcome === 'Profitto'
                                ? 'text-[#4ADE80]'
                                : 'text-[#FF8AA3]'
                          }`}
                        >
                          {post.outcome === 'In corso' ? 'In corso (Live)' : post.outcome}
                        </span>
                        <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                        <span className="text-xs font-mono text-[#A3B4CD] tabular-nums">
                          {post.sizeUnits} lotti · {post.emotion}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 font-mono tabular-nums">
                        <div className="text-right">
                          <div className="text-[10px] text-[#A3B4CD] uppercase">
                            {isOpen ? 'Pips Live' : 'Pips'}
                          </div>
                          <div
                            className={`text-sm font-bold ${
                              displayPips >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                            }`}
                          >
                            {displayPips >= 0 ? '+' : ''}
                            {displayPips.toFixed(1)} p
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] text-[#A3B4CD] uppercase">
                            {isOpen ? 'Floating Demo' : 'P&L Demo'}
                          </div>
                          <div
                            className={`text-sm font-bold ${
                              displayPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'
                            }`}
                          >
                            {displayPnl >= 0 ? '+' : ''}
                            {displayPnl.toFixed(2)} €{' '}
                            <span className="text-[11px] text-[#A3B4CD] font-normal">
                              ({displayRR >= 0 ? '+' : ''}
                              {displayRR.toFixed(2)}R)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Price Levels */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                      <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                        <span className="text-[10px] text-[#A3B4CD] block">INGRESSO</span>
                        <span className="text-[#F1F6FF] font-semibold">
                          {post.entryPrice.toFixed(dec)}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-[#EF4444]/20">
                        <span className="text-[10px] text-[#FF8AA3] block">STOP LOSS</span>
                        <span className="text-[#FF8AA3] font-semibold">
                          {post.stopLoss > 0 ? post.stopLoss.toFixed(dec) : '—'}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-[#22C55E]/20">
                        <span className="text-[10px] text-[#4ADE80] block">TAKE PROFIT</span>
                        <span className="text-[#4ADE80] font-semibold">
                          {post.takeProfit > 0 ? post.takeProfit.toFixed(dec) : '—'}
                        </span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08]">
                        <span className="text-[10px] text-[#59F6DB] block">
                          {isOpen ? 'LIVE QUOTE' : 'USCITA'}
                        </span>
                        <span className="text-[#59F6DB] font-semibold">
                          {isOpen && matchedAsset
                            ? matchedAsset.price.toFixed(dec)
                            : post.exitPrice > 0
                              ? post.exitPrice.toFixed(dec)
                              : '—'}
                        </span>
                      </div>
                    </div>

                    {/* Live Progress Bar for Active Demo Trades */}
                    {isOpen && liveEval && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#A3B4CD] tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Activity className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                            <span>
                              Live {post.symbol}:{' '}
                              <strong className="text-[#F1F6FF]">
                                {liveEval.livePrice.toFixed(dec)}
                              </strong>
                            </span>
                          </span>
                          <span>
                            SL {liveEval.distanceToSlPips.toFixed(1)}p / TP{' '}
                            {liveEval.distanceToTpPips.toFixed(1)}p
                          </span>
                        </div>
                        <div className="relative h-2 w-full rounded-full bg-[#12141E] overflow-hidden border border-white/10">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${liveEval.progressPct}%`,
                              background:
                                liveEval.progressPct >= liveEval.entryMarkerPct
                                  ? 'linear-gradient(90deg, #59F6DB 0%, #22C55E 100%)'
                                  : 'linear-gradient(90deg, #EF4444 0%, #59F6DB 100%)',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Rationale & Copy Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                      <p className="text-xs text-[#A3B4CD] leading-relaxed">
                        {post.rationale || '—'}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {matchedAsset && (
                          <button
                            type="button"
                            onClick={() => onSimulateInCalculator(matchedAsset)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs font-medium text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Simula R:R</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onCopySetupToJournal({
                              symbol: post.symbol,
                              market: post.market,
                              timeframe: post.timeframe,
                              direction: post.direction,
                              entryPrice: post.entryPrice,
                              stopLoss: post.stopLoss,
                              takeProfit: post.takeProfit,
                              exitPrice: post.exitPrice || post.takeProfit || post.entryPrice,
                              notes: `Copiato da ${post.authorName} (Demo): ${post.rationale}`.slice(
                                0,
                                280
                              ),
                            })
                          }
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#59F6DB]/15 hover:bg-[#59F6DB]/25 border border-[#59F6DB]/40 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {lang === 'en'
                              ? 'Copy to Demo Journal'
                              : lang === 'es'
                                ? 'Copiar al Diario Demo'
                                : 'Copia in Demo Journal'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCommentsSection(post.id)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs font-medium text-[#F1F6FF] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                          <span>
                            {lang === 'en'
                              ? 'Comments'
                              : lang === 'es'
                                ? 'Comentarios'
                                : 'Commenti'}{' '}
                            ({comments.filter((c) => c.parentId === post.id).length})
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Expandable Inline Comments Drawer */}
                    {expandedCommentsIds.has(post.id) && (
                      <div className="pt-3 mt-1 border-t border-[#59F6DB]/10 space-y-2.5">
                        {comments
                          .filter((c) => c.parentId === post.id)
                          .map((cmt) => (
                            <div
                              key={cmt.id}
                              className="rounded-xl bg-[#080E1B] border border-white/[0.06] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                <TraderAvatar
                                  name={cmt.authorName}
                                  photoUrl={cmt.authorPhotoUrl}
                                  size="xs"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-semibold text-[#59F6DB]">
                                      {cmt.authorName}
                                    </span>
                                    <span className="font-mono text-[#A3B4CD]">
                                      · {cmt.authorScore} pt · {formatDateLabel(cmt.createdAtIso, lang)}
                                    </span>
                                  </div>
                                  <p className="text-[#E5E5E0] mt-0.5 break-words">{cmt.text}</p>
                                </div>
                              </div>
                              {authUser?.uid === cmt.authorUid && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(cmt.id)}
                                  aria-label={
                                    lang === 'en'
                                      ? 'Delete comment'
                                      : lang === 'es'
                                        ? 'Eliminar comentario'
                                        : 'Elimina commento'
                                  }
                                  className="text-[#A3B4CD] hover:text-[#EF4444] p-1 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={360}
                            value={commentDrafts[post.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              isVerifiedAccount
                                ? lang === 'en'
                                  ? 'Write a comment on this demo setup...'
                                  : lang === 'es'
                                    ? 'Escribe un comentario...'
                                    : 'Scrivi un commento su questo setup demo...'
                                : lang === 'en'
                                  ? 'Sign in to comment...'
                                  : lang === 'es'
                                    ? 'Inicia sesión para comentar...'
                                    : 'Accedi per commentare...'
                            }
                            className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                          />
                          <button
                            type="button"
                            disabled={commentBusyId === post.id}
                            onClick={() => void handleSubmitComment('trade', post.id)}
                            className="min-h-[36px] px-3 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {lang === 'en' ? 'Send' : lang === 'es' ? 'Enviar' : 'Invia'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OPEN COMMUNITY SOCIAL FEED & DISCUSSIONS */}
      {activeTab === 'community' && (
        <div className="space-y-4">
          {/* Composer Form */}
          <form
            onSubmit={(e) => void handleCreateCommunityPost(e)}
            className="obsidian-panel rounded-xl p-4 sm:p-5 border border-white/[0.08] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {userProfile && (
                  <TraderAvatar
                    name={userProfile.displayName}
                    photoUrl={userProfile.photoUrl}
                    size="sm"
                  />
                )}
                <div>
                  <h3 className="text-sm font-bold text-[#F1F6FF]">
                    {lang === 'en'
                      ? 'Community Board · Post to Traders'
                      : lang === 'es'
                        ? 'Muro Comunidad · Escribe a Traders'
                        : 'Bacheca Community · Scrivi ai Trader'}
                  </h3>
                  <p className="text-[11px] text-[#A3B4CD]">
                    {lang === 'en'
                      ? 'Share market analysis, mindset notes, questions, or demo trade ideas.'
                      : lang === 'es'
                        ? 'Comparte análisis, psicología, dudas o ideas para cuentas demo.'
                        : 'Condividi analisi di mercato, psicologia operativa, domande o idee per conti demo.'}
                  </p>
                </div>
              </div>
              {!isVerifiedAccount && (
                <button
                  type="button"
                  onClick={onGoToAccount}
                  className="min-h-[34px] px-3 py-1 rounded-lg gold-metallic-btn text-xs font-bold shrink-0"
                >
                  {lang === 'en'
                    ? 'Sign in to Post'
                    : lang === 'es'
                      ? 'Inicia sesión para escribir'
                      : 'Accedi per Scrivere'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[#A3B4CD] mb-1">
                  {lang === 'en' ? 'Category' : lang === 'es' ? 'Categoría' : 'Categoria'}
                </label>
                <select
                  value={communityTopic}
                  onChange={(e) => setCommunityTopic(e.target.value as CommunityPostTopic)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                >
                  {COMMUNITY_TOPICS.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#A3B4CD] mb-1">
                  {lang === 'en'
                    ? 'Asset / Tag (Optional)'
                    : lang === 'es'
                      ? 'Activo / Etiqueta (Opcional)'
                      : 'Asset / Tag (Opzionale)'}
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={communitySymbolTag}
                  onChange={(e) => setCommunitySymbolTag(e.target.value.toUpperCase())}
                  placeholder={
                    lang === 'en'
                      ? 'e.g. XAUUSD, EURUSD, BTCUSD...'
                      : lang === 'es'
                        ? 'Ej. XAUUSD, EURUSD, BTCUSD...'
                        : 'Es. XAUUSD, EURUSD, BTCUSD...'
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>
            </div>

            <textarea
              rows={3}
              maxLength={600}
              value={communityContent}
              onChange={(e) => setCommunityContent(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Write an analysis, question, or update for other traders...'
                  : lang === 'es'
                    ? 'Escribe un análisis, pregunta o actualización...'
                    : "Scrivi un'analisi, una domanda o un aggiornamento per gli altri trader..."
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB] resize-none"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#A3B4CD]">
                {communityContent.length}/600
              </span>
              <button
                type="submit"
                disabled={communityPosting || communityContent.trim().length < 2}
                className="min-h-[38px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {communityPosting
                    ? lang === 'en'
                      ? 'Publishing...'
                      : lang === 'es'
                        ? 'Publicando...'
                        : 'Pubblicazione...'
                    : lang === 'en'
                      ? 'Publish Post'
                      : lang === 'es'
                        ? 'Publicar Mensaje'
                        : 'Pubblica Messaggio'}
                </span>
              </button>
            </div>
          </form>

          {/* Community Topic Filter + Search */}
          <div className="obsidian-panel rounded-xl p-3.5 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['Tutti', ...COMMUNITY_TOPICS] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setCommunityTopicFilter(tp)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    communityTopicFilter === tp
                      ? 'gold-metallic-btn font-semibold'
                      : 'bg-[#080E1B] border border-white/[0.08] text-[#A3B4CD] hover:text-[#F1F6FF]'
                  }`}
                >
                  {tp === 'Tutti'
                    ? lang === 'en'
                      ? 'All'
                      : lang === 'es'
                        ? 'Todos'
                        : 'Tutti'
                    : tp}
                </button>
              ))}
            </div>
            <div className="relative min-w-[210px] flex-1 sm:flex-initial">
              <Search
                className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={communitySearch}
                onChange={(e) => setCommunitySearch(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search posts or assets...'
                    : lang === 'es'
                      ? 'Buscar posts o activos...'
                      : 'Cerca post o asset...'
                }
                className="w-full min-h-[36px] pl-9 pr-3 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
              />
            </div>
          </div>

          {/* Community Posts Feed */}
          {(() => {
            const visibleCommunityPosts = communityPosts.filter((p) => {
              if (communityTopicFilter !== 'Tutti' && p.topic !== communityTopicFilter) {
                return false;
              }
              const q = communitySearch.trim().toLowerCase();
              if (!q) return true;
              return (
                p.content.toLowerCase().includes(q) ||
                p.authorName.toLowerCase().includes(q) ||
                p.symbolTag.toLowerCase().includes(q)
              );
            });

            if (visibleCommunityPosts.length === 0) {
              return (
                <div className="obsidian-panel rounded-xl p-10 text-center space-y-2 border border-white/[0.08]">
                  <MessageCircle className="h-8 w-8 text-[#59F6DB]/45 mx-auto" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#F1F6FF]">
                    Nessun messaggio nella bacheca ancora
                  </h3>
                  <p className="text-xs text-[#A3B4CD] max-w-md mx-auto">
                    Scrivi per primo un’analisi, una domanda o un aggiornamento operativo per avviare il confronto con gli altri trader demo.
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {visibleCommunityPosts.map((cpost) => {
                  const isMine = authUser?.uid === cpost.authorUid;
                  const postComments = comments.filter((c) => c.parentId === cpost.id);
                  const isExpanded = expandedCommentsIds.has(cpost.id);
                  const isFollowingAuthor = followingUids.has(cpost.authorUid);

                  return (
                    <article
                      key={cpost.id}
                      className="obsidian-panel rounded-xl p-4 sm:p-5 border border-white/[0.08] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-[#59F6DB]/10">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedTrader(
                                resolveTraderByUid(
                                  cpost.authorUid,
                                  cpost.authorName,
                                  cpost.authorPhotoUrl,
                                  cpost.authorScore
                                )
                              )
                            }
                            className="inline-flex items-center gap-2 group"
                          >
                            <TraderAvatar
                              name={cpost.authorName}
                              photoUrl={cpost.authorPhotoUrl}
                              size="sm"
                            />
                            <span className="font-semibold text-[#F1F6FF] group-hover:text-[#59F6DB]">
                              {cpost.authorName}
                            </span>
                          </button>
                          <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                          <span className="font-mono text-[#59F6DB]">
                            {cpost.topic}
                          </span>
                          {cpost.symbolTag && (
                            <>
                              <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-[#F1F6FF]">
                                {cpost.symbolTag}
                              </span>
                            </>
                          )}
                          <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
                          <span className="font-mono text-[#A3B4CD]">
                            {formatDateLabel(cpost.createdAtIso, lang)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!isMine && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenChatWithTrader(
                                    resolveTraderByUid(
                                      cpost.authorUid,
                                      cpost.authorName,
                                      cpost.authorPhotoUrl,
                                      cpost.authorScore
                                    )
                                  )
                                }
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-[11px] font-medium text-[#59F6DB] inline-flex items-center gap-1"
                              >
                                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                                <span>Chat</span>
                              </button>
                              <button
                                type="button"
                                disabled={followBusyUid === cpost.authorUid}
                                onClick={() => void handleToggleFollow(cpost.authorUid)}
                                className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                  isFollowingAuthor
                                    ? 'bg-[#59F6DB]/15 border-[#59F6DB]/50 text-[#59F6DB]'
                                    : 'bg-[#080E1B] border-white/[0.08] text-[#F1F6FF]'
                                }`}
                              >
                                {isFollowingAuthor ? 'Seguito' : 'Segui'}
                              </button>
                            </>
                          )}
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCommunityPost(cpost.id)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#080E1B] border border-white/10 text-[11px] text-[#A3B4CD] hover:text-[#EF4444]"
                            >
                              Elimina
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-[#E5E5E0] whitespace-pre-wrap leading-relaxed">
                        {cpost.content}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => toggleCommentsSection(cpost.id)}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.08] hover:border-[#59F6DB] text-xs text-[#59F6DB] inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Risposte ({postComments.length})</span>
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="pt-3 border-t border-[#59F6DB]/10 space-y-2.5">
                          {postComments.map((cmt) => (
                            <div
                              key={cmt.id}
                              className="rounded-xl bg-[#080E1B] border border-white/[0.06] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                            >
                              <div className="flex items-start gap-2 min-w-0">
                                <TraderAvatar
                                  name={cmt.authorName}
                                  photoUrl={cmt.authorPhotoUrl}
                                  size="xs"
                                />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-semibold text-[#59F6DB]">
                                      {cmt.authorName}
                                    </span>
                                    <span className="font-mono text-[#A3B4CD]">
                                      · {formatDateLabel(cmt.createdAtIso, lang)}
                                    </span>
                                  </div>
                                  <p className="text-[#E5E5E0] mt-0.5 break-words">{cmt.text}</p>
                                </div>
                              </div>
                              {authUser?.uid === cmt.authorUid && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(cmt.id)}
                                  className="text-[#A3B4CD] hover:text-[#EF4444] p-1 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}

                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={360}
                              value={commentDrafts[cpost.id] ?? ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [cpost.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                isVerifiedAccount
                                  ? 'Rispondi a questo post...'
                                  : 'Accedi per rispondere...'
                              }
                              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                            />
                            <button
                              type="button"
                              disabled={commentBusyId === cpost.id}
                              onClick={() => void handleSubmitComment('community', cpost.id)}
                              className="min-h-[36px] px-3 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                            >
                              <Send className="h-3 w-3" aria-hidden="true" />
                              <span>Invia</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 3: PRIVATE 1-ON-1 CHAT */}
      {activeTab === 'chat' && (
        <SocialChatPanel
          authUser={authUser}
          userProfile={userProfile}
          traders={traders}
          initialTargetTrader={chatTargetTrader}
          onClearInitialTarget={() => setChatTargetTrader(null)}
          lang={lang}
          onGoToAccount={onGoToAccount}
        />
      )}

      {/* TAB 2: TRADING SCORE LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-4">
          <div className="obsidian-panel rounded-xl p-3.5 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#A3B4CD]">
              Classifica basata su Punteggio Trading (0–1000): combina Win Rate, Aspettativa R:R, Disciplina emotiva/SL e ROI Demo reale.
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="sort-leaderboard" className="text-xs text-[#A3B4CD] whitespace-nowrap">
                Ordina per:
              </label>
              <select
                id="sort-leaderboard"
                value={leaderboardSort}
                onChange={(e) => setLeaderboardSort(e.target.value as LeaderboardSortKey)}
                className="min-h-[36px] px-3 rounded-lg bg-[#080E1B] border border-white/[0.08] text-xs text-[#F1F6FF]"
              >
                <option value="score">Punteggio Trading</option>
                <option value="roi">ROI Demo %</option>
                <option value="winRate">Win Rate %</option>
                <option value="avgRR">R:R Medio</option>
                <option value="followers">Follower</option>
              </select>
            </div>
          </div>

          {sortedLeaderboard.length === 0 ? (
            <div className="obsidian-panel rounded-xl p-10 text-center space-y-3 border border-white/[0.08]">
              <Trophy className="h-8 w-8 text-[#59F6DB]/50 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  Nessun profilo demo ancora in classifica
                </h3>
                <p className="text-xs text-[#A3B4CD] max-w-md mx-auto">
                  Sincronizza il tuo conto demo dal pulsante in alto per apparire per primo nella Classifica Trading Score!
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#080E1B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#A3B4CD]">
                    <th className="py-3 px-4 font-mono">#</th>
                    <th className="py-3 px-4">Trader Demo</th>
                    <th className="py-3 px-4 text-right">Punteggio</th>
                    <th className="py-3 px-4 text-right">Win Rate</th>
                    <th className="py-3 px-4 text-right">R:R Medio</th>
                    <th className="py-3 px-4 text-right">ROI Demo</th>
                    <th className="py-3 px-4 text-right">Op.</th>
                    <th className="py-3 px-4 text-right">Follower</th>
                    <th className="py-3 px-4 text-right">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#59F6DB]/10">
                  {sortedLeaderboard.map((trader, idx) => {
                    const isSelf = authUser?.uid === trader.uid;
                    const isFollowing = followingUids.has(trader.uid);
                    const fCount = followersCountMap[trader.uid] ?? 0;

                    return (
                      <tr
                        key={trader.uid}
                        className={`hover:bg-[#59F6DB]/[0.04] transition-colors ${
                          isSelf ? 'bg-[#59F6DB]/[0.06]' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-[#59F6DB] tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setInspectedTrader(trader)}
                            className="flex items-center gap-2.5 text-left group"
                          >
                            <TraderAvatar
                              name={trader.displayName}
                              photoUrl={trader.photoUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#F1F6FF] group-hover:text-[#59F6DB] transition-colors">
                                {trader.displayName} {isSelf ? '(Tu)' : ''}
                              </div>
                              <div className="text-[11px] text-[#A3B4CD]">
                                {trader.scoreTier} · {tMarket(trader.preferredMarket, lang)} ·{' '}
                                {trader.experienceLevel}
                              </div>
                              {trader.bio && (
                                <div className="text-[11px] text-[#A3B4CD]/80 truncate max-w-[240px] mt-0.5">
                                  {trader.bio}
                                </div>
                              )}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#59F6DB]">
                          {trader.tradingScore}
                          <span className="text-[10px] text-[#A3B4CD] font-normal">/1000</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F1F6FF]">
                          {trader.winRatePct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F1F6FF]">
                          1:{trader.avgRR.toFixed(2)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                            trader.roiPct >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                          }`}
                        >
                          {trader.roiPct >= 0 ? '+' : ''}
                          {trader.roiPct.toFixed(1)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#A3B4CD]">
                          {trader.totalTrades}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F1F6FF]">
                          {fCount}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTraderFilterUid(trader.uid);
                                setOnlyFollowingFeed(false);
                                setActiveTab('feed');
                              }}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#0E1728] border border-white/15 hover:border-[#59F6DB]/50 text-[11px] text-[#F1F6FF]"
                            >
                              Trade
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenChatWithTrader(trader)}
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#0E1728] border border-white/[0.08] hover:border-[#59F6DB] text-[11px] text-[#59F6DB]"
                                >
                                  Chat
                                </button>
                                <button
                                  type="button"
                                  disabled={followBusyUid === trader.uid}
                                  onClick={() => void handleToggleFollow(trader.uid)}
                                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                                    isFollowing
                                      ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                                      : 'gold-metallic-btn'
                                  }`}
                                >
                                  {isFollowing ? 'Seguito' : 'Segui'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FOLLOWED DEMO TRADERS */}
      {activeTab === 'following' && (
        <div className="space-y-4">
          {followedTradersList.length === 0 ? (
            <div className="obsidian-panel rounded-xl p-10 text-center space-y-3 border border-white/[0.08]">
              <Users className="h-8 w-8 text-[#59F6DB]/50 mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F1F6FF]">
                  Non stai ancora seguendo nessun trader demo
                </h3>
                <p className="text-xs text-[#A3B4CD] max-w-md mx-auto">
                  {isVerifiedAccount
                    ? 'Apri la Classifica Punteggio o il Feed Investimenti e segui i trader che preferisci per monitorare i loro risultati.'
                    : 'Accedi con il tuo account Google per seguire i migliori trader demo e filtrare i loro investimenti.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  isVerifiedAccount ? setActiveTab('leaderboard') : onGoToAccount()
                }
                className="min-h-[38px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold whitespace-nowrap"
              >
                {isVerifiedAccount ? 'Vai alla Classifica' : 'Accedi per Seguire'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {followedTradersList.map((trader) => (
                <div
                  key={trader.uid}
                  className="obsidian-panel rounded-xl p-4 border border-white/[0.08] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectedTrader(trader)}
                      className="flex items-center gap-2.5 text-left group min-w-0"
                    >
                      <TraderAvatar
                        name={trader.displayName}
                        photoUrl={trader.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#F1F6FF] group-hover:text-[#59F6DB] truncate">
                          {trader.displayName}
                        </div>
                        <div className="text-[11px] text-[#A3B4CD] truncate">
                          {trader.scoreTier} · {tMarket(trader.preferredMarket, lang)}
                        </div>
                      </div>
                    </button>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-base font-bold text-[#59F6DB]">
                        {trader.tradingScore}
                      </div>
                      <div className="text-[10px] text-[#A3B4CD]">SCORE</div>
                    </div>
                  </div>

                  {trader.bio && (
                    <p className="text-xs text-[#A3B4CD] line-clamp-2">{trader.bio}</p>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-1">
                    <div className="p-2 rounded-lg bg-[#080E1B] border border-white/[0.06]">
                      <span className="text-[10px] text-[#A3B4CD] block">WIN RATE</span>
                      <span className="font-semibold text-[#F1F6FF]">
                        {trader.winRatePct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#080E1B] border border-white/[0.06]">
                      <span className="text-[10px] text-[#A3B4CD] block">ROI DEMO</span>
                      <span
                        className={`font-semibold ${
                          trader.roiPct >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                        }`}
                      >
                        {trader.roiPct >= 0 ? '+' : ''}
                        {trader.roiPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="p-2 rounded-lg bg-[#080E1B] border border-white/[0.06]">
                      <span className="text-[10px] text-[#A3B4CD] block">TRADE</span>
                      <span className="font-semibold text-[#F1F6FF]">
                        {trader.totalTrades}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#59F6DB]/10">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTraderFilterUid(trader.uid);
                          setOnlyFollowingFeed(false);
                          setActiveTab('feed');
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/[0.12] hover:border-[#59F6DB] text-xs font-semibold text-[#59F6DB]"
                      >
                        Vedi Trade
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenChatWithTrader(trader)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#59F6DB]/15 border border-[#59F6DB]/40 hover:bg-[#59F6DB]/25 text-xs font-semibold text-[#59F6DB] inline-flex items-center gap-1"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={followBusyUid === trader.uid}
                      onClick={() => void handleToggleFollow(trader.uid)}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#080E1B] border border-white/15 text-xs text-[#A3B4CD] hover:text-[#FF8AA3] hover:border-[#EF4444]/40"
                    >
                      Smetti
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PUBLISH DEMO INVESTMENT MODAL */}
      {publishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="obsidian-panel rounded-xl w-full max-w-xl p-5 sm:p-6 space-y-4 border border-white/[0.12] shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-[#59F6DB]" aria-hidden="true" />
                <h3 className="text-base font-bold text-[#F1F6FF]">
                  {lang === 'en'
                    ? 'Share Demo Trade with the Community'
                    : lang === 'es'
                      ? 'Compartir Operación Demo en la Comunidad'
                      : 'Condividi Investimento Demo nella Community'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                aria-label={lang === 'en' ? 'Close' : lang === 'es' ? 'Cerrar' : 'Chiudi'}
                className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="inline-flex rounded-xl bg-[#080E1B] p-1 border border-white/[0.08] w-full">
              <button
                type="button"
                onClick={() => setPublishMode('from_journal')}
                disabled={journalEntries.length === 0}
                className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                  publishMode === 'from_journal'
                    ? 'gold-metallic-btn'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                Dal tuo Demo Journal ({journalEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('new_trade')}
                className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  publishMode === 'new_trade'
                    ? 'gold-metallic-btn'
                    : 'text-[#A3B4CD] hover:text-[#F1F6FF]'
                }`}
              >
                Nuova Operazione Demo
              </button>
            </div>

            <form onSubmit={(e) => void handlePublishSubmit(e)} className="space-y-4 text-xs">
              {publishMode === 'from_journal' ? (
                <div>
                  <label className="block text-[#A3B4CD] mb-1 font-medium">
                    Seleziona Operazione dal Journal
                  </label>
                  <select
                    value={selectedJournalId}
                    onChange={(e) => {
                      setSelectedJournalId(e.target.value);
                      const found = journalEntries.find((j) => j.id === e.target.value);
                      if (found) setShareRationale(found.notes ?? '');
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                  >
                    {journalEntries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.dateIso} · {entry.symbol} ({entry.direction}) · {entry.outcome} ·{' '}
                        {entry.pnlEur >= 0 ? '+' : ''}
                        {entry.pnlEur.toFixed(2)} €
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">Asset</label>
                      <select
                        value={newSymbol}
                        onChange={(e) => handleAssetSelectionInModal(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      >
                        {assets.map((a) => (
                          <option key={a.symbol} value={a.symbol}>
                            {a.symbol} ({tMarket(a.category, lang)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">Timeframe</label>
                      <select
                        value={newTimeframe}
                        onChange={(e) => setNewTimeframe(e.target.value as Timeframe)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      >
                        {TIMEFRAMES.map((tf) => (
                          <option key={tf} value={tf}>
                            {tf}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">Direzione</label>
                      <select
                        value={newDirection}
                        onChange={(e) =>
                          setNewDirection(e.target.value as 'Rialzista' | 'Ribassista')
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                      >
                        <option value="Rialzista">Rialzista (Long)</option>
                        <option value="Ribassista">Ribassista (Short)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">Ingresso</label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={newEntryPrice}
                        onChange={(e) => setNewEntryPrice(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#FF8AA3] mb-1 font-medium">Stop Loss</label>
                      <input
                        type="number"
                        step="any"
                        value={newSl}
                        onChange={(e) => setNewSl(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#080E1B] border border-[#EF4444]/35 font-mono text-[#FF8AA3]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#4ADE80] mb-1 font-medium">Take Profit</label>
                      <input
                        type="number"
                        step="any"
                        value={newTp}
                        onChange={(e) => setNewTp(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 rounded-xl bg-[#080E1B] border border-[#22C55E]/35 font-mono text-[#4ADE80]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#A3B4CD] mb-1 font-medium">Lotti / Esito</label>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0.001"
                          value={newSize}
                          onChange={(e) => setNewSize(e.target.value)}
                          className="w-1/2 min-h-[38px] px-2 rounded-xl bg-[#080E1B] border border-white/[0.08] font-mono text-[#F1F6FF]"
                        />
                        <select
                          value={newOutcome}
                          onChange={(e) =>
                            setNewOutcome(e.target.value as JournalEntry['outcome'])
                          }
                          className="w-1/2 min-h-[38px] px-1.5 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF]"
                        >
                          <option value="In corso">Live</option>
                          <option value="Profitto">TP</option>
                          <option value="Perdita">SL</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#A3B4CD] mb-1 font-medium">
                  Analisi & Motivazione del Setup (pubblica)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={shareRationale}
                  onChange={(e) => setShareRationale(e.target.value)}
                  placeholder="Spiega il livello chiave, il timing di sessione e la gestione del rischio demo..."
                  className="w-full px-3 py-2 rounded-xl bg-[#080E1B] border border-white/[0.08] text-[#F1F6FF] focus:outline-none focus:border-[#59F6DB]"
                />
              </div>

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#080E1B] text-[#A3B4CD] hover:text-[#F1F6FF]"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={publishBusy}
                  className="min-h-[40px] px-5 py-2 rounded-xl gold-metallic-btn font-bold whitespace-nowrap disabled:opacity-50"
                >
                  {publishBusy ? 'Pubblicazione...' : 'Pubblica Setup Demo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* TRADER PROFILE INSPECTOR MODAL */}
      {inspectedTrader && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="obsidian-panel rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-4 border border-[#59F6DB]/40 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <TraderAvatar
                  name={inspectedTrader.displayName}
                  photoUrl={inspectedTrader.photoUrl}
                  size="xl"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-[#F1F6FF] truncate">
                    {inspectedTrader.displayName}
                  </h3>
                  <div className="text-xs text-[#59F6DB] font-semibold">
                    {inspectedTrader.scoreTier} · {inspectedTrader.tradingScore}/1000 pt
                  </div>
                  <div className="text-[11px] text-[#A3B4CD] mt-0.5">
                    {tMarket(inspectedTrader.preferredMarket, lang)} ·{' '}
                    {inspectedTrader.experienceLevel} ·{' '}
                    {followersCountMap[inspectedTrader.uid] ?? 0} follower
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTrader(null)}
                aria-label={
                  lang === 'en'
                    ? 'Close profile'
                    : lang === 'es'
                      ? 'Cerrar perfil'
                      : 'Chiudi profilo'
                }
                className="p-1.5 rounded-lg text-[#A3B4CD] hover:text-[#F1F6FF]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {inspectedTrader.bio && (
              <p className="text-xs text-[#E5E5E0] bg-[#080E1B] border border-white/10 rounded-xl p-3 leading-relaxed">
                {inspectedTrader.bio}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                <span className="text-[10px] text-[#A3B4CD] block">WIN RATE</span>
                <span className="font-bold text-[#F1F6FF]">
                  {inspectedTrader.winRatePct.toFixed(1)}%
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                <span className="text-[10px] text-[#A3B4CD] block">ROI DEMO</span>
                <span
                  className={`font-bold ${
                    inspectedTrader.roiPct >= 0 ? 'text-[#4ADE80]' : 'text-[#FF8AA3]'
                  }`}
                >
                  {inspectedTrader.roiPct >= 0 ? '+' : ''}
                  {inspectedTrader.roiPct.toFixed(1)}%
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                <span className="text-[10px] text-[#A3B4CD] block">R:R MEDIO</span>
                <span className="font-bold text-[#F1F6FF]">
                  1:{inspectedTrader.avgRR.toFixed(2)}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#080E1B] border border-white/[0.06]">
                <span className="text-[10px] text-[#A3B4CD] block">OPERAZIONI</span>
                <span className="font-bold text-[#F1F6FF]">
                  {inspectedTrader.totalTrades}
                </span>
              </div>
            </div>

            {authUser?.uid !== inspectedTrader.uid && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => handleOpenChatWithTrader(inspectedTrader)}
                  className="flex-1 min-h-[40px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? 'Send Private Message'
                      : lang === 'es'
                        ? 'Enviar Mensaje Privado'
                        : 'Invia Messaggio Privato'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={followBusyUid === inspectedTrader.uid}
                  onClick={() => void handleToggleFollow(inspectedTrader.uid)}
                  className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                    followingUids.has(inspectedTrader.uid)
                      ? 'bg-[#59F6DB]/20 border-[#59F6DB] text-[#59F6DB]'
                      : 'bg-[#080E1B] border-white/[0.12] text-[#F1F6FF]'
                  }`}
                >
                  {followingUids.has(inspectedTrader.uid)
                    ? lang === 'en' ? 'Following' : lang === 'es' ? 'Siguiendo' : 'Seguito'
                    : lang === 'en' ? 'Follow Trader' : lang === 'es' ? 'Seguir Trader' : 'Segui Trader'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTraderFilterUid(inspectedTrader.uid);
                    setOnlyFollowingFeed(false);
                    setActiveTab('feed');
                    setInspectedTrader(null);
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#080E1B] border border-white/15 text-xs text-[#F1F6FF]"
                >
                  Vedi Trade
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
