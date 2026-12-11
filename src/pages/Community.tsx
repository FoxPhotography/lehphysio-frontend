import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { rankName } from '../utils/ranks';
import { textDir } from '../utils/format';
import { m, AnimatePresence } from 'framer-motion';
import { getNameColor, getFrameImage } from '../utils/helpers';
import { UserAvatar } from '../components/UserAvatar';
import { HighlightWrapper } from '../components/notifications/HighlightWrapper';
import { useNotifications } from '../context/NotificationContext';
import { formatChatText, filterChatTags, ChatTagItem } from '../utils/mentions';
import { 
  MessageSquare, 
  Lightbulb, 
  Trash2, 
  Check, 
  X, 
  CornerUpLeft, 
  Edit2, 
  Square,
  CheckSquare,
  ShieldAlert, 
  ChevronDown, 
  ThumbsUp, 
  Send,
  Clock,
  Heart,
  Flame,
  Smile,
  Keyboard,
  Frown,
  Zap,
  AlertTriangle,
  Plus,
  Copy,
  SmilePlus,
  Lock,
  ImagePlus,
  Mic,
  VolumeX
} from 'lucide-react';
import { useCountdown } from '../utils/countdown';
import { EmojiPickerPopover } from '../components/common/EmojiPickerPopover';
import { ImageCropModal } from '../components/common/ImageCropModal';
import { VoiceNoteRecorder } from '../components/chat/VoiceNoteRecorder';
import { VoiceNotePlayer } from '../components/chat/VoiceNotePlayer';
import { chatService } from '../services/chatService';
import { API_BASE } from '../services/api';
import { ReactionSummary, ReactionBurst, MessageActionOverlay, ReactionDetailsSheet, type MessageAction } from '../components/chat/ChatReactions';
import { StreakBubbleLayers, StreakName, StreakFlame } from '../components/streak/Streak';
import { getStreakTheme, streakVars } from '../utils/streakTheme';
import { cosmeticVisual } from '../utils/cosmetics';
import { playSound } from '../utils/soundEngine';
import { parseGameInvite, parseGameInviteTitle, joinGameRoomFromInvite } from '../utils/gameInvite';
import { QUICK_REACTIONS, normalizeEmoji } from '../utils/chatReactions';
import { copyToClipboard } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { gameService } from '../services/gameService';

interface CommunityProps {
  user: any;
  onlineCount: number;
  chatMessages: any[];
  isFindingTargetMessage?: boolean;
  isMultiSelectMode: boolean;
  setIsMultiSelectMode: (val: boolean) => void;
  selectedMessageIds: number[];
  setSelectedMessageIds: React.Dispatch<React.SetStateAction<number[]>>;
  swipeTranslateX: { [key: number]: number };
  swipeMessageIdRef: React.MutableRefObject<number | null>;
  replyingTo: any;
  setReplyingTo: (val: any) => void;
  replyingToSuggestion?: any;
  setReplyingToSuggestion?: (val: any) => void;
  editingMessage: any;
  setEditingMessage: (val: any) => void;
  chatInput: string;
  setChatInput: (val: string | ((prev: string) => string)) => void;
  handleSendChatMessage: (
    e: React.FormEvent,
    text?: string,
    media?: { image_url?: string | null; audio_url?: string | null; audio_duration?: number }
  ) => void;
  setCurrentPage: (page: string) => void;
  activeContextMenu: any;
  setActiveContextMenu: (val: any) => void;
  handleChatContextMenu: (e: React.MouseEvent, msg: any) => void;
  handleChatTouchStart: (e: React.TouchEvent, msg: any) => void;
  handleChatTouchMove: (e: React.TouchEvent, msg: any) => void;
  handleChatTouchEnd: (e: React.TouchEvent, msg: any) => void;
  handleToggleReaction: (messageId: number, emoji: string) => void;
  handleDeleteMessage: (messageId: number) => void;
  handleBulkDeleteMessages: () => void;
  suggestions: any[];
  handleCreateSuggestion: (title: string, content: string, imageUrl?: string | null, isPrivate?: boolean) => void;
  handleUploadImage?: (file: File) => Promise<string | null>;
  handleUpvoteSuggestion: (id: number) => void;
  handleOpenModerationModal: (username: string, userId: number) => void;
  handleDeleteSuggestion: (id: number) => void;
  handleEditSuggestion: (id: number, title: string, content: string) => Promise<void>;
  handleCancelSuggestionRevision: (id: number) => Promise<void>;
  usernames?: any[];
  getAvatarFrameClass?: () => string;
  equippedFrame?: string;
  loadOlderMessages?: (beforeId: string) => void;
  isLoadingOlder?: boolean;
  hasMoreChat?: boolean;
  isRefreshingChat?: boolean;
  handleOpenReportModal?: (type: 'post' | 'comment' | 'message', id: number, preview?: string) => void;
  xpSettings?: any;
}

// Helper to strip emojis from names
const stripEmojis = (str: string) => {
  if (!str) return '';
  return str.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF]/g, '').trim();
};

export const Community: React.FC<CommunityProps> = ({
  user,
  onlineCount,
  chatMessages,
  isFindingTargetMessage,
  isMultiSelectMode,
  setIsMultiSelectMode,
  selectedMessageIds,
  setSelectedMessageIds,
  swipeTranslateX,
  swipeMessageIdRef,
  replyingTo,
  setReplyingTo,
  replyingToSuggestion,
  setReplyingToSuggestion,
  editingMessage,
  setEditingMessage,
  chatInput,
  setChatInput,
  handleSendChatMessage,
  setCurrentPage,
  activeContextMenu,
  setActiveContextMenu,
  handleChatContextMenu,
  handleChatTouchStart,
  handleChatTouchMove,
  handleChatTouchEnd,
  handleToggleReaction,
  handleDeleteMessage,
  handleBulkDeleteMessages,
  suggestions,
  handleCreateSuggestion,
  handleUploadImage,
  handleUpvoteSuggestion,
  handleOpenModerationModal,
  handleDeleteSuggestion,
  handleEditSuggestion,
  handleCancelSuggestionRevision,
  usernames = [],
  getAvatarFrameClass,
  equippedFrame,
  loadOlderMessages,
  isLoadingOlder = false,
  hasMoreChat = true,
  isRefreshingChat = false,
  handleOpenReportModal,
  xpSettings = {}
}) => {

  const getFrameClass = (frameName: string) => {
    if (frameName === 'gold-glow') return 'avatar-frame-gold-glow';
    if (frameName === 'neon-ring') return 'avatar-frame-neon-ring';
    return '';
  };
  
  const [showScrollDownBtn, setShowScrollDownBtn] = useState(false);
  // Last message this person actually saw (kept per account on this device)
  const lastReadKey = `chat_last_read_${user?.id ?? 'guest'}`;
  const lastReadRef = useRef<number>(Number(localStorage.getItem(lastReadKey)) || 0);
  const [lastRead, setLastRead] = useState<number>(lastReadRef.current);
  const [firstUnreadId, setFirstUnreadId] = useState<number | null>(null);
  const pendingJumpRef = useRef(false);
  useEffect(() => {
    // Account became known / changed → load that account's marker
    const v = Number(localStorage.getItem(lastReadKey)) || 0;
    lastReadRef.current = v;
    setLastRead(v);
  }, [lastReadKey]);
  const markRead = (id: number) => {
    if (!(id > lastReadRef.current)) return;
    lastReadRef.current = id;
    setLastRead(id);
    try { localStorage.setItem(lastReadKey, String(id)); } catch { /* ignore */ }
  };
  const [activeSubTab, setActiveSubTab] = useState<'chat' | 'suggestions'>('chat');
  const [suggTitle, setSuggTitle] = useState('');
  const [suggContent, setSuggContent] = useState('');
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const [isInputFocused, setIsInputFocused] = useState(false);

  // Online Game Challenge Invites in Chat: Closed / Finished tracking
  const socket = useSocket();
  const [closedRooms, setClosedRooms] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!socket) return;
    const handleRoomClosed = (data: { roomCode: string }) => {
      if (data?.roomCode) {
        setClosedRooms(prev => ({ ...prev, [data.roomCode.toUpperCase()]: true }));
      }
    };
    socket.on('game_room_closed', handleRoomClosed);
    socket.on('game_deleted', handleRoomClosed);
    return () => {
      socket.off('game_room_closed', handleRoomClosed);
      socket.off('game_deleted', handleRoomClosed);
    };
  }, [socket]);

  useEffect(() => {
    const onRoomClosedEvent = (e: Event) => {
      const code = (e as CustomEvent).detail?.code;
      if (code) {
        setClosedRooms(prev => ({ ...prev, [String(code).toUpperCase()]: true }));
      }
    };
    window.addEventListener('game-room-closed-event', onRoomClosedEvent);
    return () => window.removeEventListener('game-room-closed-event', onRoomClosedEvent);
  }, []);

  useEffect(() => {
    const codesToCheck = new Set<string>();
    chatMessages.forEach(m => {
      const code = parseGameInvite(m.message);
      if (code && closedRooms[code] === undefined) {
        codesToCheck.add(code);
      }
    });

    if (codesToCheck.size === 0) return;

    codesToCheck.forEach(async (code) => {
      try {
        const res = await gameService.checkRoom(code);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.isClosed) {
          setClosedRooms(prev => ({ ...prev, [code]: true }));
        } else {
          setClosedRooms(prev => ({ ...prev, [code]: false }));
        }
      } catch {
        // ignore network error
      }
    });
  }, [chatMessages]);
  
  // Suggestion editing & form states
  const [showSuggForm, setShowSuggForm] = useState(false);
  const [suggImageUrl, setSuggImageUrl] = useState<string | null>(null);
  const [suggIsPrivate, setSuggIsPrivate] = useState(false);
  const [isUploadingSuggImage, setIsUploadingSuggImage] = useState(false);
  const [editingSuggId, setEditingSuggId] = useState<number | null>(null);
  const [editSuggTitle, setEditSuggTitle] = useState('');
  const [editSuggContent, setEditSuggContent] = useState('');

  // Mentions autocomplete state
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const [showMentionSuggestions, setShowMentionSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);

  // Hash tags autocomplete state (#)
  const [hashSearch, setHashSearch] = useState('');
  const [hashStartIndex, setHashStartIndex] = useState(-1);
  const [showHashSuggestions, setShowHashSuggestions] = useState(false);
  const [activeHashIdx, setActiveHashIdx] = useState(0);

  // Emoji picker states
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<number | null>(null);

  // Chat media states (Voice Note + Image Crop/Compress + Lightbox)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isVoiceLocked, setIsVoiceLocked] = useState(false);
  const [voiceActionSignal, setVoiceActionSignal] = useState<'send' | 'cancel' | null>(null);
  const voiceGestureRef = useRef<HTMLDivElement | null>(null);
  const voiceGestureCleanupRef = useRef<(() => void) | null>(null);
  const [chatCropSrc, setChatCropSrc] = useState<string | null>(null);
  const [chatCropFileName, setChatCropFileName] = useState<string>('chat-image.jpg');
  const [pendingChatImage, setPendingChatImage] = useState<string | null>(null);
  const [isUploadingChatImage, setIsUploadingChatImage] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const chatImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      voiceGestureCleanupRef.current?.();
    };
  }, []);

  const resetVoiceState = () => {
    voiceGestureCleanupRef.current?.();
    voiceGestureCleanupRef.current = null;
    if (voiceGestureRef.current) {
      voiceGestureRef.current.style.setProperty('--cancel-p', '0');
      voiceGestureRef.current.style.setProperty('--lock-p', '0');
    }
    setIsRecordingVoice(false);
    setIsVoiceLocked(false);
    setVoiceActionSignal(null);
  };

  const startVoiceHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    voiceGestureCleanupRef.current?.();

    const startX = e.clientX;
    const startY = e.clientY;
    let settled = false;

    setIsRecordingVoice(true);
    setIsVoiceLocked(false);
    setVoiceActionSignal(null);

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      voiceGestureCleanupRef.current = null;
    };

    const onMove = (ev: PointerEvent) => {
      if (settled) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const cancelProg = Math.min(1, Math.max(0, dx / 75));
      const lockProg = Math.min(1, Math.max(0, -dy / 60));

      if (voiceGestureRef.current) {
        voiceGestureRef.current.style.setProperty('--cancel-p', cancelProg.toFixed(3));
        voiceGestureRef.current.style.setProperty('--lock-p', lockProg.toFixed(3));
      }

      if (dx > 75) {
        settled = true;
        if (navigator.vibrate) navigator.vibrate(35);
        setVoiceActionSignal('cancel');
        cleanup();
      } else if (dy < -60) {
        settled = true;
        if (navigator.vibrate) navigator.vibrate(25);
        if (voiceGestureRef.current) {
          voiceGestureRef.current.style.setProperty('--cancel-p', '0');
          voiceGestureRef.current.style.setProperty('--lock-p', '0');
        }
        setIsVoiceLocked(true);
        cleanup();
      }
    };

    const onUp = () => {
      if (settled) return;
      settled = true;
      if (voiceGestureRef.current) {
        voiceGestureRef.current.style.setProperty('--cancel-p', '0');
        voiceGestureRef.current.style.setProperty('--lock-p', '0');
      }
      setVoiceActionSignal('send');
      cleanup();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    voiceGestureCleanupRef.current = cleanup;
  };

  // Reactions UX: double-tap ❤️, floating burst, "who reacted" sheet
  const { showToast, changePage, fetchUserProfile, token } = useAuth();
  const isMuted = user?.is_muted === 1;
  const muteCountdown = useCountdown(isMuted ? user?.mute_expires_at : null, fetchUserProfile);

  // Mention suggestions; owners / admins also get "@all" (notifies everyone)
  const canMentionAll = user?.role === 'owner' || user?.role === 'admin';
  const getMentionSuggestions = (): any[] => {
    const q = (mentionSearch || '').toLowerCase();
    const list = (usernames || []).filter((u: any) => u.username.toLowerCase().includes(q) && u.username !== user?.username);
    return canMentionAll && 'all'.startsWith(q) ? [{ username: 'all', isAll: true }, ...list] : list;
  };

  // Tap an avatar / name → that person's public profile
  const openProfile = (username: string) => {
    if (!username || isMultiSelectMode) return;
    changePage('public-profile', { username });
  };

  // Day separators: النهارده / امبارح / date
  const dayLabel = (d: Date) => {
    const today = new Date();
    const yesterday = new Date(Date.now() - 86400000);
    if (d.toDateString() === today.toDateString()) return 'النهارده';
    if (d.toDateString() === yesterday.toDateString()) return 'امبارح';
    return d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  const [reactionBurst, setReactionBurst] = useState<{ id: number; emoji: string; key: number } | null>(null);
  const [reactionDetailsMsgId, setReactionDetailsMsgId] = useState<number | null>(null);
  const lastTapRef = useRef<{ id: number; t: number } | null>(null);

  const reactTo = (msg: any, emoji: string) => {
    if (!user || !msg || msg.id < 0) return;
    const mine = (msg.reactions || []).find((r: any) => r.userReacted);
    const removing = mine && normalizeEmoji(mine.emoji) === emoji;
    handleToggleReaction(msg.id, emoji);
    if (!removing) {
      setReactionBurst({ id: msg.id, emoji, key: Date.now() });
      setTimeout(() => setReactionBurst(b => (b && b.id === msg.id ? null : b)), 650);
    }
  };

  const openMessageMenu = (msg: any) => {
    if (!user) return;
    setActiveContextMenu({ messageId: msg.id, msg, x: 0, y: 0 });
  };

  const avatarFor = (username: string) => (usernames || []).find((u: any) => u.username === username);

  // ── Multi-select helpers ──
  const exitSelection = () => { setIsMultiSelectMode(false); setSelectedMessageIds([]); };
  const selectedInOrder = () => chatMessages.filter((m: any) => selectedMessageIds.includes(m.id));
  const copySelected = async () => {
    const msgs = selectedInOrder();
    if (msgs.length === 0) return;
    const text = msgs.length === 1 ? msgs[0].message : msgs.map((m: any) => `${m.username}: ${m.message}`).join('\n');
    try { await copyToClipboard(text); showToast(msgs.length === 1 ? 'اتنسخت الرسالة 📋' : `اتنسخت ${msgs.length} رسايل 📋`); } catch { showToast('معرفناش ننسخ'); }
    exitSelection();
  };
  const replyToSelected = () => {
    const [msg] = selectedInOrder();
    if (msg) setReplyingTo({ id: msg.id, username: msg.username, message: msg.message });
    exitSelection();
    setTimeout(() => document.getElementById('community-chat-input')?.focus(), 50);
  };

  // Deselecting the last message leaves selection mode (WhatsApp behaviour)
  useEffect(() => {
    if (isMultiSelectMode && selectedMessageIds.length === 0) setIsMultiSelectMode(false);
  }, [isMultiSelectMode, selectedMessageIds.length]);

  // Long-press while selecting shouldn't open the reactions menu
  useEffect(() => {
    if (isMultiSelectMode && activeContextMenu) setActiveContextMenu(null);
  }, [isMultiSelectMode, activeContextMenu]);

  const { deepLinkTarget, setDeepLinkTarget } = useNotifications();

  // Windowed rendering: only the newest messages are in the DOM. Scrolling to the top
  // reveals more from memory first, then asks the server for older ones.
  // Typing stays local to this page: the shared chatInput (owned by App) is only
  // touched on send / edit, so a keystroke no longer re-renders the whole app.
  const [draft, setDraft] = useState(chatInput);
  useEffect(() => { setDraft(chatInput); }, [chatInput]);

  const CHAT_WINDOW_STEP = 60;
  const [renderLimit, setRenderLimit] = useState(CHAT_WINDOW_STEP);
  const visibleMessages = chatMessages.length > renderLimit ? chatMessages.slice(-renderLimit) : chatMessages;

  // ── Scroll anchoring ──────────────────────────────────────────────────────
  // The chat always opens on the newest message, and follows new messages when
  // you sent them or were already at the bottom (like WhatsApp / Messenger).
  // This lives here (not in App) because the page is code-split: App's effect
  // used to run before this list existed, so the chat opened at the top.
  const nearBottomRef = useRef(true);
  const lastMsgIdRef = useRef<any>(null);
  const visibleRef = useRef<any[]>([]);
  visibleRef.current = visibleMessages;
  const isUnread = (m: any) => Number(m.id) > lastReadRef.current && m.username !== user?.username;
  const unreadBelow = React.useMemo(
    () => chatMessages.reduce((n: number, m: any) => n + (Number(m.id) > lastRead && m.username !== user?.username ? 1 : 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chatMessages, lastRead, user?.username]
  );
  // Everything whose bottom edge has scrolled into view counts as read → the counter drops as you go down
  const updateRead = () => {
    const el = document.getElementById('pl-chat-feed');
    if (!el) return;
    const bottom = el.getBoundingClientRect().bottom + 2;
    let seen = lastReadRef.current;
    for (const m of visibleRef.current) {
      const id = Number(m.id);
      if (!(id > lastReadRef.current)) continue;
      const node = document.getElementById(`chat-msg-${m.id}`);
      if (!node) continue;
      if (node.getBoundingClientRect().bottom <= bottom) seen = Math.max(seen, id);
      else break;
    }
    markRead(seen);
  };
  const markAllRead = () => {
    const ids = visibleRef.current.map((m: any) => Number(m.id)).filter((n: number) => n > 0);
    if (ids.length) markRead(Math.max(...ids));
  };
  // Park the feed on the "رسايل جديدة" line instead of the newest message
  const jumpToFirstUnread = () => {
    const el = document.getElementById('pl-chat-feed');
    const line = document.getElementById('chat-new-divider');
    if (!el || !line) return false;
    const place = () => {
      const l = document.getElementById('chat-new-divider');
      if (l) el.scrollTop += l.getBoundingClientRect().top - el.getBoundingClientRect().top - 10;
    };
    place();
    requestAnimationFrame(place);
    setTimeout(place, 250);
    return true;
  };
  useLayoutEffect(() => {
    if (pendingJumpRef.current && jumpToFirstUnread()) pendingJumpRef.current = false;
  });
  const scrollFeedToBottom = () => {
    const el = document.getElementById('pl-chat-feed');
    if (!el) return;
    markAllRead();
    el.scrollTop = el.scrollHeight;
    // Once more after fonts/avatars settle the final heights
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    setTimeout(() => { if (nearBottomRef.current) el.scrollTop = el.scrollHeight; }, 250);
  };
  useLayoutEffect(() => {
    if (activeSubTab !== 'chat' || deepLinkTarget?.type === 'chat_message') return;
    // Switching into the chat tab: stay at the first unread message if any
    const unread = visibleRef.current.filter(isUnread);
    if (unread.length > 0) {
      setFirstUnreadId(Number(unread[0].id));
      nearBottomRef.current = false;
      pendingJumpRef.current = true;
      setShowScrollDownBtn(true);
      return;
    }
    nearBottomRef.current = true;
    scrollFeedToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubTab]);
  useLayoutEffect(() => {
    if (activeSubTab !== 'chat') return;
    const last = visibleMessages[visibleMessages.length - 1];
    const lastId = last?.id ?? null;
    if (lastId === lastMsgIdRef.current) return;
    const isFirstLoad = lastMsgIdRef.current === null;
    lastMsgIdRef.current = lastId;
    const mine = !!(last && user && last.username === user.username);
    if (deepLinkTarget?.type === 'chat_message' && !mine) return;
    if (mine) { setFirstUnreadId(null); nearBottomRef.current = true; scrollFeedToBottom(); return; }
    if (!(isFirstLoad || nearBottomRef.current)) return; // reading older messages: only the counter grows
    // First visit on this device → nothing to catch up on, start at the newest message
    if (lastReadRef.current === 0) { scrollFeedToBottom(); return; }
    const unread = chatMessages.filter(isUnread);
    // Any unread messages → park at the first unread one so user can read them in order
    if (unread.length > 0) {
      const firstId = Number(unread[0].id);
      const idxFromEnd = chatMessages.length - chatMessages.indexOf(unread[0]);
      if (idxFromEnd > renderLimit) setRenderLimit(idxFromEnd + 5);
      setFirstUnreadId(firstId);
      nearBottomRef.current = false;
      pendingJumpRef.current = true;
      setShowScrollDownBtn(true);
    } else {
      scrollFeedToBottom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleMessages, activeSubTab]);
  useEffect(() => {
    // A deep link may point at an older message: render everything we have so it can be found.
    if (deepLinkTarget?.type === 'chat_message') setRenderLimit(Number.MAX_SAFE_INTEGER);
  }, [deepLinkTarget]);

  const selectedMessages = chatMessages.filter(msg => selectedMessageIds.includes(msg.id));
  const canDeleteSelected = !!user && (
    user.role === 'admin' || 
    user.role === 'owner' || 
    selectedMessages.every(msg => msg.username === user.username)
  );

  // Track exact visual viewport height to support mobile virtual keyboards
  useEffect(() => {
    if (!window.visualViewport) return undefined;

    const handleResize = () => {
      if (window.visualViewport) {
        setViewportHeight(window.visualViewport.height);
      }
    };

    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);
    
    // Set initial height
    setViewportHeight(window.visualViewport.height);

    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, []);

  // Manage keyboard-open body class to hide bottom navigation globally
  useEffect(() => {
    if (isInputFocused && window.innerWidth < 768) {
      document.body.classList.add('keyboard-open');
    } else {
      document.body.classList.remove('keyboard-open');
    }
    return () => {
      document.body.classList.remove('keyboard-open');
    };
  }, [isInputFocused]);

  // Lock body scroll on mobile for community page to prevent overscroll bounce/chaining
  useEffect(() => {
    if (window.innerWidth < 768) {
      const origHtmlOverflow = document.documentElement.style.overflow;
      const origBodyOverflow = document.body.style.overflow;
      const origBodyPosition = document.body.style.position;
      const origBodyWidth = document.body.style.width;
      const origBodyHeight = document.body.style.height;

      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
      document.body.style.height = '100%';

      return () => {
        document.documentElement.style.overflow = origHtmlOverflow;
        document.body.style.overflow = origBodyOverflow;
        document.body.style.position = origBodyPosition;
        document.body.style.width = origBodyWidth;
        document.body.style.height = origBodyHeight;
      };
    }
    return undefined;
  }, []);

  // Auto-switch to chat tab if we have a chat deep link target
  useEffect(() => {
    if (deepLinkTarget?.type === 'chat_message') {
      setActiveSubTab('chat');
    }
  }, [deepLinkTarget]);

  // Scroll to and highlight message from URL param ?msg=X, hash, or deepLinkTarget
  useEffect(() => {
    if (activeSubTab === 'chat' && chatMessages.length > 0) {
      const searchParams = new URLSearchParams(window.location.search);
      const msgIdStr = searchParams.get('msg');
      const hashMatch = window.location.hash.match(/#(?:chat-msg-|message-)?(\d+)/);
      const msgId = msgIdStr 
        ? parseInt(msgIdStr, 10) 
        : (hashMatch 
            ? parseInt(hashMatch[1], 10) 
            : (deepLinkTarget?.type === 'chat_message' ? Number(deepLinkTarget.messageId) : null));

      if (msgId) {
        const exists = chatMessages.some(m => m.id === msgId);
        if (exists) {
          setTimeout(() => {
            const el = document.getElementById(`chat-msg-${msgId}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              
              // Apply yellow highlight animation
              el.classList.add('notification-highlight-yellow');
              setTimeout(() => {
                el.classList.remove('notification-highlight-yellow');
              }, 3000);

              if (deepLinkTarget) setDeepLinkTarget(null);
              // Clear URL hash/query parameters to avoid scroll loops
              window.history.replaceState({}, '', '/chat');
            }
          }, 100);
        }
      }
    }
  }, [chatMessages, activeSubTab, deepLinkTarget, setDeepLinkTarget]);

  // Select suggestions sub-tab automatically if tab=suggestions is in the URL
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('tab') === 'suggestions') {
      setActiveSubTab('suggestions');
    }
  }, []);

  // Suggestion notification: switch to the suggestions tab (even if already on this page) and flash the card
  useEffect(() => {
    if (deepLinkTarget?.type !== 'suggestion') return undefined;
    setActiveSubTab('suggestions');
    const id = deepLinkTarget.suggestionId;
    const t = setTimeout(() => {
      const el = id ? document.getElementById(`suggestion-${id}`) : null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('deeplink-card-highlight');
        setTimeout(() => el.classList.remove('deeplink-card-highlight'), 3500);
      }
      setDeepLinkTarget(null);
    }, 450);
    return () => clearTimeout(t);
  }, [deepLinkTarget, suggestions]);

  const renderTextWithMentions = (text: string) => {
    return formatChatText(text, usernames, 'text-yellow-400 font-extrabold hover:underline cursor-pointer transition-colors', {
      onMentionClick: openProfile,
      onTagClick: (item: ChatTagItem) => {
        if (item.kind === 'channel') {
          if (item.target === 'suggestions') {
            setActiveSubTab('suggestions');
            window.history.replaceState({}, '', '/chat?tab=suggestions');
          }
        } else if (item.kind === 'page') {
          changePage(item.target);
        } else if (item.kind === 'game') {
          changePage('games', { game: item.target });
        }
      },
      onChannelClick: () => {
        setActiveSubTab('suggestions');
        window.history.replaceState({}, '', '/chat?tab=suggestions');
      },
      onGameClick: (gameTagTarget: string) => {
        changePage('games', { game: gameTagTarget });
      },
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setDraft(value);
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;

    const selectionStart = e.target.selectionStart || 0;
    const textBeforeCursor = value.substring(0, selectionStart);
    
    // Check for @ mentions and # hashtags
    const lastAtIdx = textBeforeCursor.lastIndexOf('@');
    const lastHashIdx = textBeforeCursor.lastIndexOf('#');

    if (lastHashIdx > lastAtIdx && lastHashIdx !== -1) {
      const isStartOrAfterSpace = lastHashIdx === 0 || textBeforeCursor[lastHashIdx - 1] === ' ' || textBeforeCursor[lastHashIdx - 1] === '\n';
      const textAfterHash = textBeforeCursor.substring(lastHashIdx + 1);

      if (isStartOrAfterSpace && !textAfterHash.includes('\n') && textAfterHash.length <= 25) {
        setHashSearch(textAfterHash);
        setHashStartIndex(lastHashIdx);
        setShowHashSuggestions(true);
        setActiveHashIdx(0);
        setShowMentionSuggestions(false);
        return;
      }
    } else if (lastAtIdx !== -1) {
      const isStartOrAfterSpace = lastAtIdx === 0 || textBeforeCursor[lastAtIdx - 1] === ' ' || textBeforeCursor[lastAtIdx - 1] === '\n';
      const textAfterAt = textBeforeCursor.substring(lastAtIdx + 1);
      
      if (isStartOrAfterSpace && !textAfterAt.includes(' ')) {
        setMentionSearch(textAfterAt);
        setMentionStartIndex(lastAtIdx);
        setShowMentionSuggestions(true);
        setActiveSuggestionIdx(0);
        setShowHashSuggestions(false);
        return;
      }
    }
    
    setShowMentionSuggestions(false);
    setShowHashSuggestions(false);
  };

  const handleSelectHashTag = (targetTag: string) => {
    if (hashStartIndex === -1) return;
    const value = draft;
    const inserted = `${targetTag} `;
    const selectionStart = hashStartIndex + inserted.length;
    const newValue = 
      value.substring(0, hashStartIndex) + 
      inserted + 
      value.substring(hashStartIndex + hashSearch.length + 1);
    
    setDraft(newValue);
    setShowHashSuggestions(false);
    setActiveHashIdx(0);
    
    setTimeout(() => {
      const inputEl = document.getElementById('community-chat-input') as HTMLTextAreaElement;
      if (inputEl) {
        inputEl.focus();
        inputEl.setSelectionRange(selectionStart, selectionStart);
      }
    }, 50);
  };

  const handleSelectMention = (targetUsername: string) => {
    if (mentionStartIndex === -1) return;
    const value = draft;
    const selectionStart = mentionStartIndex + targetUsername.length + 2; 
    const newValue = 
      value.substring(0, mentionStartIndex) + 
      `@${targetUsername} ` + 
      value.substring(mentionStartIndex + mentionSearch.length + 1);
    
    setDraft(newValue);
    setShowMentionSuggestions(false);
    setActiveSuggestionIdx(0);
    
    setTimeout(() => {
      const inputEl = document.getElementById('community-chat-input') as HTMLTextAreaElement;
      if (inputEl) {
        inputEl.focus();
        inputEl.setSelectionRange(selectionStart, selectionStart);
      }
    }, 50);
  };

  const submitSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggTitle.trim() || !suggContent.trim()) return;
    handleCreateSuggestion(suggTitle, suggContent, suggImageUrl, suggIsPrivate);
    setSuggTitle('');
    setSuggContent('');
    setSuggImageUrl(null);
    setSuggIsPrivate(false);
  };

  const sortedSuggestions = useMemo(() => {
    return [...(suggestions || [])].sort((a: any, b: any) => {
      const implDiff = Number(Boolean(a.is_implemented)) - Number(Boolean(b.is_implemented));
      if (implDiff !== 0) return implDiff;
      const voteDiff = (b.upvotes || 0) - (a.upvotes || 0);
      if (voteDiff !== 0) return voteDiff;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  }, [suggestions]);

  // Fast + smooth jump to the newest message: far away → snap close first,
  // then a short ease-out glide (native smooth scroll is slow over long chats)
  const scrollAnimRef = useRef(0);
  const handleScrollToBottom = () => {
    const el = document.getElementById('pl-chat-feed');
    if (!el) return;
    cancelAnimationFrame(scrollAnimRef.current);
    nearBottomRef.current = true;
    markAllRead();
    const target = () => el.scrollHeight - el.clientHeight;
    if (target() - el.scrollTop > el.clientHeight * 1.5) el.scrollTop = target() - el.clientHeight * 1.5;
    const from = el.scrollTop;
    const start = performance.now();
    const DURATION = 280;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      const eased = 1 - Math.pow(1 - t, 3);
      el.scrollTop = from + (target() - from) * eased;
      if (t < 1) scrollAnimRef.current = requestAnimationFrame(step);
    };
    scrollAnimRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="w-full max-w-none px-0 pb-0 text-start md:h-[calc(100dvh-var(--spacing-nav)-env(safe-area-inset-bottom,0px))] xl:h-dvh pt-[calc(4rem+env(safe-area-inset-top,0px))] xl:pt-0"
      style={{
        height: window.innerWidth < 768
          ? `${viewportHeight - (isInputFocused ? 0 : (document.querySelector('nav[aria-label]') as HTMLElement | null)?.offsetHeight ?? 72)}px`
          : undefined
      }}>
      <div className="glass-card p-0 md:p-4 flex flex-col h-full relative overflow-hidden border-0 rounded-none">
        
        {/* Sub tab switcher */}
        <div className="flex gap-2 p-3 md:p-0 md:mb-3 shrink-0 border-b border-zinc-900/80 md:border-0">
          <button 
            type="button" 
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs cursor-pointer transition-all duration-200 flex items-center justify-center gap-2 ${
              activeSubTab === 'chat' 
                ? 'bg-gradient-to-r from-brand-orange to-brand-amber text-black shadow-orange-glow' 
                : 'bg-zinc-900/40 text-zinc-400 border border-zinc-800/80 hover:text-white'
            }`} 
            onClick={() => setActiveSubTab('chat')}
          >
            {isRefreshingChat ? (
              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" aria-label="بنحدّث" />
            ) : (
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">الشات العام</span>
            <span className="sm:hidden">الشات</span>
            <span
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-black ${
                activeSubTab === 'chat' ? 'bg-black/15 text-black' : 'bg-emerald-500/10 text-emerald-400'
              }`}
              aria-label={`${onlineCount} أونلاين`}
              title={`${onlineCount} أونلاين`}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${activeSubTab === 'chat' ? 'bg-emerald-700' : 'bg-emerald-500'}`} />
              </span>
              <span dir="ltr" className="tabular-nums">{onlineCount}</span>
            </span>
          </button>
          <button 
            type="button" 
            className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs cursor-pointer transition-all duration-200 flex items-center justify-center gap-2 ${
              activeSubTab === 'suggestions' 
                ? 'bg-gradient-to-r from-brand-orange to-brand-amber text-black shadow-orange-glow' 
                : 'bg-zinc-900/40 text-zinc-400 border border-zinc-800/80 hover:text-white'
            }`} 
            onClick={() => setActiveSubTab('suggestions')}
          >
            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">لوحة الاقتراحات</span>
            <span className="sm:hidden">الاقتراحات</span>
          </button>
        </div>

        {activeSubTab === 'chat' ? (
          <>
            {/* Selection bar */}
            <AnimatePresence initial={false}>
              {isMultiSelectMode && (
                <m.div
                  initial={{ opacity: 0, y: -10, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto', marginBottom: 10 }}
                  exit={{ opacity: 0, y: -10, height: 0, marginBottom: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="mx-3 md:mx-0 shrink-0 overflow-hidden"
                >
                  <div className="flex items-center gap-2 rounded-2xl bg-zinc-900/95 border border-zinc-800 shadow-lg shadow-black/40 ps-1.5 pe-1.5 py-1.5">
                    <button
                      type="button"
                      onClick={exitSelection}
                      aria-label="إلغاء التحديد"
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <m.span
                          key={selectedMessageIds.length}
                          initial={{ y: 10, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: -10, opacity: 0 }}
                          transition={{ duration: 0.16 }}
                          className="text-lg font-black text-white tabular-nums leading-none"
                        >
                          {selectedMessageIds.length}
                        </m.span>
                      </AnimatePresence>
                      <span className="text-xs font-bold text-zinc-400 truncate">
                        {selectedMessageIds.length === 1 ? 'رسالة متحددة' : 'رسايل متحددة'}
                      </span>
                    </div>

                    <div className="ms-auto flex items-center gap-1">
                      {selectedMessageIds.length === 1 && (
                        <button
                          type="button"
                          onClick={replyToSelected}
                          aria-label="رد"
                          title="رد"
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
                        >
                          <CornerUpLeft className="w-[18px] h-[18px] rtl:-scale-x-100" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={copySelected}
                        disabled={selectedMessageIds.length === 0}
                        aria-label="نسخ"
                        title="نسخ"
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors disabled:opacity-40"
                      >
                        <Copy className="w-[18px] h-[18px]" />
                      </button>
                      {canDeleteSelected && (
                        <button
                          type="button"
                          onClick={handleBulkDeleteMessages}
                          disabled={selectedMessageIds.length === 0}
                          className="h-9 px-3 rounded-xl flex items-center gap-1.5 bg-red-500/15 text-red-400 hover:bg-red-500/25 border border-red-500/25 text-xs font-black cursor-pointer transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>

            {/* Chat Messages Feed */}
            <div 
              id="pl-chat-feed" 
              onScroll={(e) => {
                const el = e.currentTarget;
                const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
                nearBottomRef.current = distance < 120;
                const isUp = distance > 150;
                if (isUp !== showScrollDownBtn) setShowScrollDownBtn(isUp);
                updateRead();

                // Infinite scroll up: reveal cached messages first, then fetch older ones
                if (el.scrollTop === 0 && chatMessages.length > renderLimit) {
                  const prevHeight = el.scrollHeight;
                  setRenderLimit((n) => n + CHAT_WINDOW_STEP);
                  requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - prevHeight; });
                  return;
                }
                if (el.scrollTop === 0 && !isLoadingOlder && hasMoreChat && loadOlderMessages) {
                  setRenderLimit((n) => n + 30);
                  const oldestMsg = chatMessages[0];
                  if (oldestMsg && oldestMsg.id) {
                    loadOlderMessages(oldestMsg.id);
                  }
                }
              }}
              className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-4 py-2 px-3 md:px-1 pb-2"
              style={{ 
                WebkitOverflowScrolling: 'touch',
                overscrollBehavior: 'contain'
              }}
            >
              {isLoadingOlder && (
                <div className="flex items-center justify-center py-2 text-zinc-500 text-xs font-bold gap-2 shrink-0">
                  <div className="w-4 h-4 border-2 border-brand-orange border-t-transparent rounded-full animate-spin"></div>
                  <span>جاري تحميل الرسائل السابقة...</span>
                </div>
              )}

              {visibleMessages.map((msg: any, idx: number) => {
                const isMyMsg = user && msg.username === user.username;
                const isSelected = selectedMessageIds.includes(msg.id);

                // Telegram-style grouping: consecutive messages from one person within 5 minutes
                const msgTime = (x: any) => new Date(x?.created_at || x?.timestamp || 0).getTime();
                const sameDay = (a: any, b: any) => !!a && !!b && new Date(msgTime(a)).toDateString() === new Date(msgTime(b)).toDateString();
                const sameGroup = (a: any, b: any) =>
                  !!a && !!b && a.username === b.username && sameDay(a, b) && Math.abs(msgTime(b) - msgTime(a)) < 5 * 60 * 1000;
                const showDay = !sameDay(visibleMessages[idx - 1], msg) && msgTime(msg) > 0;
                const isFirstInGroup = !sameGroup(visibleMessages[idx - 1], msg);
                const isLastInGroup = !sameGroup(msg, visibleMessages[idx + 1]);

                // Sender's streak drives the bubble: 3+ days → animated bubble in their tier colours
                const streakDays = isMyMsg ? (user?.streak_count ?? msg.streak_count ?? 0) : (msg.streak_count || 0);
                const sTheme = getStreakTheme(streakDays);
                // Equipped shop cosmetics win over the automatic streak look
                const cos = isMyMsg ? (user?.cosmetics || msg.cosmetics) : msg.cosmetics;
                const bubbleCos = cosmeticVisual(cos?.bubble);
                const nameCos = cosmeticVisual(cos?.name);
                const fancyBubble = !!bubbleCos || streakDays >= 3;
                const bubbleTheme = bubbleCos || sTheme;
                const styledName = !!nameCos || streakDays >= 3;
                
                const tx = swipeTranslateX[msg.id] || 0;
                const isSwiping = swipeMessageIdRef.current === msg.id;
                const framePngUrl = getFrameImage(msg.equipped_frame);

                const toggleSelect = () => setSelectedMessageIds(prev => {
                  const removing = prev.includes(msg.id);
                  if (!removing && bubbleCos?.fx === 'kitties') playSound('kitty_purr');
                  return removing ? prev.filter(id => id !== msg.id) : [...prev, msg.id];
                });

                return (
                  <React.Fragment key={msg.id}>
                  {firstUnreadId !== null && Number(msg.id) === firstUnreadId && (
                    <div id="chat-new-divider" className="flex items-center gap-3 py-2 select-none" aria-label="رسايل جديدة">
                      <span className="flex-1 h-px bg-brand-orange/40" />
                      <span className="text-[11px] font-black text-brand-orange bg-brand-orange/10 border border-brand-orange/30 rounded-full px-3 py-1">رسايل جديدة</span>
                      <span className="flex-1 h-px bg-brand-orange/40" />
                    </div>
                  )}
                  {showDay && (
                    <div className="flex justify-center py-1 select-none" style={{ marginTop: idx === 0 ? 0 : 4 }}>
                      <span className="text-[11px] font-black text-zinc-300 bg-zinc-900/90 border border-zinc-800 rounded-full px-3 py-1 shadow-md backdrop-blur">
                        {dayLabel(new Date(msgTime(msg)))}
                      </span>
                    </div>
                  )}
                  <div 
                    // The whole row (not just the bubble) takes taps, long-press and swipe — like WhatsApp
                    className={`group/msg relative flex w-full px-1.5 py-1 -my-1 rounded-2xl select-none [-webkit-touch-callout:none] transition-colors duration-200 ${
                      isMultiSelectMode ? 'cursor-pointer ps-10' : ''
                    } ${isSelected ? 'bg-brand-orange/[0.10]' : isMultiSelectMode ? 'hover:bg-white/[0.02]' : ''}`}
                    style={{
                      justifyContent: isMyMsg ? 'flex-end' : 'flex-start',
                      marginTop: isFirstInGroup ? undefined : -16,
                    }}
                    onClick={() => {
                      if (isMultiSelectMode) {
                        toggleSelect();
                        return;
                      }
                      // Double-tap (or double-click) a message → quick ❤️
                      const now = Date.now();
                      const last = lastTapRef.current;
                      if (last && last.id === msg.id && now - last.t < 320) {
                        lastTapRef.current = null;
                        const mine = (msg.reactions || []).find((r: any) => r.userReacted);
                        // Only adds ❤️ when you have no reaction (or removes your ❤️) — never swaps another emoji
                        if (!mine) reactTo(msg, QUICK_REACTIONS[0]);
                        else if (normalizeEmoji(mine.emoji) === QUICK_REACTIONS[0]) reactTo(msg, QUICK_REACTIONS[0]);
                      } else {
                        lastTapRef.current = { id: msg.id, t: now };
                      }
                    }}
                    onContextMenu={(e) => { if (isMultiSelectMode) { e.preventDefault(); return; } handleChatContextMenu(e, msg); }}
                    onTouchStart={isMultiSelectMode ? undefined : (e) => handleChatTouchStart(e, msg)}
                    onTouchMove={isMultiSelectMode ? undefined : (e) => handleChatTouchMove(e, msg)}
                    onTouchEnd={isMultiSelectMode ? undefined : (e) => handleChatTouchEnd(e, msg)}
                  >
                    {/* Selection check (row start) */}
                    <AnimatePresence>
                      {isMultiSelectMode && (
                        <m.span
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                          className={`absolute start-2 top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full flex items-center justify-center border-2 transition-colors duration-150 ${
                            isSelected ? 'bg-brand-orange border-brand-orange shadow-[0_0_12px_rgba(255,106,0,0.45)]' : 'border-zinc-600 bg-zinc-950/60'
                          }`}
                          aria-hidden
                        >
                          <AnimatePresence>
                            {isSelected && (
                              <m.span
                                initial={{ scale: 0, rotate: -30 }}
                                animate={{ scale: 1, rotate: 0 }}
                                exit={{ scale: 0 }}
                                transition={{ type: 'spring', stiffness: 700, damping: 22 }}
                              >
                                <Check className="w-3.5 h-3.5 text-black" strokeWidth={3.5} />
                              </m.span>
                            )}
                          </AnimatePresence>
                        </m.span>
                      )}
                    </AnimatePresence>

                    <div
                      id={`chat-msg-${msg.id}`}
                      className="flex items-end gap-2.5 max-w-[85%] sm:max-w-[75%] min-w-0 relative rounded-2xl"
                      style={{ 
                        transform: `translateX(${tx}px)`,
                        transition: isSwiping ? 'none' : 'transform 0.3s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
                      }}
                    >
                      {/* Swipe indicators */}
                      {tx !== 0 && (
                        <div 
                          className="absolute flex items-center justify-center opacity-70 pointer-events-none"
                          style={{
                            right: tx < 0 ? '-35px' : 'auto',
                            left: tx > 0 ? '-35px' : 'auto',
                            transition: 'opacity 0.1s'
                          }}
                        >
                          <CornerUpLeft className="rtl:-scale-x-100 w-4.5 h-4.5 text-zinc-500" />
                        </div>
                      )}

                      {/* Other user's avatar — only next to the last message of a group */}
                      {!isMyMsg && (
                        <div className={`relative shrink-0 w-8 ${msg.reactions?.length ? 'mb-5' : ''}`}>
                          {isLastInGroup && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openProfile(msg.username); }}
                              onTouchStart={(e) => e.stopPropagation()}
                              aria-label={`بروفايل ${msg.username}`}
                              className="block rounded-full cursor-pointer active:scale-95 transition-transform"
                            >
                              <UserAvatar 
                                username={msg.username} 
                                avatarUrl={msg.avatar_url} 
                                equippedFrame={msg.equipped_frame} 
                                size={32} 
                              />
                            </button>
                          )}
                        </div>
                      )}

                      {/* Bubble */}
                      <div className={`flex flex-col min-w-0 max-w-full ${isMyMsg ? 'items-end' : 'items-start'}`}>
                        {/* Sender info — once per group, name in the sender's streak colour */}
                        {isFirstInGroup && (
                        <div className="flex items-center gap-1.5 mb-1 select-none">
                          {streakDays > 0 && <StreakFlame days={streakDays} size={13} />}
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openProfile(msg.username); }}
                            onTouchStart={(e) => e.stopPropagation()}
                            className="text-2xs font-black cursor-pointer hover:underline underline-offset-2"
                            style={styledName ? undefined : { color: isMyMsg ? 'var(--color-brand-orange)' : getNameColor(msg.username) }}
                          >
                            {styledName ? <StreakName days={streakDays} override={nameCos}>{msg.username}</StreakName> : msg.username}
                          </button>
                          <span className="text-2xs font-bold bg-zinc-900 border border-zinc-800/80 text-zinc-400 px-1.5 py-0.5 rounded-md">
                            {msg.batch}
                          </span>
                          <span className="text-2xs text-zinc-500 font-semibold">
                            {msg.rank ? rankName(msg.rank) : ''}
                          </span>
                          {(msg.role === 'admin' || msg.role === 'owner') && (
                            <span className={`text-2xs font-black px-1.5 py-0.5 rounded-md uppercase border ${
                              msg.role === 'owner' ? 'border-brand-amber/30 text-brand-amber bg-brand-amber/5' : 'border-brand-orange/30 text-brand-orange bg-brand-orange/5'
                            }`}>
                              {msg.role === 'owner' ? 'المالك' : 'أدمن'}
                            </span>
                          )}
                        </div>
                        )}

                        {/* Text card bubble */}
                        <div className="relative max-w-full min-w-0">
                          <AnimatePresence>
                            {isSelected && bubbleCos?.fx === 'kitties' && (
                              <m.img
                                src={isMyMsg ? '/kitties/kitty-side-right.png' : '/kitties/kitty-side-left.png'}
                                alt=""
                                aria-hidden
                                draggable={false}
                                initial={{ opacity: 0, x: isMyMsg ? -20 : 20, rotate: isMyMsg ? -10 : 10, scale: 0.85 }}
                                animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
                                exit={{ opacity: 0, x: isMyMsg ? -14 : 14, scale: 0.85 }}
                                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                                className={`pointer-events-none select-none absolute top-1/2 -translate-y-1/2 w-12 h-12 sm:w-14 sm:h-14 object-contain z-20 drop-shadow-[0_4px_10px_rgba(192,132,252,0.55)] ${
                                  isMyMsg ? 'left-[calc(100%-5px)]' : 'right-[calc(100%-5px)]'
                                }`}
                              />
                            )}
                          </AnimatePresence>
                          <HighlightWrapper
                            isHighlighted={deepLinkTarget?.type === 'chat_message' && deepLinkTarget?.messageId === msg.id}
                            highlightColor="#FFB000"
                            className="rounded-2xl max-w-full min-w-0"
                          >
                          <div 
                            className={`px-3 py-2 rounded-2xl text-xs md:text-sm font-semibold shadow-lg text-start relative min-w-0 max-w-full overflow-hidden ${
                              isMyMsg
                                ? (isFirstInGroup ? 'rounded-se-none' : 'rounded-se-md')
                                : (isFirstInGroup ? 'rounded-ss-none' : 'rounded-ss-md')
                            } ${
                              fancyBubble
                                ? `streak-bubble streak-bubble--${bubbleTheme.key}${bubbleCos ? ` cos-fx cos-fx--${bubbleCos.fx}` : ''}`
                                : isMyMsg 
                                  ? 'bg-gradient-to-r from-brand-orange to-brand-amber text-black' 
                                  : 'bg-zinc-900/60 border border-zinc-800 text-white'
                            }`}
                            style={fancyBubble ? streakVars(bubbleTheme) : undefined}
                          >
                          {fancyBubble && <StreakBubbleLayers days={streakDays} override={bubbleCos} />}
                          {/* Quote reply */}
                          {msg.reply_to?.username && (
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!msg.reply_to?.id) return;
                                setDeepLinkTarget({
                                  type: 'chat_message',
                                  targetId: msg.reply_to.id,
                                  messageId: msg.reply_to.id
                                });
                                window.history.replaceState({}, '', `/chat#message-${msg.reply_to.id}`);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.currentTarget.click();
                                }
                              }}
                              className={`border-s-2 px-2.5 py-1.5 rounded-lg mb-2 text-2xs text-start w-full min-w-0 max-w-[min(280px,70vw)] overflow-hidden ${
                                fancyBubble ? 'bg-black/35 text-zinc-300 cursor-pointer' : isMyMsg ? 'bg-black/10 text-zinc-800 border-brand-orange cursor-pointer' : 'bg-black/30 text-zinc-400 border-brand-orange cursor-pointer'
                              }`}
                              style={fancyBubble ? { borderColor: bubbleTheme.c3 } : undefined}
                            >
                              <div className={`font-black truncate min-w-0 ${fancyBubble ? '' : isMyMsg ? 'text-black' : 'text-brand-orange'}`} style={fancyBubble ? { color: bubbleTheme.text } : undefined}>
                                <bdi dir="ltr">@{msg.reply_to.username}</bdi>
                              </div>
                              <div 
                                dir="auto" 
                                className="line-clamp-2 break-words [word-break:break-word] [overflow-wrap:anywhere] mt-0.5 leading-snug opacity-90 max-h-[2.8em] overflow-hidden text-ellipsis"
                                style={{
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  wordBreak: 'break-word',
                                  overflowWrap: 'anywhere'
                                }}
                              >
                                {msg.reply_to.message}
                              </div>
                            </div>
                          )}

                          {/* Quote reply to suggestion */}
                          {msg.reply_to_suggestion?.id && (
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveSubTab('suggestions');
                                setDeepLinkTarget({
                                  type: 'suggestion',
                                  suggestionId: msg.reply_to_suggestion.id
                                });
                                window.history.replaceState({}, '', `/chat?tab=suggestions#suggestion-${msg.reply_to_suggestion.id}`);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.currentTarget.click();
                                }
                              }}
                              className={`border-s-2 px-2.5 py-1.5 rounded-lg mb-2 text-2xs text-start w-full min-w-0 max-w-[min(280px,70vw)] overflow-hidden cursor-pointer transition-all ${
                                fancyBubble
                                  ? 'bg-black/35 text-zinc-300 border-amber-400'
                                  : isMyMsg
                                    ? 'bg-black/10 text-zinc-800 border-amber-500'
                                    : 'bg-amber-500/10 border-amber-400 text-zinc-200'
                              }`}
                            >
                              <div className={`font-black flex items-center gap-1.5 truncate min-w-0 ${isMyMsg && !fancyBubble ? 'text-black' : 'text-amber-400'}`}>
                                <Lightbulb className="w-3 h-3 shrink-0 text-amber-400" />
                                <span className="text-[10px]">اقتراح من</span>
                                <bdi dir="ltr">@{msg.reply_to_suggestion.username}</bdi>
                              </div>
                              <div className={`font-bold text-xs truncate mt-0.5 ${isMyMsg && !fancyBubble ? 'text-zinc-900' : 'text-white'}`}>
                                {msg.reply_to_suggestion.title}
                              </div>
                              {msg.reply_to_suggestion.content && (
                                <div
                                  dir="auto"
                                  className="line-clamp-2 break-words [word-break:break-word] mt-0.5 leading-snug opacity-80 text-[10px]"
                                >
                                  {msg.reply_to_suggestion.content}
                                </div>
                              )}
                            </div>
                          )}

                          <div className="relative z-10 flex flex-col gap-2 w-full min-w-0">
                            {msg.image_url && (
                              <m.button
                                type="button"
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.985 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const raw = msg.image_url as string;
                                  const src = raw.startsWith('http') || raw.startsWith('blob:') ? raw : `${API_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
                                  setLightboxImage(src);
                                }}
                                className="block relative overflow-hidden rounded-xl border border-black/15 max-w-[min(280px,72vw)] max-h-[320px] bg-black/20 cursor-zoom-in group/img"
                              >
                                <img
                                  src={
                                    msg.image_url.startsWith('http') || msg.image_url.startsWith('blob:')
                                      ? msg.image_url
                                      : `${API_BASE}${msg.image_url.startsWith('/') ? '' : '/'}${msg.image_url}`
                                  }
                                  alt="صورة في الدردشة"
                                  loading="lazy"
                                  className="w-full h-auto max-h-[320px] object-cover transition-transform duration-300 group-hover/img:scale-[1.02]"
                                />
                              </m.button>
                            )}
                            {msg.audio_url && (
                              <VoiceNotePlayer
                                src={msg.audio_url}
                                durationHint={msg.audio_duration || 0}
                                isMine={isMyMsg}
                                fancyBubble={!!fancyBubble}
                              />
                            )}
                            {msg.message && msg.message.trim().length > 0 && (
                              <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 w-full min-w-0">
                                {(() => {
                                  const inviteCode = parseGameInvite(msg.message);
                                  if (!inviteCode) return (
                                    <p dir={textDir(msg.message)} className="whitespace-pre-wrap break-words [word-break:break-word] [overflow-wrap:anywhere] leading-relaxed min-w-0 max-w-full">
                                      {renderTextWithMentions(msg.message)}
                                    </p>
                                  );
                              const isClosed = !!closedRooms[inviteCode];
                              // Online challenge invite → a card you can join from directly
                              return (
                                <div className={`w-[min(260px,68vw)] rounded-xl overflow-hidden border ${isClosed ? 'border-zinc-800/80 bg-zinc-950/80 opacity-90' : 'border-white/10 bg-zinc-950'} text-white`}>
                                  <div className={`px-3 py-3 ${isClosed ? 'bg-gradient-to-br from-zinc-800/40 via-zinc-950 to-zinc-950' : 'bg-gradient-to-br from-brand-orange/25 via-zinc-950 to-zinc-950'} flex items-center gap-2.5`}>
                                    <span className={`w-10 h-10 rounded-xl ${isClosed ? 'bg-zinc-800 text-zinc-400' : 'bg-brand-orange text-black'} flex items-center justify-center text-xl shrink-0`} aria-hidden>
                                      {isClosed ? '🔒' : '🧠'}
                                    </span>
                                    <div className="min-w-0">
                                      <p className={`text-[13px] font-black leading-tight ${isClosed ? 'text-zinc-400' : 'text-white'}`}>{parseGameInviteTitle(msg.message)}</p>
                                      <p className="text-2xs font-bold text-zinc-400 truncate">
                                        {isClosed ? 'الروم اتقفلت' : (isMyMsg ? 'انت فاتح روم' : `${msg.username} فاتح روم ومستنيك`)}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="px-3 pb-3 pt-2 space-y-2">
                                    <div className="flex items-center justify-between text-2xs font-bold text-zinc-500">
                                      <span>كود الروم</span>
                                      <span className={`font-mono font-black tracking-[3px] text-xs ${isClosed ? 'text-zinc-500 line-through' : 'text-brand-orange'}`} dir="ltr">{inviteCode}</span>
                                    </div>
                                    {isClosed ? (
                                      <div className="w-full h-9 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-black flex items-center justify-center gap-1.5 select-none">
                                        <Lock className="w-3.5 h-3.5 text-zinc-500" />
                                        <span>الروم اتقفلت</span>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (isMultiSelectMode) return;
                                          if (!user) { showToast('سجّل دخول عشان تلعب 🔐'); return; }
                                          joinGameRoomFromInvite(inviteCode);
                                        }}
                                        onTouchStart={(e) => e.stopPropagation()}
                                        onMouseDown={(e) => e.stopPropagation()}
                                        className="w-full h-9 rounded-lg bg-brand-orange text-black text-xs font-black cursor-pointer active:scale-[0.97] transition-transform"
                                      >
                                        {isMyMsg ? 'ارجع للروم' : 'ادخل الروم ⚡'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            </div>
                            )}
                            
                            <div className="flex items-center gap-1 shrink-0 text-2xs opacity-75 select-none pb-0.5 ms-auto self-end">
                              {!!msg.is_edited && <span>(متعدّلة)</span>}
                              <span>{new Date(msg.created_at).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}</span>
                              {isMyMsg && (
                                msg.isPending ? (
                                  <Clock className="w-2.5 h-2.5" />
                                ) : (
                                  <Check className="w-2.5 h-2.5" />
                                )
                              )}
                            </div>
                          </div>

                          <ReactionBurst emoji={reactionBurst && reactionBurst.id === msg.id ? reactionBurst.emoji : null} burstKey={reactionBurst?.key} />
                        </div>
                      </HighlightWrapper>
                      </div>

                        {/* Reactions capsule hanging off the bubble */}
                        {msg.reactions && msg.reactions.length > 0 && (
                          <ReactionSummary
                            reactions={msg.reactions}
                            isMine={!!isMyMsg}
                            onOpenDetails={() => setReactionDetailsMsgId(msg.id)}
                            onToggle={(emoji) => reactTo(msg, emoji)}
                          />
                        )}
                      </div>

                      {/* Desktop: hover shortcut to react */}
                      {user && !isMultiSelectMode && msg.id > 0 && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); openMessageMenu(msg); }}
                          aria-label="تفاعل أو خيارات"
                          className={`${isMyMsg ? '-order-1' : ''} hidden md:flex self-center shrink-0 w-8 h-8 rounded-full items-center justify-center text-zinc-500 hover:text-brand-orange hover:bg-zinc-900 opacity-0 group-hover/msg:opacity-100 focus:opacity-100 transition-opacity cursor-pointer`}
                        >
                          <SmilePlus className="w-[18px] h-[18px]" />
                        </button>
                      )}

                      {/* My avatar — only next to the last message of a group */}
                      {isMyMsg && (
                        <div className={`relative shrink-0 w-8 ${msg.reactions?.length ? 'mb-5' : ''}`}>
                          {isLastInGroup && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openProfile(msg.username); }}
                              onTouchStart={(e) => e.stopPropagation()}
                              aria-label={`بروفايل ${msg.username}`}
                              className="block rounded-full cursor-pointer active:scale-95 transition-transform"
                            >
                              <UserAvatar 
                                username={msg.username} 
                                avatarUrl={msg.avatar_url} 
                                equippedFrame={msg.equipped_frame} 
                                size={32} 
                              />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* Chat form compose area */}
            <div 
              className="border-t border-zinc-900/80 pt-2.5 bg-zinc-950/90 px-3 md:px-0 shrink-0 text-start relative"
            >
              
              {/* Reply tag indicator */}
              {replyingTo && (
                <div className="flex justify-between items-center bg-brand-orange/5 border-s-2 border-brand-orange rounded-xl px-3 py-2 mb-2 text-xs font-bold text-brand-orange min-w-0 max-w-full">
                  <div className="truncate pe-4 min-w-0 flex-1">
                    <span>بترد على <strong><bdi dir="ltr">@{replyingTo.username}</bdi></strong>: </span>
                    <span dir="auto" className="text-zinc-500 font-medium">{replyingTo.message}</span>
                  </div>
                  <button onClick={() => setReplyingTo(null)} className="text-zinc-500 hover:text-white cursor-pointer shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Suggestion reply tag indicator */}
              {replyingToSuggestion && (
                <div className="flex justify-between items-center bg-amber-500/10 border-s-2 border-amber-400 rounded-xl px-3 py-2 mb-2 text-xs font-bold text-amber-400 min-w-0 max-w-full">
                  <div className="truncate pe-4 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>بترد على اقتراح: <strong>{replyingToSuggestion.title}</strong></span>
                      <span className="text-zinc-400 font-normal">بواسطة <bdi dir="ltr">@{replyingToSuggestion.username}</bdi></span>
                    </div>
                    {replyingToSuggestion.content && (
                      <span dir="auto" className="block text-zinc-400 font-normal text-2xs truncate mt-0.5">
                        {replyingToSuggestion.content}
                      </span>
                    )}
                  </div>
                  <button 
                    type="button"
                    onClick={() => setReplyingToSuggestion && setReplyingToSuggestion(null)} 
                    className="text-zinc-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Mention drop container */}
              {showMentionSuggestions && ((usernames && usernames.length > 0) || canMentionAll) && (() => {
                const filteredSuggestions = getMentionSuggestions();
                if (filteredSuggestions.length === 0) {
                  return (
                    <div className="absolute bottom-[calc(100%+8px)] start-3 end-3 md:start-0 md:end-0 max-h-[160px] overflow-y-auto z-50 bg-zinc-950/95 border border-zinc-850 rounded-xl p-3 shadow-2xl text-xs text-zinc-500 text-center font-bold">
                      مفيش حد بالاسم ده
                    </div>
                  );
                }
                return (
                  <div className="absolute bottom-[calc(100%+8px)] start-3 end-3 md:start-0 md:end-0 max-h-[160px] overflow-y-auto z-50 bg-zinc-950/95 border border-zinc-850 rounded-xl p-1 shadow-2xl">
                    {filteredSuggestions.map((u: any, idx: number) => (
                      <button
                        key={u.username}
                        type="button"
                        onClick={() => handleSelectMention(u.username)}
                        onMouseEnter={() => setActiveSuggestionIdx(idx)}
                        className={`w-full flex items-center gap-3 p-2.5 cursor-pointer rounded-lg text-start text-xs font-bold text-white transition-colors ${
                          idx === activeSuggestionIdx ? 'bg-brand-orange/20 border border-brand-orange/30 shadow-orange-glow' : 'hover:bg-brand-orange/10'
                        }`}
                      >
                        {u.isAll ? (
                          <span className="w-6 h-6 rounded-full bg-gradient-to-br from-brand-orange to-brand-amber text-black flex items-center justify-center text-xs">📢</span>
                        ) : (
                          <UserAvatar username={u.username} avatarUrl={u.avatar_url} equippedFrame={u.equipped_frame} size={24} />
                        )}
                        <div className="flex flex-col text-start">
                           <span className="text-brand-orange font-black"><bdi dir="ltr">@{u.username}</bdi></span>
                           <span className="text-2xs text-zinc-500">{u.isAll ? 'إشعار لكل الناس' : u.role === 'owner' ? 'المالك' : u.role === 'admin' ? 'أدمن' : 'طالب'}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })()}

              {/* Hash tag (#) dropdown container */}
              {showHashSuggestions && (() => {
                const filteredTags = filterChatTags(hashSearch);
                if (filteredTags.length === 0) {
                  return (
                    <div className="absolute bottom-[calc(100%+8px)] start-3 end-3 md:start-0 md:end-0 max-h-[180px] overflow-y-auto z-50 bg-zinc-950/95 border border-zinc-850 rounded-2xl p-3 shadow-2xl text-xs text-zinc-500 text-center font-bold">
                      مفيش صفحة أو لعبة أو تشانل بالاسم ده
                    </div>
                  );
                }
                return (
                  <div className="absolute bottom-[calc(100%+8px)] start-3 end-3 md:start-0 md:end-0 max-h-[240px] overflow-y-auto z-50 bg-zinc-950/95 border border-zinc-850 rounded-2xl p-1.5 shadow-2xl backdrop-blur-md">
                    <div className="px-3 py-1.5 text-[10px] font-black text-zinc-500 uppercase tracking-wider flex items-center justify-between border-b border-zinc-900/60 mb-1">
                      <span>القنوات والألعاب والأقسام</span>
                      <span className="text-brand-orange">{filteredTags.length} عنصر</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {filteredTags.map((item, idx) => (
                        <button
                          key={item.tag}
                          type="button"
                          onClick={() => handleSelectHashTag(item.tag)}
                          onMouseEnter={() => setActiveHashIdx(idx)}
                          className={`w-full flex items-center justify-between gap-3 p-2 cursor-pointer rounded-xl text-start transition-all ${
                            idx === activeHashIdx
                              ? 'bg-brand-orange/20 border border-brand-orange/30 shadow-orange-glow'
                              : 'hover:bg-white/5 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-zinc-900 border border-white/5 flex items-center justify-center text-sm shrink-0">
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-white text-[11px] truncate">
                                  {item.label}
                                </span>
                                <span className="text-[10px] text-brand-orange font-bold font-mono">
                                  {item.tag}
                                </span>
                              </div>
                              <span className="text-[10px] text-zinc-400 block truncate font-medium">
                                {item.description}
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-400 font-bold shrink-0 border border-white/5">
                            {item.category}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Editing tag indicator */}
              {editingMessage && (
                <div className="flex justify-between items-center bg-brand-amber/5 border-s-2 border-brand-amber rounded-xl px-3 py-2.5 mb-2 text-xs font-bold text-brand-amber">
                  <span>بتعدّل الرسالة…</span>
                  <button 
                    onClick={() => {
                      setEditingMessage(null);
                      setChatInput('');
                      setDraft('');
                    }} 
                    className="text-zinc-500 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Input field compose form */}
              {user ? (
                isMuted ? (
                  <div className="my-2 rounded-2xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0">
                        <VolumeX className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-white truncate">تم كتمك عن الكتابة في الشات 🔇</p>
                        <p className="text-[11px] font-bold text-orange-300/90 truncate">
                          {user?.mute_expires_at ? 'هيتفك الكتم تلقائياً بعد انتهاء الوقت' : 'كتم دائم من الإدارة'}
                        </p>
                      </div>
                    </div>
                    {user?.mute_expires_at && (
                      <div className="px-3 py-1.5 rounded-xl bg-black/50 border border-orange-500/30 text-xs font-black text-white font-mono tabular-nums shrink-0" dir="ltr">
                        {muteCountdown.formatted || '00:00:00'}
                      </div>
                    )}
                  </div>
                ) : (
                <div className="relative">
                  {isRecordingVoice && (
                    <div className="absolute inset-0 z-20 flex items-center">
                      <div className="w-full">
                        <VoiceNoteRecorder
                          locked={isVoiceLocked}
                          gestureRef={voiceGestureRef}
                          actionSignal={voiceActionSignal}
                          onCancel={resetVoiceState}
                          onError={(msg) => {
                            showToast(msg);
                            resetVoiceState();
                          }}
                          onSend={async (audioBlob, durationSec, mimeType) => {
                            if (!token) {
                              showToast('سجّل دخول عشان تبعت فويس نوت 🔐');
                              resetVoiceState();
                              return;
                            }
                            const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
                            const uploadedUrl = await chatService.uploadAudio(audioBlob, `voice-${Date.now()}.${ext}`, token);
                            const syntheticEvent = { preventDefault: () => {} } as React.FormEvent;
                            handleSendChatMessage(syntheticEvent, '', {
                              audio_url: uploadedUrl,
                              audio_duration: durationSec,
                            });
                            resetVoiceState();
                          }}
                        />
                      </div>
                    </div>
                  )}
                  <div className={isRecordingVoice ? 'opacity-0 pointer-events-none select-none' : ''}>
                      {(pendingChatImage || isUploadingChatImage) && (
                        <div className="pt-2 pb-1 flex items-center gap-2.5">
                          <div className="relative inline-flex items-center gap-2.5 p-1.5 pr-2.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-lg">
                            {isUploadingChatImage ? (
                              <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center text-brand-orange text-[10px] font-black text-center px-1">
                                جاري الضغط...
                              </div>
                            ) : (
                              <img
                                src={
                                  pendingChatImage?.startsWith('http') || pendingChatImage?.startsWith('blob:')
                                    ? pendingChatImage
                                    : `${API_BASE}${pendingChatImage?.startsWith('/') ? '' : '/'}${pendingChatImage}`
                                }
                                alt="معاينة الصورة"
                                className="w-14 h-14 rounded-xl object-cover border border-white/10"
                              />
                            )}
                            <span className="text-[11px] font-bold text-zinc-300 max-w-[140px] truncate">
                              {isUploadingChatImage ? 'بنجهّز الصورة…' : 'صورة جاهزة للإرسال'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPendingChatImage(null)}
                              className="w-6 h-6 rounded-full bg-zinc-800 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                              aria-label="إزالة الصورة"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (isUploadingChatImage) return;
                          if (!draft.trim() && !pendingChatImage && !editingMessage) return;
                          handleSendChatMessage(
                            e,
                            draft,
                            pendingChatImage ? { image_url: pendingChatImage } : undefined
                          );
                          setDraft('');
                          setPendingChatImage(null);
                          const el = document.getElementById('community-chat-input');
                          if (el) el.style.height = 'auto';
                        }}
                        autoComplete="off"
                        data-lpignore="true"
                        data-form-type="other"
                        className="flex gap-2.5 items-end py-2"
                      >
                        <input
                          ref={chatImageInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setChatCropFileName(file.name || 'chat-image.jpg');
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setChatCropSrc(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />

                        <div className="flex-1 relative flex items-end bg-zinc-900/50 border border-zinc-800/80 focus-within:border-brand-orange/60 focus-within:ring-1 focus-within:ring-brand-orange/20 rounded-2xl transition-all duration-200 px-2.5 gap-1.5">
                          {!editingMessage && (
                            <m.button
                              type="button"
                              whileTap={{ scale: 0.9 }}
                              onClick={() => chatImageInputRef.current?.click()}
                              disabled={isUploadingChatImage}
                              title="إرسال صورة"
                              aria-label="إرسال صورة"
                              className="w-9 h-9 mb-0.5 rounded-xl text-zinc-400 hover:text-brand-orange hover:bg-brand-orange/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <ImagePlus className="w-4.5 h-4.5" />
                            </m.button>
                          )}
                          <textarea
                            id="community-chat-input"
                            name="chatMessage"
                            dir="auto"
                            autoComplete="off"
                            autoCorrect="on"
                            autoCapitalize="sentences"
                            spellCheck="true"
                            inputMode="text"
                            enterKeyHint="enter"
                            data-lpignore="true"
                            data-1p-ignore="true"
                            data-bwignore="true"
                            data-form-type="other"
                            className="w-full bg-transparent text-white py-2.5 text-xs md:text-sm font-semibold placeholder-zinc-500 outline-none resize-none min-h-[40px] max-h-[140px] leading-relaxed"
                            placeholder={editingMessage ? "عدّل رسالتك هنا…" : "اكتب رسالة…"}
                            value={draft}
                            onChange={handleInputChange}
                            onFocus={() => {
                              setIsInputFocused(true);
                            }}
                            onBlur={() => setIsInputFocused(false)}
                            onKeyDown={(e) => {
                              const filteredMentions = getMentionSuggestions();
                              const filteredTags = filterChatTags(hashSearch);

                              if (showHashSuggestions && filteredTags.length > 0) {
                                if (e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  setActiveHashIdx(prev => (prev + 1) % filteredTags.length);
                                } else if (e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  setActiveHashIdx(prev => (prev - 1 + filteredTags.length) % filteredTags.length);
                                } else if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSelectHashTag(filteredTags[activeHashIdx].tag);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setShowHashSuggestions(false);
                                }
                              } else if (showMentionSuggestions && filteredMentions.length > 0) {
                                if (e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  setActiveSuggestionIdx(prev => (prev + 1) % filteredMentions.length);
                                } else if (e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  setActiveSuggestionIdx(prev => (prev - 1 + filteredMentions.length) % filteredMentions.length);
                                } else if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSelectMention(filteredMentions[activeSuggestionIdx].username);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setShowMentionSuggestions(false);
                                }
                              } else {
                                const isTouchDevice =
                                  typeof window !== 'undefined' &&
                                  window.matchMedia?.('(pointer: coarse)').matches;
                                if (e.key === 'Enter' && !e.shiftKey && !isTouchDevice) {
                                  e.preventDefault();
                                  const form = e.currentTarget.form;
                                  if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                                }
                              }
                            }}
                            rows={1}
                          />
                        </div>

                        {!draft.trim() && !pendingChatImage && !editingMessage ? (
                          <button
                            key="mic-btn"
                            type="button"
                            onPointerDown={startVoiceHold}
                            onContextMenu={(e) => e.preventDefault()}
                            title="اضغط مطولاً للتسجيل • اسحب يمين للإلغاء • اسحب لفوق للقفل"
                            aria-label="تسجيل رسالة صوتية"
                            className="w-10 h-10 rounded-2xl bg-zinc-900 border border-brand-orange/40 text-brand-orange hover:bg-brand-orange/15 active:scale-95 flex items-center justify-center cursor-pointer shadow-sm shrink-0 transition-transform duration-100 touch-none select-none"
                          >
                            <Mic className="w-4.5 h-4.5 stroke-[2.3]" />
                          </button>
                        ) : (
                          <button
                            key="send-btn"
                            type="submit"
                            disabled={isUploadingChatImage}
                            className="w-10 h-10 rounded-2xl bg-gradient-to-r from-brand-orange to-brand-amber text-black active:scale-95 flex items-center justify-center cursor-pointer shadow-sm shrink-0 transition-transform duration-100 disabled:opacity-50"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            {editingMessage ? <Check className="w-5 h-5 stroke-[2.5]" /> : <Send className="rtl:-scale-x-100 w-4.5 h-4.5 stroke-[2.5] translate-x-0.5" />}
                          </button>
                        )}
                      </form>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-zinc-500 text-xs font-bold text-center py-2 uppercase tracking-wide">
                  من فضلك <button onClick={() => setCurrentPage('login')} className="text-brand-orange hover:text-brand-amber font-black cursor-pointer underline">سجّل دخول</button> عشان تشارك في الشات.
                </div>
              )}
            </div>

            {/* Scroll bottom btn */}
            <AnimatePresence>
              {showScrollDownBtn && (
                <m.button
                  type="button"
                  initial={{ opacity: 0, y: 14, scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 30, mass: 0.6 }}
                  whileTap={{ scale: 0.86 }}
                  onClick={handleScrollToBottom}
                  className="scroll-latest-btn absolute end-4 bottom-[84px] z-[25] w-11 h-11 rounded-full flex items-center justify-center cursor-pointer select-none"
                  title="انزل لآخر رسالة"
                  aria-label={unreadBelow ? `${unreadBelow} رسالة جديدة — انزل لآخر رسالة` : 'انزل لآخر رسالة'}
                >
                  <ChevronDown className="w-5 h-5 stroke-[2.5] text-zinc-100" />
                  <AnimatePresence>
                    {unreadBelow > 0 && (
                      <m.span
                        key="badge"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={{ type: 'spring', stiffness: 600, damping: 26 }}
                        className="absolute -top-1.5 -start-1 min-w-[20px] h-5 px-1.5 rounded-full bg-brand-orange text-black text-[10px] font-black flex items-center justify-center tabular-nums ring-2 ring-zinc-950"
                      >
                        {unreadBelow > 99 ? '99+' : unreadBelow}
                      </m.span>
                    )}
                  </AnimatePresence>
                </m.button>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            {user ? (
              <div className="mb-3 shrink-0 px-3 md:px-0">
                <button
                  type="button"
                  onClick={() => setShowSuggForm((prev) => !prev)}
                  className="w-full glass-card px-3.5 py-2.5 border border-brand-orange/25 hover:border-brand-orange/50 flex items-center justify-between gap-3 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 text-start min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-brand-orange/15 border border-brand-orange/25 flex items-center justify-center shrink-0">
                      <Lightbulb className="w-3.5 h-3.5 text-brand-orange" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-black text-white block truncate">قدّم اقتراح أو رأي</span>
                      <span className="text-[11px] font-semibold text-zinc-400 block truncate">
                        عندك فكرة؟ اضغط هنا (+{xpSettings.suggestion_create !== undefined ? xpSettings.suggestion_create : 50} XP)
                      </span>
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-brand-orange transition-transform duration-300 shrink-0 ${showSuggForm ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence initial={false}>
                  {showSuggForm && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <form 
                        onSubmit={(e) => {
                          submitSuggestion(e);
                          setShowSuggForm(false);
                        }} 
                        className="glass-card p-4 flex flex-col gap-3 mt-2 border border-zinc-900/60 text-start"
                      >
                        <input 
                          type="text" 
                          placeholder="عنوان مختصر (مثلًا: إضافة بنك أسئلة)" 
                          className="w-full bg-zinc-900/60 border border-zinc-800 focus:border-brand-orange focus:ring-1 focus:ring-brand-orange/30 text-white rounded-xl px-3 py-2 text-xs font-semibold placeholder-zinc-500 outline-none transition-all duration-200"
                          value={suggTitle}
                          onChange={(e) => setSuggTitle(e.target.value)}
                          onFocus={() => setIsInputFocused(true)}
                          onBlur={() => setIsInputFocused(false)}
                          required
                        />
                        <textarea 
                          placeholder="اشرح فكرتك أو رأيك بالتفصيل…" 
                          className="w-full bg-zinc-900/60 border border-zinc-800 focus:border-brand-orange focus:ring-1 focus:ring-brand-orange/30 text-white rounded-xl p-3 text-xs font-semibold placeholder-zinc-500 outline-none transition-all duration-200 resize-none"
                          value={suggContent}
                          onChange={(e) => setSuggContent(e.target.value)}
                          onFocus={() => setIsInputFocused(true)}
                          onBlur={() => setIsInputFocused(false)}
                          required
                          rows={2}
                        />
                        {suggImageUrl && (
                          <div className="relative inline-block self-start">
                            <img
                              src={suggImageUrl}
                              alt="معاينة الصورة"
                              className="max-h-36 rounded-xl border border-white/10 object-contain bg-black/40"
                            />
                            <button
                              type="button"
                              onClick={() => setSuggImageUrl(null)}
                              className="absolute -top-2 -end-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-lg cursor-pointer hover:bg-red-600"
                              aria-label="إزالة الصورة"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        <label className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 hover:border-purple-500/40 cursor-pointer transition-colors">
                          <div className="flex items-center gap-2 min-w-0">
                            <Lock className={`w-3.5 h-3.5 shrink-0 ${suggIsPrivate ? 'text-purple-400' : 'text-zinc-500'}`} />
                            <div className="min-w-0 text-start">
                              <span className="text-xs font-black text-zinc-200 block">عرض للمشرفين والإدارة فقط 🔒</span>
                              <span className="text-[10px] font-semibold text-zinc-400 block">مش هيظهر لباقي الأعضاء في الاقتراحات العامة</span>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={suggIsPrivate}
                            onChange={(e) => setSuggIsPrivate(e.target.checked)}
                            className="w-4 h-4 accent-purple-500 rounded cursor-pointer shrink-0"
                          />
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <button 
                            type="submit" 
                            disabled={isUploadingSuggImage}
                            className="bg-gradient-to-r from-brand-orange to-brand-amber text-black font-extrabold text-xs py-2 px-4 rounded-xl cursor-pointer hover:shadow-orange-intense active:scale-95 transition-all shadow-orange-glow flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Zap className="w-3.5 h-3.5 fill-current" />
                            <span>إرسال الاقتراح (+{xpSettings.suggestion_create !== undefined ? xpSettings.suggestion_create : 50} XP)</span>
                          </button>
                          {handleUploadImage && (
                            <label className="text-xs font-bold text-zinc-300 hover:text-white px-3 py-2 rounded-xl border border-zinc-800 hover:bg-zinc-900 transition-colors cursor-pointer flex items-center gap-1.5">
                              <ImagePlus className="w-3.5 h-3.5 text-brand-orange" />
                              <span>{isUploadingSuggImage ? 'جاري الرفع…' : 'إرفاق صورة'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={isUploadingSuggImage}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setIsUploadingSuggImage(true);
                                  const url = await handleUploadImage(file);
                                  if (url) setSuggImageUrl(url);
                                  setIsUploadingSuggImage(false);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowSuggForm(false)}
                            className="text-xs font-bold text-zinc-400 hover:text-white px-3 py-2 rounded-xl border border-zinc-800 hover:bg-zinc-900 transition-colors cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </form>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div 
                className="text-zinc-500 text-xs font-bold text-center py-6 border border-dashed border-zinc-800 rounded-xl mb-4 uppercase tracking-wide shrink-0 bg-[#0a0a0a]"
              >
                من فضلك <button onClick={() => setCurrentPage('login')} className="text-brand-orange hover:text-brand-amber font-black cursor-pointer underline">سجّل دخول</button> عشان تقدّم اقتراحات.
              </div>
            )}

            <div className="flex-1 overflow-y-auto flex flex-col gap-3.5 px-3 md:px-0 pe-3 md:pe-1 pb-4 md:pb-0">
              {sortedSuggestions.length === 0 ? (
                <div className="text-zinc-500 text-xs font-bold text-center py-10">مفيش اقتراحات لسه. خليك أول واحد!</div>
              ) : (
                sortedSuggestions.map((s: any, idx: number) => {
                  const prevImplemented = idx > 0 ? Boolean(sortedSuggestions[idx - 1]?.is_implemented) : false;
                  const showImplementedDivider = Boolean(s.is_implemented) && idx > 0 && !prevImplemented;
                  const isAuthor = user && (String(s.user_id) === String(user.id) || s.username === user.username);
                  const isAdmin = user && (user.role === 'admin' || user.role === 'owner');
                  const isEditing = editingSuggId === s.id;
                  const isUpvoted = s.isUpvoted || s.hasUpvoted;

                  let statusColor = 'text-zinc-500';
                  let statusBg = 'bg-zinc-900/40 border-zinc-800';
                  let statusLabel = s.status;
                  
                  if (s.delete_pending) {
                    statusColor = 'text-red-400';
                    statusBg = 'bg-red-500/10 border-red-500/20';
                    statusLabel = 'طلب حذف معلّق';
                  } else if (s.edit_draft) {
                    statusColor = 'text-amber-400';
                    statusBg = 'bg-amber-500/10 border-amber-500/20';
                    statusLabel = 'تعديل معلّق';
                  } else if (s.status === 'approved') {
                    statusColor = 'text-green-400';
                    statusBg = 'bg-green-500/10 border-green-500/20';
                  } else if (s.status === 'rejected') {
                    statusColor = 'text-red-400';
                    statusBg = 'bg-red-500/10 border-red-500/20';
                  }

                  return (
                    <React.Fragment key={s.id}>
                    {showImplementedDivider && (
                      <div className="flex items-center gap-2 pt-2 pb-0.5 text-[11px] font-black text-emerald-400/90">
                        <span className="h-px flex-1 bg-emerald-500/20" />
                        <span>اقتراحات تم تنفيذها بالفعل ✓</span>
                        <span className="h-px flex-1 bg-emerald-500/20" />
                      </div>
                    )}
                    <div
                      id={`suggestion-${s.id}`}
                      className={`glass-card p-4 flex flex-col gap-2.5 text-start transition-all ${
                        s.is_implemented
                          ? 'border-emerald-500/45 bg-emerald-500/[0.06] shadow-[0_0_24px_rgba(16,185,129,0.08)] opacity-85'
                          : s.is_private
                            ? 'border-purple-500/35 bg-purple-500/[0.04]'
                            : 'border-zinc-900/60'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-col gap-3">
                          <div>
                            <label className="text-2xs font-bold text-brand-orange uppercase block mb-1">العنوان</label>
                            <input 
                              type="text" 
                              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-1.5 text-xs font-semibold focus:border-brand-orange outline-none"
                              value={editSuggTitle}
                              onChange={(e) => setEditSuggTitle(e.target.value)}
                              required
                            />
                          </div>
                          <div>
                            <label className="text-2xs font-bold text-brand-orange uppercase block mb-1">التفاصيل</label>
                            <textarea 
                              className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-3 text-xs font-semibold focus:border-brand-orange outline-none resize-none"
                              value={editSuggContent}
                              onChange={(e) => setEditSuggContent(e.target.value)}
                              required
                              rows={3}
                            />
                          </div>
                          <div className="flex gap-2 justify-end">
                            <button 
                              type="button"
                              className="bg-gradient-to-r from-brand-orange to-brand-amber text-black font-extrabold text-2xs py-1.5 px-4 rounded-xl cursor-pointer hover:shadow-orange-intense active:scale-95 transition-all shadow-orange-glow"
                              onClick={async () => {
                                await handleEditSuggestion(s.id, editSuggTitle, editSuggContent);
                                setEditingSuggId(null);
                              }}
                            >
                              احفظ التعديلات
                            </button>
                            <button 
                              type="button"
                              className="border border-zinc-800 hover:bg-zinc-900 text-zinc-400 font-bold text-2xs py-1.5 px-4 rounded-xl cursor-pointer transition-all"
                              onClick={() => setEditingSuggId(null)}
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-start gap-4">
                            <div>
                              <h4 dir="auto" className="text-xs font-black text-white">
                                {s.title}
                              </h4>
                              <span className="text-2xs text-zinc-500 font-semibold block mt-0.5">
                                By <bdi dir="ltr">@{s.username}</bdi> · {new Date(s.created_at).toLocaleString('ar-EG-u-nu-latn', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {s.is_private && (
                                <span className="inline-flex items-center gap-1 text-2xs font-black px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300">
                                  <Lock className="w-3 h-3" /> خاص بالإدارة
                                </span>
                              )}
                              {s.is_implemented && (
                                <span className="inline-flex items-center gap-1 text-2xs font-black px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
                                  <Check className="w-3 h-3" /> تم التنفيذ
                                </span>
                              )}
                              {(s.status !== 'approved' || s.delete_pending || s.edit_draft) && (
                                <span className={`text-2xs font-black px-2.5 py-0.5 rounded-full uppercase border ${statusColor} ${statusBg}`}>
                                  {statusLabel}
                                </span>
                              )}
                            </div>
                          </div>
                          <p dir="auto" className="text-xs text-zinc-400 font-medium leading-relaxed">
                            {s.content}
                          </p>
                          {s.image_url && (
                            <img
                              src={s.image_url}
                              alt="صورة توضيحية للاقتراح"
                              loading="lazy"
                              className="max-h-60 w-auto self-start rounded-xl border border-white/10 object-contain bg-black/40"
                            />
                          )}

                          {isAuthor && s.edit_draft && (
                            <div className="p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1">
                              <span className="text-[10px] font-black text-amber-300 block">
                                تعديلك المعلّق (في انتظار موافقة الإدارة — لو متوافقش عليه هيفضل الاقتراح الأصلي زي ما هو):
                              </span>
                              <p dir="auto" className="text-xs font-bold text-white">{s.edit_draft.title}</p>
                              <p dir="auto" className="text-xs text-zinc-300 leading-relaxed">{s.edit_draft.content}</p>
                            </div>
                          )}
                          
                          {s.status === 'rejected' && isAuthor && s.rejection_reason && (
                            <div className="p-2 border border-red-500/20 bg-red-500/5 text-red-400 rounded-lg text-2xs font-semibold">
                              Rejection Reason: {s.rejection_reason}
                            </div>
                          )}

                          <div className="flex justify-between items-center pt-2 border-t border-zinc-900/40">
                            <button 
                              type="button" 
                              className={`flex items-center gap-1.5 text-2xs font-bold transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer ${
                                isUpvoted ? 'text-brand-orange scale-105' : 'text-zinc-500 hover:text-zinc-300'
                              }`} 
                              onClick={() => handleUpvoteSuggestion(s.id)}
                            >
                              <ThumbsUp className={`w-3.5 h-3.5 transition-all duration-300 ease-out ${
                                isUpvoted ? 'animate-upvote-pop fill-brand-orange text-brand-orange' : 'text-zinc-500'
                              }`} /> 
                              <span>{s.upvotes || 0} Upvotes</span>
                            </button>

                            <div className="flex items-center gap-2">
                              <button 
                                type="button" 
                                className="flex items-center gap-1.5 text-2xs font-extrabold text-brand-orange hover:text-brand-amber transition-all cursor-pointer px-2.5 py-1 rounded-lg bg-brand-orange/10 border border-brand-orange/20 hover:bg-brand-orange/20 active:scale-95" 
                                onClick={() => {
                                  setReplyingTo?.(null);
                                  setReplyingToSuggestion?.({
                                    id: s.id,
                                    title: s.title,
                                    content: s.content,
                                    username: s.username
                                  });
                                  setChatInput?.((prev) => {
                                    const mention = `@${s.username}`;
                                    const current = typeof prev === 'string' ? prev : '';
                                    return current.includes(mention) ? current : `${mention} ${current}`.trimStart();
                                  });
                                  setActiveSubTab('chat');
                                  window.history.replaceState({}, '', '/chat');
                                  setTimeout(() => {
                                    document.getElementById('community-chat-input')?.focus();
                                  }, 60);
                                }}
                              >
                                <MessageSquare className="w-3.5 h-3.5" /> 
                                <span>رد في الشات</span>
                              </button>

                              {isAuthor && !s.delete_pending && (
                                <button 
                                  type="button" 
                                  className="flex items-center gap-1 text-2xs font-bold text-brand-orange hover:text-brand-amber transition-colors cursor-pointer" 
                                  onClick={() => {
                                    setEditingSuggId(s.id);
                                    setEditSuggTitle(s.edit_draft?.title ?? s.title);
                                    setEditSuggContent(s.edit_draft?.content ?? s.content);
                                  }}
                                >
                                  <Edit2 className="w-3.5 h-3.5" /> 
                                  <span>تعديل</span>
                                </button>
                              )}

                              {isAuthor && (s.edit_draft || s.delete_pending) ? (
                                <button 
                                  type="button" 
                                  className="flex items-center gap-1 text-2xs font-bold text-zinc-400 hover:text-zinc-300 transition-colors cursor-pointer" 
                                  onClick={() => handleCancelSuggestionRevision(s.id)}
                                >
                                  <X className="w-3.5 h-3.5" /> 
                                  <span>تجاهل التعديلات</span>
                                </button>
                              ) : (
                                (isAuthor || isAdmin) && (
                                  <button 
                                    type="button" 
                                    className="flex items-center gap-1 text-2xs font-bold text-red-500 hover:text-red-600 transition-colors cursor-pointer" 
                                    onClick={() => handleDeleteSuggestion(s.id)}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> 
                                    <span>حذف</span>
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Long-press / right-click: reactions + actions */}
      {(() => {
        const cm = activeContextMenu;
        const msg = cm?.msg ? (chatMessages.find((x: any) => x.id === cm.messageId) || cm.msg) : null;
        const isMine = !!(user && msg && msg.username === user.username);
        const isStaff = !!(user && (user.role === 'admin' || user.role === 'owner'));
        const actions: MessageAction[] = [];
        if (msg) {
          actions.push({ key: 'reply', label: 'رد', icon: CornerUpLeft, onSelect: () => setReplyingTo({ id: msg.id, username: msg.username, message: msg.message }) });
          actions.push({ key: 'copy', label: 'نسخ النص', icon: Copy, onSelect: async () => {
            try { await copyToClipboard(msg.message || ''); showToast('اتنسخت الرسالة 📋'); } catch { showToast('معرفناش ننسخ الرسالة'); }
          } });
          if (isMine) {
            actions.push({ key: 'edit', label: 'تعديل', icon: Edit2, onSelect: () => { setEditingMessage(msg); setChatInput(msg.message); setReplyingTo(null); } });
          }
          actions.push({ key: 'select', label: 'تحديد', icon: CheckSquare, onSelect: () => {
            const cosB = cosmeticVisual((isMine ? (user?.cosmetics || msg.cosmetics) : msg.cosmetics)?.bubble);
            if (cosB?.fx === 'kitties') playSound('kitty_purr');
            setIsMultiSelectMode(true);
            setSelectedMessageIds([msg.id]);
          } });
          if (isStaff && !isMine) {
            actions.push({ key: 'mod', label: 'إجراء على المستخدم', icon: ShieldAlert, tone: 'accent', onSelect: () => handleOpenModerationModal(msg.username, msg.user_id) });
          }
          if (user && !isMine) {
            actions.push({ key: 'report', label: 'إبلاغ عن الرسالة', icon: AlertTriangle, tone: 'warning', onSelect: () => handleOpenReportModal && handleOpenReportModal('message', msg.id, msg.message) });
          }
          if (isMine || isStaff) {
            actions.push({ key: 'delete', label: 'حذف', icon: Trash2, tone: 'danger', onSelect: () => handleDeleteMessage(msg.id) });
          }
        }
        const mine = msg ? (msg.reactions || []).find((r: any) => r.userReacted) : null;
        return (
          <MessageActionOverlay
            open={!!cm}
            messageId={cm?.messageId ?? null}
            isMine={isMine}
            preview={msg ? (() => {
              const days = isMine ? (user?.streak_count ?? msg.streak_count ?? 0) : (msg.streak_count || 0);
              const cosB = cosmeticVisual((isMine ? (user?.cosmetics || msg.cosmetics) : msg.cosmetics)?.bubble);
              return { username: msg.username, text: msg.message, days, bubble: cosB || (days >= 3 ? getStreakTheme(days) : null) };
            })() : null}
            myReaction={mine ? normalizeEmoji(mine.emoji) : null}
            canReact={!!msg && msg.id > 0}
            actions={actions}
            onReact={(emoji) => { if (msg) reactTo(msg, emoji); setActiveContextMenu(null); }}
            onMoreEmoji={() => { if (msg) setReactionPickerMsgId(msg.id); setActiveContextMenu(null); }}
            onClose={() => setActiveContextMenu(null)}
          />
        );
      })()}

      {/* Who reacted */}
      {(() => {
        const msg = reactionDetailsMsgId != null ? chatMessages.find((x: any) => x.id === reactionDetailsMsgId) : null;
        return (
          <ReactionDetailsSheet
            open={!!msg && (msg.reactions || []).length > 0}
            reactions={msg?.reactions || []}
            myId={user?.id}
            avatarFor={avatarFor}
            onRemoveMine={(emoji) => { if (msg) handleToggleReaction(msg.id, emoji); }}
            onClose={() => setReactionDetailsMsgId(null)}
          />
        );
      })()}

      {/* Reactions Custom Emoji Picker Modal */}
      <EmojiPickerPopover
        isOpen={reactionPickerMsgId !== null}
        onClose={() => setReactionPickerMsgId(null)}
        onEmojiSelect={(emoji) => {
          if (reactionPickerMsgId) {
            const target = chatMessages.find((x: any) => x.id === reactionPickerMsgId);
            if (target) reactTo(target, emoji);
          }
          setReactionPickerMsgId(null);
        }}
        position="centered"
      />

      {/* Chat Image Cropper (with compression + any aspect ratio) */}
      <ImageCropModal
        imageSrc={chatCropSrc}
        fileName={chatCropFileName}
        defaultOriginal={true}
        onCancel={() => setChatCropSrc(null)}
        onError={(errMsg) => showToast(errMsg)}
        onComplete={async (croppedFile) => {
          setChatCropSrc(null);
          if (!handleUploadImage) {
            showToast('رفع الصور مش متاح دلوقتي');
            return;
          }
          setIsUploadingChatImage(true);
          try {
            const url = await handleUploadImage(croppedFile);
            if (url) {
              setPendingChatImage(url);
            } else {
              showToast('معرفناش نرفع الصورة، جرب تاني');
            }
          } catch {
            showToast('حصلت مشكلة أثناء ضغط ورفع الصورة');
          } finally {
            setIsUploadingChatImage(false);
          }
        }}
      />

      {/* Chat Image Lightbox */}
      <AnimatePresence>
        {lightboxImage && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-zinc-900/80 border border-white/10 text-white flex items-center justify-center hover:bg-zinc-800 transition-colors cursor-pointer"
              aria-label="إغلاق الصورة"
            >
              <X className="w-5 h-5" />
            </button>
            <m.img
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              src={lightboxImage}
              alt="عرض الصورة"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl border border-white/10 cursor-default"
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
};
