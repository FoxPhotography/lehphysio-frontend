import React, { useState, useEffect } from 'react';
import { StreakAura, StreakFlame, StreakName, StreakChip } from '../components/streak/Streak';
import { getStreakTheme, nextTierLine } from '../utils/streakTheme';
import { cosmeticVisual } from '../utils/cosmetics';
import { CosmeticsStudio } from '../components/shop/CosmeticsStudio';
import { rankName, rankEmoji, rankProgress } from '../utils/ranks';
import { RankLadderModal } from '../components/ranks/RankLadderModal';
import { m, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import {
  Camera,
  Pencil,
  ShieldCheck,
  Crown,
  Lock,
  X,
  LogOut,
  CheckCircle,
  Flame,
  Zap,
  Star,
  LayoutDashboard,
  ZoomIn,
  Settings,
  Share2,
  Eye,
  Download,
  Palette,
  UserCog,
  Gift,
  Copy,
} from 'lucide-react';
import { copyToClipboard } from '../utils/helpers';
import { ChangeUsernameModal, UsernameAuthMethod } from '../components/profile/ChangeUsernameModal';
import { StreakLadderModal } from '../components/streak/StreakLadder';
import { StreakRestoreBanner } from '../components/streak/StreakRestoreBanner';
import { daysLabel } from '../utils/format';
import { UserAvatar } from '../components/UserAvatar';
import { usePresenceOptional } from '../context/PresenceContext';
import { getGameModeLabel } from '../utils/gameInvite';
import { setFramesCache } from '../utils/helpers';
import { API_BASE } from '../services/api';
import { GoogleIcon } from '../components/AuthComponents';
import { authService } from '../services/authService';
import { CustomSelect } from '../components/common/CustomSelect';

// ─── Helpers ───────────────────────────────────────────────────────────────────
const stripEmojis = (str: string) => {
  if (!str) return '';
  return str
    .replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF]/g, '')
    .trim();
};

// ─── Types ─────────────────────────────────────────────────────────────────────
interface ProfileProps {
  user: any;
  equippedFrame: string;
  setEquippedFrame: (val: string) => void;
  equippedTitle: string;
  setEquippedTitle: (val: string) => void;
  unlockedCosmetics: string[];
  setCurrentPage: (page: string) => void;
  handleLogout: () => void;
  handleUpdateProfile: (batch?: string, avatarUrl?: string, equippedFrameVal?: string, equippedTitleVal?: string) => void;
  handleUploadImage: (file: File) => Promise<string | null>;
  isSubscribed: boolean;
  pushLoading: boolean;
  onTogglePushNotifications: () => void;
}

// ─── Batch options ─────────────────────────────────────────────────────────────
const BATCHES = [
  { value: 'PT 9',  label: 'PT 9 (سنة سادسة)' },
  { value: 'PT 10', label: 'PT 10 (سنة خامسة)' },
  { value: 'PT 11', label: 'PT 11 (سنة رابعة)' },
  { value: 'PT 12', label: 'PT 12 (سنة تالتة)' },
  { value: 'PT 13', label: 'PT 13 (سنة تانية)' },
  { value: 'PT 14', label: 'PT 14 (سنة أولى)' },
  { value: 'Other', label: 'Other (جامعة أخرى)' },
];

// ─── Next rank names ───────────────────────────────────────────────────────────
const RANK_NAMES = ['مستجد', 'نازل تدريب', 'ثيرابيست', 'كبير الفيزيو', 'فحل الفيزيو'];

// ─── Rank thresholds ───────────────────────────────────────────────────────────
const RANK_THRESHOLDS = [0, 500, 1500, 3000, 6000];

// ─── Frame Option ──────────────────────────────────────────────────────────────
const FrameOption: React.FC<{
  label: string;
  equipped: boolean;
  locked?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  accent?: string;
}> = ({ label, equipped, locked, onClick, children, accent = 'orange' }) => (
  <m.div
    onClick={locked ? undefined : onClick}
    whileHover={locked ? {} : { scale: 1.04 }}
    whileTap={locked ? {} : { scale: 0.96 }}
    className={`relative flex flex-col items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all w-[86px] ${
      locked
        ? 'border-white/8 bg-white/2 opacity-50 cursor-not-allowed'
        : equipped
        ? `border-${accent}-500/60 bg-${accent}-500/8`
        : 'border-white/8 bg-white/2 hover:border-white/20'
    }`}
  >
    {children}
    <span className="text-2xs font-bold text-center leading-tight" style={{ color: locked ? '#71717a' : equipped ? '#f97316' : '#d4d4d8' }}>
      {label}
    </span>
    {equipped && !locked && (
      <span className="absolute -top-1.5 -end-1.5 w-4 h-4 rounded-full bg-orange-500 border-2 border-zinc-900 flex items-center justify-center">
        <CheckCircle className="w-2.5 h-2.5 text-black" />
      </span>
    )}
    {locked && (
      <span className="absolute inset-0 flex items-center justify-center rounded-xl">
        <Lock className="w-4 h-4 text-zinc-700" />
      </span>
    )}
  </m.div>
);

// ─── Main Component ────────────────────────────────────────────────────────────
export const Profile: React.FC<ProfileProps> = ({
  user,
  equippedFrame,
  setEquippedFrame,
  equippedTitle,
  setEquippedTitle,
  unlockedCosmetics,
  setCurrentPage,
  handleLogout,
  handleUpdateProfile,
  handleUploadImage,
  isSubscribed,
  pushLoading,
  onTogglePushNotifications,
}) => {
  if (!user) return null;

  const { getFlameTier, changePage, deferredPrompt, handleInstallPWA, isStandalone, setShowIOSInstall, showToast: showToastCtx, token, showConfirm, fetchUserProfile, xpSettings, restoreBrokenStreak } = useAuth();
  const inviteBonusXp = xpSettings?.app_invite_bonus ?? 1000;
  const inviteBonusText = Number(inviteBonusXp).toLocaleString('en-US');
  const presenceCtx = usePresenceOptional();
  const myPresence = presenceCtx?.getUserPresence(user?.username);
  const [sharingCard, setSharingCard] = useState(false);
  const [unlinkingGoogle, setUnlinkingGoogle] = useState(false);
  const [changeUsernameOpen, setChangeUsernameOpen] = useState(false);
  const [usernameAuthMethod, setUsernameAuthMethod] = useState<UsernameAuthMethod>('password');
  const [usernameReauthToken, setUsernameReauthToken] = useState<string | null>(null);

  useEffect(() => {
    const checkGoogleReauth = () => {
      const saved = sessionStorage.getItem('username_reauth_token');
      if (saved) {
        setUsernameReauthToken(saved);
        setUsernameAuthMethod('google');
        setChangeUsernameOpen(true);
      }
    };
    checkGoogleReauth();
    window.addEventListener('username-google-verified', checkGoogleReauth);
    return () => window.removeEventListener('username-google-verified', checkGoogleReauth);
  }, []);

  const handleLinkGoogle = () => {
    if (!token) return;
    window.location.href = authService.getGoogleLinkUrl(token);
  };

  const handleUnlinkGoogle = () => {
    showConfirm(
      'إلغاء ربط حساب Google',
      'هل أنت متأكد من رغبتك في إلغاء ربط حساب Google؟ ستتمكن من تسجيل الدخول بكلمة المرور واسم المستخدم فقط.',
      async () => {
        setUnlinkingGoogle(true);
        try {
          const res = await authService.unlinkGoogle(token);
          const data = await res.json();
          if (res.ok) {
            showToastCtx('تم إلغاء ربط حساب Google بنجاح.');
            fetchUserProfile();
          } else {
            showToastCtx(data.error || 'فشل إلغاء الربط.');
          }
        } catch (e) {
          showToastCtx('حدث خطأ أثناء إلغاء الربط.');
        } finally {
          setUnlinkingGoogle(false);
        }
      },
      undefined,
      'نعم، ألغِ الربط',
      'تراجع',
      'warning'
    );
  };
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const canInstall = !isStandalone && (!!deferredPrompt || isIOS);
  const onShareCard = async () => {
    setSharingCard(true);
    const { shareCard } = await import('../utils/shareCard');
    const result = await shareCard(
      { username: user.username, avatarUrl: user.avatar_url, rankName: rankName(user.rank), rankEmoji: rankEmoji(user.rank), totalXp: user.total_xp || 0, globalRank: user.global_rank, streak: user.streak_count, batch: user.batch },
      `${window.location.origin}/u/${encodeURIComponent(user.username)}`
    );
    setSharingCard(false);
    if (result === 'downloaded') showToastCtx('الكارت اتحفظ — نزّله ستوري! 📸');
  };
  const streak = user.streak_count || 0;
  const tier = getFlameTier(streak);
  const streakTheme = getStreakTheme(streak);

  const containerClass = 
    streak >= 15 ? 'bg-cyan-500/15 border border-cyan-500/20' :
    streak >= 7  ? 'bg-purple-500/15 border border-purple-500/20' :
    streak >= 3  ? 'bg-yellow-500/15 border border-yellow-500/20' :
    'bg-red-500/15 border border-red-500/20';

  const shadowClass = 
    streak >= 15 ? 'drop-shadow-[0_0_12px_rgba(0,191,255,0.75)]' :
    streak >= 7  ? 'drop-shadow-[0_0_12px_rgba(255,0,255,0.75)]' :
    streak >= 3  ? 'drop-shadow-[0_0_12px_rgba(255,215,0,0.75)]' :
    'drop-shadow-[0_0_12px_rgba(239,68,68,0.75)]';

  const [isEditingBatch, setIsEditingBatch] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(user.batch);
  const [isUploading, setIsUploading] = useState(false);
  const [showDecorationPicker, setShowDecorationPicker] = useState(false);
  const [showStreakLadder, setShowStreakLadder] = useState(false);
  const [showRankLadder, setShowRankLadder] = useState(false);
  const [decoTab, setDecoTab] = useState<'themes' | 'frames'>('themes');
  const [framesList, setFramesList] = useState<any[]>([]);
  const [animatedProgress, setAnimatedProgress] = useState(0);

  const profileCos = cosmeticVisual(user.cosmetics?.profile);
  const isCurvaProfile =
    user.cosmetics?.profile === 'profile:curvanord' ||
    profileCos?.fx === 'curva' ||
    streakTheme.key === 'curvanord' ||
    (streakTheme as any).key === 'cos-curvanord';

  // ─── XP & Rank Calculations ─────────────────────────────────────────────────
  const { current: rankCur, next: rankNext, pct: progressPct, remaining: rankRemaining } = rankProgress(user.total_xp || 0);
  const currentThreshold = rankCur.min;
  const nextThreshold = rankNext?.min ?? null;

  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedProgress(progressPct);
    }, 150);
    return () => clearTimeout(timer);
  }, [progressPct]);

  // ─── Crop State ─────────────────────────────────────────────────────────────
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropOffset, setCropOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });

  const { width: w, height: h } = imageDimensions;
  const minScale = w > 0 && h > 0 ? Math.max(300 / w, 300 / h) : 1;
  const scale = minScale * cropZoom;
  const renderedWidth = w * scale;
  const renderedHeight = h * scale;
  const defaultX = (300 - renderedWidth) / 2;
  const defaultY = (300 - renderedHeight) / 2;
  const left = defaultX + cropOffset.x;
  const top = defaultY + cropOffset.y;

  // ─── Load frames when picker opens ──────────────────────────────────────────
  useEffect(() => {
    if (!showDecorationPicker) return;
    fetch(`${API_BASE}/api/frames`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFramesList(data);
          setFramesCache(data);
        }
      })
      .catch(() => {});
  }, [showDecorationPicker]);

  const isFrameUnlocked = (frameId: number) =>
    user?.unlocked_frames?.includes(frameId) || false;

  const handleEquipFrame = (frameVal: string) => {
    setEquippedFrame(frameVal);
    localStorage.setItem('eq_frame', frameVal);
    handleUpdateProfile(undefined, undefined, frameVal, undefined);
    setShowDecorationPicker(false);
  };

  // ─── Crop Helpers ────────────────────────────────────────────────────────────
  const constrainOffsets = (newZoom: number) => {
    if (w === 0 || h === 0) return;
    const s = minScale * newZoom;
    const rw = w * s;
    const rh = h * s;
    const defX = (300 - rw) / 2;
    const defY = (300 - rh) / 2;
    let cLeft = defX + cropOffset.x;
    let cTop = defY + cropOffset.y;
    cLeft = Math.min(0, Math.max(300 - rw, cLeft));
    cTop = Math.min(0, Math.max(300 - rh, cTop));
    setCropOffset({ x: cLeft - defX, y: cTop - defY });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setDragStart({ x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || w === 0 || h === 0) return;
    let newX = e.clientX - dragStart.x;
    let newY = e.clientY - dragStart.y;
    const newLeft = Math.min(0, Math.max(300 - renderedWidth, defaultX + newX));
    const newTop  = Math.min(0, Math.max(300 - renderedHeight, defaultY + newY));
    setCropOffset({ x: newLeft - defaultX, y: newTop - defaultY });
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleZoomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCropZoom(val);
    constrainOffsets(val);
  };

  const onAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setCropModalOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCropSave = async () => {
    if (!cropImageSrc) return;
    const img = new Image();
    img.src = cropImageSrc;
    await new Promise(resolve => { img.onload = resolve; });
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sx = -left / scale;
    const sy = -top / scale;
    const sWidth = 300 / scale;
    const sHeight = 300 / scale;
    ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, 400, 400);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'avatar.png', { type: 'image/png' });
      setCropModalOpen(false);
      setCropImageSrc(null);
      setIsUploading(true);
      const url = await handleUploadImage(file);
      setIsUploading(false);
      if (url) handleUpdateProfile(undefined, url);
    }, 'image/png');
  };

  // ─── Rank Card Particles (static positions to avoid hydration issues) ────────
  const PARTICLES = Array.from({ length: 10 }, (_, i) => ({
    left: `${10 + i * 8.5}%`,
    delay: `${(i * 0.37) % 3}s`,
    duration: `${2.2 + (i * 0.3) % 1.8}s`,
    size: `${3 + (i * 0.7) % 4}px`,
  }));

  const avatarSectionContent = (
    <div className="flex flex-col items-center pointer-events-none">
      {/* Circular Progress Ring */}
      <div className="relative mb-4 pointer-events-none">
        <svg width="140" height="140" className="-rotate-90 pointer-events-none">
          <defs>
            <linearGradient id="xp-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF6A00" />
              <stop offset="100%" stopColor="#FFB000" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle
            cx="70" cy="70" r="60"
            fill="transparent"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="8"
          />
          {/* Fill */}
          <circle
            cx="70" cy="70" r="60"
            fill="transparent"
            stroke="url(#xp-grad)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 60}
            strokeDashoffset={2 * Math.PI * 60 * (1 - animatedProgress / 100)}
            className="transition-all duration-1000 ease-out"
          />
        </svg>

        {/* Avatar inside the ring */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative pointer-events-none">
            <UserAvatar
              username={user.username}
              avatarUrl={user.avatar_url}
              equippedFrame={equippedFrame}
              size={108}
            />
            {/* Camera Upload Overlay */}
            <label
              className={`absolute inset-0 rounded-full flex items-center justify-center cursor-pointer transition-all pointer-events-auto ${
                isUploading ? 'bg-black/70 opacity-100' : 'bg-black/0 opacity-0 hover:bg-black/60 hover:opacity-100'
              }`}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-1">
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span className="text-2xs text-white font-bold">بنرفع</span>
                </div>
              ) : (
                <Camera className="w-7 h-7 text-white" />
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onAvatarFileChange}
                disabled={isUploading}
              />
            </label>
          </div>
        </div>

        {/* Tier Pill */}
        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-orange-500 text-black text-2xs font-black border-2 border-zinc-900 whitespace-nowrap z-20 pointer-events-none">
          {rankName(user.rank)}
        </div>
      </div>

      {/* Username */}
      <h2 className="text-2xl font-black text-white mt-4 mb-1 leading-snug text-center pointer-events-none select-none" dir="auto">
        <StreakName days={streak} override={cosmeticVisual(user.cosmetics?.name)}>{user.username}</StreakName>
      </h2>
      {streak > 0 && <StreakChip days={streak} size="sm" showName className="mb-2 pointer-events-none" />}

      {/* Admin / Owner Badge */}
      {(user.role === 'admin' || user.role === 'owner') && (
        <div
          className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black mb-2 pointer-events-none"
          style={{
            background: user.role === 'owner'
              ? 'linear-gradient(135deg, rgba(255,215,0,0.15), rgba(255,140,0,0.15))'
              : 'linear-gradient(135deg, rgba(255,106,0,0.15), rgba(255,140,0,0.15))',
            border: `1px solid ${user.role === 'owner' ? 'rgba(255,215,0,0.3)' : 'rgba(255,106,0,0.3)'}`,
            color: user.role === 'owner' ? '#FFD700' : '#FF6A00',
          }}
        >
          {user.role === 'owner' ? <Crown className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          {user.role === 'owner' ? 'المالك' : 'أدمن'}
        </div>
      )}

      {myPresence?.inGame && (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-orange/15 border border-brand-orange/30 text-brand-orange text-xs font-extrabold mb-3 pointer-events-none">
          <span>🎮</span>
          <span>في روم: {getGameModeLabel(myPresence.inGame.mode).title}</span>
        </div>
      )}

      {/* Editable Batch */}
      <div className="flex items-center gap-2 pointer-events-auto">
        {isEditingBatch ? (
          <CustomSelect
            className="min-w-[195px] px-3 py-1.5 text-xs rounded-lg bg-zinc-800 border border-white/15 text-white focus:outline-none focus:border-orange-500/60 pointer-events-auto"
            value={selectedBatch}
            autoFocus
            onChange={(e) => {
              const b = e.target.value;
              setSelectedBatch(b);
              handleUpdateProfile(b);
              setIsEditingBatch(false);
            }}
            onBlur={() => setIsEditingBatch(false)}
          >
            {BATCHES.map(b => (
              <option key={b.value} value={b.value}>{b.label}</option>
            ))}
          </CustomSelect>
        ) : (
          <m.button
            onClick={() => setIsEditingBatch(true)}
            whileHover={{ scale: 1.04 }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-bold hover:border-orange-500/40 transition-colors pointer-events-auto"
          >
            {user.batch}
            <Pencil className="w-3 h-3 opacity-70" />
          </m.button>
        )}
      </div>
    </div>
  );

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative isolate w-full max-w-lg mx-auto px-4 xl:pt-6 space-y-4"
    >
      <StreakAura days={streak} className="streak-aura--page" override={profileCos} />

      {/* ── Profile Card ──────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-white/8 bg-zinc-900/60 p-6" style={{ borderColor: (cosmeticVisual(user.cosmetics?.profile) || (streakTheme.key !== 'none' ? streakTheme : null)) ? `rgb(${(cosmeticVisual(user.cosmetics?.profile) || streakTheme).glow} / 0.3)` : undefined }}>
        
        {/* If NOT Curva Nord, the animated streak background spans the ENTIRE card seamlessly without split */}
        {!isCurvaProfile && (
          <StreakAura days={streak} className="streak-aura--header" override={profileCos} />
        )}

        {/* ── Avatar / Striker Section ── */}
        {isCurvaProfile ? (
          /* For Curva Nord, the interactive stadium arena is isolated in the upper hero header with a dividing border */
          <div className="relative -mx-6 -mt-6 p-6 pb-6 overflow-hidden border-b border-white/10 mb-6 min-h-[270px] flex flex-col justify-center">
            <StreakAura days={streak} className="streak-aura--header" override={profileCos} />
            <div className="relative z-10 pointer-events-none">
              {avatarSectionContent}
            </div>
          </div>
        ) : (
          /* For all other themes, standard unified avatar section without border or split */
          <div className="relative z-10 pointer-events-none mb-6">
            {avatarSectionContent}
          </div>
        )}


    {/* ── Lower Profile Content (Rank Card, Stats, Actions) ── */}
    <div className="relative z-10">
      {/* ── Rank Card ───────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setShowRankLadder(true)}
        aria-label="عرض سلم الرتب والمستويات"
        className="w-full text-start relative rounded-xl overflow-hidden border border-orange-500/20 hover:border-orange-500/45 bg-gradient-to-br from-orange-500/8 via-transparent to-amber-500/5 p-4 mb-5 cursor-pointer active:scale-[0.99] transition-all"
      >
          {/* Particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {PARTICLES.map((p, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-orange-400/30 animate-float"
                style={{
                  left: p.left,
                  bottom: '-4px',
                  width: p.size,
                  height: p.size,
                  animationDelay: p.delay,
                  animationDuration: p.duration,
                }}
              />
            ))}
          </div>

          <div className="relative flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/20 flex items-center justify-center flex-shrink-0 text-lg">
              {rankCur.emoji}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-zinc-500 uppercase tracking-wider font-bold">الرتبة الحالية · اضغط للتفاصيل</p>
              <p className="text-base font-black text-white truncate">
                {rankCur.name}
              </p>
            </div>
            <span className="text-[13px] font-black text-orange-400" dir="ltr">{user.total_xp?.toLocaleString()} XP</span>
          </div>

          {/* XP Progress Bar */}
          <div className="h-2 rounded-full bg-white/8 overflow-hidden mb-1.5">
            <m.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, progressPct)}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
            />
          </div>
          <div className="flex justify-between text-2xs text-zinc-500 font-bold">
            <span>{(user.total_xp || 0) - currentThreshold} XP في الرتبة دي</span>
            <span>
              {rankNext
                ? `فاضلك ${rankRemaining.toLocaleString('en-US')} XP وتبقى ${rankNext.name}`
                : 'أعلى رتبة 👑'}
            </span>
          </div>
      </button>
      <RankLadderModal open={showRankLadder} onClose={() => setShowRankLadder(false)} totalXp={user.total_xp || 0} username={user.username} />

        {/* ── Stats Badges ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-xl border border-white/8 bg-black/30 p-3.5 flex items-center gap-3">
            <m.div 
              animate={{ 
                scale: [1, 1.08, 0.95, 1.08, 1],
                filter: [
                  "drop-shadow(0 0 2px rgba(249,115,22,0.4))",
                  "drop-shadow(0 0 8px rgba(249,115,22,0.7))",
                  "drop-shadow(0 0 2px rgba(249,115,22,0.4))"
                ]
              }}
              transition={{ 
                duration: 2.2, 
                repeat: Infinity, 
                ease: "easeInOut" 
              }}
              className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/20 flex items-center justify-center flex-shrink-0"
            >
              <Zap className="w-4.5 h-4.5 text-orange-400 fill-orange-400" />
            </m.div>
            <div className="min-w-0">
              <p className="text-2xs text-zinc-500 uppercase tracking-wider">إجمالي XP</p>
              <p className="text-lg font-black text-white leading-tight">{user.total_xp?.toLocaleString()}</p>
            </div>
          </div>
          <button type="button" onClick={() => setShowStreakLadder(true)} aria-label="شوف مستويات الستريك" className="relative overflow-hidden rounded-xl border bg-black/30 p-3.5 flex items-center gap-2.5 text-start cursor-pointer active:scale-[0.98] transition-transform" style={{ borderColor: `rgb(${streakTheme.glow} / ${streakTheme.key === 'none' ? 0.15 : 0.35})` }}>
            <StreakAura days={streak} density="lite" />
            <div className="relative z-10 w-9 h-9 flex items-center justify-center flex-shrink-0">
              <StreakFlame days={streak} size={30} />
            </div>
            {/* One line per row — never wraps word-by-word on narrow phones */}
            <div className="relative z-10 min-w-0 flex-1 whitespace-nowrap">
              <p className="text-2xs text-zinc-400 truncate">
                الستريك{streakTheme.key !== 'none' && <> · <span className="font-black" style={{ color: streakTheme.text }}>{streakTheme.name}</span></>}
              </p>
              <p className="text-lg font-black text-white leading-tight truncate flex items-center gap-1.5">
                <span>{daysLabel(streak)}</span>
                {user.streak_restore?.can_restore && (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-400 text-black animate-pulse">
                    استرجاع!
                  </span>
                )}
              </p>
              <p className="text-[10px] font-bold leading-snug text-zinc-500 truncate" title={nextTierLine(streakTheme, streak)}>{nextTierLine(streakTheme, streak).replace(/^فاضلك /, '')}</p>
            </div>
          </button>
          <StreakLadderModal
            open={showStreakLadder}
            onClose={() => setShowStreakLadder(false)}
            days={streak}
            username={user.username}
            streakRestore={user.streak_restore}
            onRestoreStreak={() => void restoreBrokenStreak()}
          />
        </div>

        <StreakRestoreBanner compact onOpenRanks={() => setShowRankLadder(true)} className="mb-3" />

        {/* ── Invite Friends Card (+1,000 XP) ────────────────────────── */}
        <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-zinc-900/70 to-teal-500/10 p-4 mb-3">
          <div className="flex items-start justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0">
                <Gift className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black text-white">ادعي صحابك للتطبيق (+{inviteBonusText} XP)</p>
                <p className="text-[11px] font-semibold text-zinc-400">
                  كل صديق يسجل حساب حقيقي من رابطك بتاخد عليه <span className="text-emerald-300 font-black">{inviteBonusText} XP</span> فوراً!
                </p>
              </div>
            </div>
            <span className="text-2xs font-black px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 shrink-0 tabular-nums">
              {user.invites_count || 0} دعوة
            </span>
          </div>
          <div className="flex">
            <button
              type="button"
              onClick={async () => {
                const url = `${window.location.origin}/?ref=${encodeURIComponent(user.username)}`;
                const shareData = {
                  title: 'تعالى جرب تطبيق ليه فيزيو!',
                  text: 'منصة فيزيو ممتعة جداً — حلقات، تحديات، وألعاب طبية! سجّل من الرابط ده:',
                  url,
                };
                if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                  try {
                    await navigator.share(shareData);
                    return;
                  } catch (err: any) {
                    if (err?.name === 'AbortError') return;
                  }
                }
                try {
                  await copyToClipboard(url);
                  showToastCtx(`اتنسخ رابط دعوتك! ابعته لصحابك واكسب +${inviteBonusText} XP لكل واحد 🎁`);
                } catch {
                  showToastCtx('معرفناش نشارك الرابط');
                }
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs cursor-pointer active:scale-95 transition-all"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة</span>
            </button>
          </div>
        </div>

        {/* ── Share card + public profile + install ─────────────────── */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <button
            onClick={onShareCard}
            disabled={sharingCard}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-brand-orange/30 bg-brand-orange/10 text-brand-amber font-bold text-sm active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" />
            {sharingCard ? 'بنجهّز…' : 'شارك كارتك'}
          </button>
          <button
            onClick={() => changePage('public-profile', { username: user.username })}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-zinc-800 bg-zinc-900/60 text-zinc-200 font-bold text-sm active:scale-[0.98] transition-transform"
          >
            <Eye className="w-4 h-4" />
            بروفايلي العام
          </button>
        </div>
        {canInstall && (
          <button
            onClick={() => (deferredPrompt ? handleInstallPWA() : setShowIOSInstall(true))}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-zinc-800 bg-zinc-900/60 text-white font-bold text-sm mb-3 active:scale-[0.98] transition-transform"
          >
            <Download className="w-4 h-4 text-brand-orange" />
            ثبّت التطبيق على موبايلك
          </button>
        )}

        {/* ── Decoration Button ─────────────────────────────────────── */}
        <m.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            // Open the shop right at the themes (frames are just below it)
            sessionStorage.setItem('shop_focus', 'cosmetics');
            setCurrentPage('rewards');
          }}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-black font-bold text-sm hover:from-orange-400 hover:to-amber-400 transition-colors mb-3 shadow-lg shadow-orange-500/15"
        >
          <Settings className="w-4 h-4" />
          غيّر شكل البروفايل
        </m.button>


        {/* ── Actions ──────────────────────────────────────────────── */}
        <div className="flex flex-col gap-2.5">
          {/* Change Username */}
          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => {
              setUsernameAuthMethod('password');
              setUsernameReauthToken(null);
              setChangeUsernameOpen(true);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-brand-orange/15 border border-brand-orange/30 flex items-center justify-center flex-shrink-0 text-brand-orange">
                <UserCog className="w-4 h-4" />
              </div>
              <div className="text-start min-w-0">
                <p className="text-xs font-bold text-white">تغيير اسم المستخدم</p>
                <p className="text-2xs text-zinc-400 mt-0.5">بكلمة المرور أو 2FA أو حساب Google</p>
              </div>
            </div>
            <span className="text-xs font-bold text-brand-orange bg-brand-orange/10 border border-brand-orange/30 px-2.5 py-1 rounded-lg flex-shrink-0">
              تعديل
            </span>
          </m.button>

          {/* Google Account Connection */}
          {user.has_google_linked ? (
            <div className="w-full flex items-center justify-between p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-400">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                  <GoogleIcon className="w-4.5 h-4.5" />
                </div>
                <div className="text-start min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                    <span>حساب Google مربوط</span>
                    <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  </div>
                  <p className="text-2xs text-zinc-400 mt-0.5 truncate">دخول مباشر بـ Google أو كلمة المرور</p>
                </div>
              </div>
              <button
                type="button"
                disabled={unlinkingGoogle}
                onClick={handleUnlinkGoogle}
                className="text-xs text-zinc-400 hover:text-red-400 transition-colors px-2.5 py-1 rounded-lg border border-white/10 hover:border-red-500/30 active:scale-95 cursor-pointer flex-shrink-0"
              >
                {unlinkingGoogle ? '...' : 'إلغاء الربط'}
              </button>
            </div>
          ) : (
            <m.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleLinkGoogle}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                  <GoogleIcon className="w-4.5 h-4.5" />
                </div>
                <div className="text-start min-w-0">
                  <p className="text-xs font-bold text-white">ربط حساب Google</p>
                  <p className="text-2xs text-zinc-400 mt-0.5">لتسجيل الدخول بضغطة زر واحدة</p>
                </div>
              </div>
              <span className="text-xs font-bold text-brand-orange bg-brand-orange/10 border border-brand-orange/30 px-2.5 py-1 rounded-lg flex-shrink-0">
                ربط الآن
              </span>
            </m.button>
          )}

          {/* Web Push Notifications Settings */}
          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={pushLoading}
            onClick={onTogglePushNotifications}
            className={`w-full flex items-center justify-center gap-2.5 py-2.5 rounded-xl border font-bold text-[13px] transition-all cursor-pointer ${
              isSubscribed
                ? 'border-green-500/20 bg-green-500/5 text-green-400 hover:bg-green-500/10'
                : 'border-blue-500/20 bg-blue-500/5 text-blue-400 hover:bg-blue-500/10'
            }`}
          >
            {pushLoading ? (
              <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            ) : (
              <span className="text-sm">🔔</span>
            )}
            {isSubscribed ? 'اقفل الإشعارات' : 'فعّل الإشعارات'}
          </m.button>

          {(() => {
            const ROLE_WEIGHTS = { user: 0, moderator: 1, admin: 2, owner: 3 };
            const weight = ROLE_WEIGHTS[user.role] || 0;
            return (
              <>
                {weight >= 1 && (
                  <m.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setCurrentPage('moderator-dashboard')}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-bold text-[13px] hover:bg-emerald-500/18 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    لوحة المشرفين
                  </m.button>
                )}
                {weight >= 2 && (
                  <m.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setCurrentPage('admin')}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25 text-violet-400 font-bold text-[13px] hover:bg-violet-500/18 transition-colors"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    {user.role === 'owner' ? 'لوحة المالك' : 'لوحة الإدارة'}
                  </m.button>
                )}
              </>
            );
          })()}
          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-red-500/20 text-red-400 font-bold text-[13px] hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="rtl:-scale-x-100 w-4 h-4" />
            تسجيل الخروج
          </m.button>
        </div>
        </div>
      </div>

      {/* ── Crop Modal ────────────────────────────────────────────────── */}
      <AnimatePresence>
        {cropModalOpen && cropImageSrc && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[12000] bg-black/80 flex items-center justify-center p-4"
          >
            <m.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="w-full max-w-sm rounded-2xl border border-white/8 bg-zinc-900/95 p-5 space-y-4"
            >
              <div className="text-center">
                <h3 className="text-lg font-black text-white">ظبّط الصورة</h3>
                <p className="text-xs text-zinc-500 mt-0.5">اسحب عشان تحرّك، واستخدم الشريط للتكبير</p>
              </div>

              {/* Crop Viewport */}
              <div
                className="relative mx-auto overflow-hidden rounded-full border-2 border-orange-500/40 cursor-grab active:cursor-grabbing select-none"
                style={{ width: 300, height: 300, touchAction: 'none' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <img
                  src={cropImageSrc}
                  alt="معاينة"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
                    setCropZoom(1);
                    setCropOffset({ x: 0, y: 0 });
                  }}
                  className="absolute pointer-events-none select-none"
                  style={{
                    width: renderedWidth,
                    height: renderedHeight,
                    left,
                    top,
                    maxWidth: 'none',
                    maxHeight: 'none',
                  }}
                  draggable={false}
                />
              </div>

              {/* Zoom Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-zinc-500">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span className="text-xs font-bold uppercase tracking-wider">تكبير</span>
                  </div>
                  <span className="text-xs font-bold text-orange-400">{Math.round(cropZoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={cropZoom}
                  onChange={handleZoomChange}
                  className="w-full accent-orange-500"
                />
              </div>

              {/* Crop Actions */}
              <div className="flex gap-2.5">
                <m.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => { setCropModalOpen(false); setCropImageSrc(null); }}
                  className="flex-1 py-2.5 rounded-xl border border-white/10 text-zinc-400 font-bold text-[13px] hover:text-white hover:border-white/20 transition-colors"
                >
                  إلغاء
                </m.button>
                <m.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleCropSave}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-black font-bold text-[13px]"
                >
                  Crop &amp; Save
                </m.button>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      <ChangeUsernameModal
        open={changeUsernameOpen}
        currentUsername={user.username}
        initialMethod={usernameAuthMethod}
        initialReauthToken={usernameReauthToken}
        onClose={() => setChangeUsernameOpen(false)}
      />
    </m.div>
  );
};
