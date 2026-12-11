import React, { useState, useEffect, useRef } from 'react';
import { playChatSound, getNameColor, getLocalDateString, copyToClipboard } from './utils/helpers';
import { ShieldAlert, AlertTriangle } from 'lucide-react';

// Services
import { API_BASE } from './services/api';
import { authService } from './services/authService';
import { episodeService } from './services/episodeService';
import { communityService } from './services/communityService';
import { gameService } from './services/gameService';
import { feedCacheService } from './services/feedCacheService';

// Context
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider, useSocket } from './context/SocketContext';
import { PresenceProvider } from './context/PresenceContext';
import { CustomSelect } from './components/common/CustomSelect';
import { NotificationProvider, useNotifications } from './context/NotificationContext';

// Hooks
import { useChat } from './hooks/useChat';
import { useGames } from './hooks/useGames';
import { useUrlRouting } from './hooks/useUrlRouting';
import { useAppSockets } from './hooks/useAppSockets';
import { useAppAuth } from './hooks/useAppAuth';

// Layout & Routing
import { MainLayout } from './layouts/MainLayout';
import { AppRouter, prefetchCorePages } from './routes/router';
import { useStableProps } from './hooks/useStableProps';
import { CommentsSlideUpPanel } from './components/home/CommentsSlideUpPanel';
import { LaunchNoticeModal } from './components/LaunchNoticeModal';
import { BanScreen } from './components/BanScreen';

const getUserId = (user: any, token: string): string | null => {
  if (user?.id) return String(user.id);
  if (token && token.includes('.')) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload?.id) return String(payload.id);
    } catch (e) {}
  }
  return null;
};

const getClientRank = (xp: number) => {
  const score = xp || 0;
  if (score >= 6000) return { name_ar: 'فحل الفيزيو', name_en: 'Rehab Legend', emoji: '👑', tier: 5 };
  if (score >= 3000) return { name_ar: 'كبير الفيزيو', name_en: 'Neurogenic', emoji: '🧠', tier: 4 };
  if (score >= 1500) return { name_ar: 'ثيرابيست', name_en: 'Ortho King', emoji: '🦴', tier: 3 };
  if (score >= 500) return { name_ar: 'نازل تدريب', name_en: 'Pain Specialist', emoji: '⚡', tier: 2 };
  return { name_ar: 'مستجد', name_en: 'Anatomy Rookie', emoji: '🧪', tier: 1 };
};

const mergePendingAndFresh = (pendingPosts: any[], freshData: any[]): any[] => {
  const remainingPending = pendingPosts.filter(pp => {
    return !freshData.some(fd => {
      if (String(pp.id) === String(fd.id)) return true;
      if (String(pp.id).startsWith('temp-') &&
          String(pp.user_id) === String(fd.user_id) &&
          (pp.content || '').trim() === (fd.content || '').trim() &&
          (pp.title || '').trim() === (fd.title || '').trim()) {
        return true;
      }
      return false;
    });
  });
  
  const filteredFresh = freshData.filter(fd => {
    return !remainingPending.some(pp => String(pp.id) === String(fd.id));
  });

  return [...remainingPending, ...filteredFresh];
};

function InnerApp() {
  const {
    token,
    user,
    setUser,
    setToken,
    currentPage,
    setCurrentPage,
    changePage,
    setPageFromUrl,
    showToast,
    showConfirm,
    triggerXpPopup,
    fetchUserProfile,
    fetchUsernamesDirectory,
    usernamesDirectory,
    equippedFrame,
    equippedTitle,
    xpSettings,
    setStreakOverlay,
    confirmEmail,
    setConfirmEmail,
    forgotEmail,
    setForgotEmail
  } = useAuth();

  const socket = useSocket();
  const { deepLinkTarget, setDeepLinkTarget } = useNotifications();
  const inProgressRequests = useRef<Record<string, boolean>>({});

  // App Data
  const [episodes, setEpisodes] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardTab, setLeaderboardTab] = useState('all-time');
  const [communityPosts, setCommunityPosts] = useState<any[]>([]);
  const [newsPosts, setNewsPosts] = useState<any[]>([]);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);
  const [isLoadingOlderPosts, setIsLoadingOlderPosts] = useState(false);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [newPostContent, setNewPostContent] = useState('');

  // Reporting state
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment' | 'message'; id: number; preview?: string; commentKind?: 'post_comment' | 'episode_comment' } | null>(null);
  const [reportReason, setReportReason] = useState('Spam');

  // Forms
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registerForm, setRegisterForm] = useState({ username: '', email: '', password: '', batch: 'PT 11' });
  const [confirmCode, setConfirmCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [loginReward, setLoginReward] = useState<any>(null);

  // Redeem code
  const [secretCode, setSecretCode] = useState('');
  const [redeemError, setRedeemError] = useState('');
  const [redeemSuccess, setRedeemSuccess] = useState('');



  // Question of the Day State
  const [dailyQuestion, setDailyQuestion] = useState<{
    active: boolean;
    has_answered: boolean;
    question?: {
      id: number;
      question: string;
      options: string[];
      correct_answer?: number;
      publish_at: string;
      status: string;
    };
    user_answer?: {
      selected_answer: number;
      is_correct: boolean;
      xp_awarded: number;
      answered_at: string;
    };
  } | null>(null);

  // Episode Details State
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<number | null>(null);
  const [episodeDetail, setEpisodeDetail] = useState<any>(null);
  const [episodeDetailLoading, setEpisodeDetailLoading] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [quizResult, setQuizResult] = useState<any>(null);
  const [commentInput, setCommentInput] = useState('');
  const [episodeInteracting, setEpisodeInteracting] = useState(false);
  const [replyingToComment, setReplyingToComment] = useState<any>(null);

  // Admin Section State
  const [adminSection, setAdminSection] = useState('episodes');
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminCodes, setAdminCodes] = useState([]);
  const [adminEpisodeForm, setAdminEpisodeForm] = useState({
    episode_number: '',
    title_ar: '', title_en: '', description: '', thumbnail_url: '', youtube_url: '',
    quiz_question: '', quiz_options: ['', '', '', ''], quiz_correct: 0,
    code: '', code_max_uses: 200, code_expiry: ''
  });
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [adminMessage, setAdminMessage] = useState('');
  const [adminCodeForm, setAdminCodeForm] = useState({ code: '', xp_reward: 50, type: 'social', episode_id: '', max_uses: 1000, expiry_date: '' });
  const [adminSuggestions, setAdminSuggestions] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);

  // Moderation state
  const [moderationUser, setModerationUser] = useState<{ username: string; id: number } | null>(null);
  const [moderationAction, setModerationAction] = useState('mute');
  const [moderationDuration, setModerationDuration] = useState('1d');

  // Post Details & Comments Sheet State
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [activeCommentsPost, setActiveCommentsPost] = useState<{ id: number; author?: string; kind?: 'post' | 'episode'; subtitle?: string } | null>(null);
  const [isCommentsPanelOpen, setIsCommentsPanelOpen] = useState(false);

  const handleOpenCommentsPanel = (postId: number, authorName?: string) => {
    setActiveCommentsPost({ id: postId, author: authorName, kind: 'post' });
    setIsCommentsPanelOpen(true);
  };

  // Episode discussions use the exact same sheet as post comments
  const handleOpenEpisodeComments = (episodeId: number, episodeTitle?: string) => {
    setActiveCommentsPost({ id: episodeId, kind: 'episode', subtitle: episodeTitle ? `الحلقة: ${episodeTitle}` : undefined });
    setIsCommentsPanelOpen(true);
  };

  const handleCloseCommentsPanel = () => {
    setIsCommentsPanelOpen(false);
  };

  const handleCommentCountChange = (postId: number, delta: number) => {
    setCommunityPosts(prev => prev.map(p => 
      p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 0) + delta) } : p
    ));
    setNewsPosts(prev => prev.map(p => 
      p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 0) + delta) } : p
    ));
  };

  const handleSharePost = async (postId: number) => {
    const ref = user ? user.username : '';
    const shareLink = `${window.location.origin}/post/${postId}${ref ? '?ref=' + ref : ''}`;
    const targetPost = communityPosts.find(p => p.id === postId) || newsPosts.find(p => p.id === postId);
    const postTitle = targetPost?.title || 'بوست من مجتمع ليه فيزيو';
    const postText = targetPost?.content ? `${targetPost.content.substring(0, 100)}...` : 'شوف البوست ده على ليه فيزيو!';

    // Always copy link to clipboard reliably
    try {
      await copyToClipboard(shareLink);
      showToast('اتنسخ لينك البوست! 🔗');
    } catch {
      showToast('اتنسخ لينك البوست! 🔗');
    }

    // Open native share sheet on mobile or desktop browsers if supported
    if (navigator.share) {
      try {
        await navigator.share({
          title: postTitle,
          text: postText,
          url: shareLink
        });
      } catch {
        // Share cancelled or closed by user
      }
    }
  };

  // Hooks bindings
  const [communityTab, setCommunityTab] = useState<'feed' | 'chat'>('feed');
  const chatHook = useChat(communityTab);
  const gamesHook = useGames();

  const { handleUrlRouting } = useUrlRouting({
    token,
    setToken,
    setUser,
    fetchUserProfile,
    setCurrentPage,
    setPageFromUrl,
    setCommunityTab,
    setSelectedEpisodeId,
    setSelectedPostId,
    setEpisodeDetailLoading,
    fetchEpisodeDetail,
    gamesHook,
    showToast,
    openCommentsPanel: handleOpenCommentsPanel,
  });

  // Warm the most-visited code-split pages after first paint
  useEffect(() => {
    prefetchCorePages();
  }, []);

  // Initial Fetching & Routing Setup
  useEffect(() => {
    fetchEpisodes();
    fetchCommunityPosts();
    fetchNewsPosts();
    fetchLeaderboard();
    fetchPublicSuggestions();

    handleUrlRouting();
    const onPopState = () => {
      handleUrlRouting();
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [token]);

  // Load cached posts list immediately on user availability or token presence
  useEffect(() => {
    const userId = getUserId(user, token);
    if (userId) {
      feedCacheService.get(`feed_${userId}`).then(cache => {
        if (cache && cache.data) {
          setCommunityPosts(cache.data);
        }
      });
      feedCacheService.get(`news_${userId}`).then(cache => {
        if (cache && cache.data) {
          setNewsPosts(cache.data);
        }
      });
      feedCacheService.get(`episodes_${userId}`).then(cache => {
        if (cache && cache.data) {
          setEpisodes(cache.data);
        }
      });
    } else {
      setCommunityPosts([]);
      setNewsPosts([]);
      setEpisodes([]);
    }
  }, [user?.id, token]);

  // Load cached leaderboard immediately on tab/batch changes
  useEffect(() => {
    const userId = getUserId(user, token);
    if (userId) {
      const cacheKey = `leaderboard_${userId}_${leaderboardTab}_${user?.batch || ''}`;
      feedCacheService.get(cacheKey).then(cache => {
        if (cache && cache.data) {
          setLeaderboard(cache.data);
        }
      });
    } else {
      setLeaderboard([]);
    }
  }, [user?.batch, leaderboardTab, token, user?.id]);

  // Sync communityTab and currentPage states
  useEffect(() => {
    if (currentPage === 'community') {
      setCommunityTab('chat');
    } else if (currentPage === 'home') {
      setCommunityTab('feed');
    }
  }, [currentPage]);

  // Sync fresh data when app comes back online
  useEffect(() => {
    const handleOnlineSync = () => {
      fetchEpisodes();
      fetchCommunityPosts();
      fetchNewsPosts();
      fetchLeaderboard();
      fetchPublicSuggestions();
    };
    window.addEventListener('app_online', handleOnlineSync);
    return () => window.removeEventListener('app_online', handleOnlineSync);
  }, [token]);

  useEffect(() => {
    const handleNewsPublished = () => {
      fetchNewsPosts();
      fetchCommunityPosts();
    };
    window.addEventListener('news_published', handleNewsPublished);
    return () => window.removeEventListener('news_published', handleNewsPublished);
  }, [token]);

  // Handle auto-joining pending game code
  useEffect(() => {
    if (token) {
      const pendingCode = sessionStorage.getItem('pendingGameCode');
      if (pendingCode) {
        sessionStorage.removeItem('pendingGameCode');
        gamesHook.handleJoinGameRoom(pendingCode);
      }
    }
  }, [token]);

  useAppSockets({
    socket,
    user,
    setUser,
    token,
    leaderboardTab,
    setCommunityPosts,
    setNewsPosts,
    setEpisodes,
    setSuggestions,
    setAdminSuggestions,
    setAdminCodes,
    setLeaderboard,
    setDailyQuestion,
    fetchDailyQuestion,
    fetchEpisodes,
    fetchCommunityPosts,
    fetchNewsPosts,
    fetchLeaderboard,
    fetchPublicSuggestions,
    showToast,
    triggerXpPopup,
    playChatSound,
  });

  // Handle reconnect background validation and safe updates
  useEffect(() => {
    const handleReconnectSync = () => {
      showToast('رجع الاتصال، بنحدّث البيانات…');
      fetchEpisodes(true);
      fetchCommunityPosts(undefined, true);
      fetchNewsPosts(true);
      fetchLeaderboard(true);
      fetchPublicSuggestions();
    };
    window.addEventListener('socket_reconnect', handleReconnectSync);
    return () => window.removeEventListener('socket_reconnect', handleReconnectSync);
  }, [token, user?.batch, leaderboardTab]);

  // (/post/:id links render PostDetail directly; deep-link highlighting lives there.)



  async function fetchDailyQuestion() {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/questions/daily`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setDailyQuestion(data);
      }
    } catch (e) {
      console.error('Failed to fetch daily question:', e);
    }
  };

  const handleAnswerQuestion = async (questionId: number, selectedAnswer: number) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/questions/daily/answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ question_id: questionId, selected_answer: selectedAnswer })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.is_correct ? `✅ إجابة صح! +${data.xp_awarded} XP ⚡` : `❌ إجابة غلط، بس كسبت +${data.xp_awarded} XP ⚡`);
        playChatSound(data.is_correct ? 'win' : 'error');
        fetchDailyQuestion();
        fetchUserProfile();
      } else {
        showToast(data.error || 'معرفناش نبعت الإجابة.');
        playChatSound('error');
      }
    } catch (err) {
      showToast('مشكلة في الاتصال.');
      playChatSound('error');
    }
  };

  useEffect(() => {
    if (currentPage === 'home') {
      fetchUserProfile();
      fetchEpisodes();
      fetchCommunityPosts();
      fetchNewsPosts();
      fetchLeaderboard();
      fetchDailyQuestion();
    } else if (currentPage === 'episodes') {
      fetchEpisodes();
    } else if (currentPage === 'news') {
      fetchNewsPosts();
    }
  }, [currentPage, token]);

  // Reset auth errors/success on navigation to prevent carrying over
  useEffect(() => {
    setAuthError('');
    setAuthSuccess('');
  }, [currentPage]);

  // Revalidate leaderboard when batch or tab changes
  useEffect(() => {
    if (currentPage === 'home' || currentPage === 'leaderboard') {
      fetchLeaderboard();
    }
  }, [user?.batch, leaderboardTab, currentPage]);

  async function fetchEpisodes(forceRefresh: boolean = false) {
    const reqKey = 'episodes';
    if (inProgressRequests.current[reqKey]) return;
    inProgressRequests.current[reqKey] = true;

    const userId = getUserId(user, token);
    let showSpinner = true;
    try {
      if (userId) {
        const cache = await feedCacheService.get(`episodes_${userId}`);
        if (cache && cache.data && cache.data.length > 0) {
          setEpisodes(cache.data);
          const cacheAge = Date.now() - cache.cachedAt;
          const ttl = 5 * 60 * 1000;
          if (cacheAge < ttl && !forceRefresh) {
            showSpinner = false;
          }
        }
      }

      const res = await episodeService.fetchEpisodes(token);
      if (res.ok) {
        const data = await res.json();
        setEpisodes(prev => {
          if (JSON.stringify(prev) !== JSON.stringify(data)) {
            if (userId) {
              feedCacheService.set(`episodes_${userId}`, data);
            }
            return data;
          }
          return prev;
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      inProgressRequests.current[reqKey] = false;
    }
  };

  async function fetchLeaderboard(forceRefresh: boolean = false) {
    const userId = getUserId(user, token);
    const cacheKey = `leaderboard_${userId}_${leaderboardTab}_${user?.batch || ''}`;
    const reqKey = `leaderboard_${leaderboardTab}_${user?.batch || ''}`;
    if (inProgressRequests.current[reqKey]) return;
    inProgressRequests.current[reqKey] = true;

    try {
      if (userId) {
        const cache = await feedCacheService.get(cacheKey);
        if (cache && cache.data && cache.data.length > 0) {
          setLeaderboard(cache.data);
        }
      }

      const res = await gameService.fetchLeaderboard(leaderboardTab, user?.batch);
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(prev => {
          if (JSON.stringify(prev) !== JSON.stringify(data)) {
            if (userId) {
              feedCacheService.set(cacheKey, data);
            }
            return data;
          }
          return prev;
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      inProgressRequests.current[reqKey] = false;
    }
  };

  const fetchAdminUsers = async () => {
    if (!token) return;
    try {
      const res = await authService.fetchAdminUsers(token);
      const data = await res.json();
      if (res.ok) setAdminUsers(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAdminCodes = async () => {
    if (!token) return;
    try {
      const res = await gameService.fetchAdminCodes(token);
      const data = await res.json();
      if (res.ok) setAdminCodes(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAdminSuggestions = async () => {
    if (!token) return;
    try {
      const res = await communityService.fetchAdminSuggestions(token);
      const data = await res.json();
      if (res.ok) setAdminSuggestions(data);
    } catch (e) {
      console.error(e);
    }
  };

  async function fetchPublicSuggestions() {
    try {
      const res = await communityService.fetchSuggestions(token);
      const data = await res.json();
      if (res.ok) setSuggestions(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdminCreateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setAdminSubmitting(true);
    setAdminMessage('');
    try {
      const res = await gameService.adminCreateCode({
        code: adminCodeForm.code,
        xp_reward: Number(adminCodeForm.xp_reward),
        type: adminCodeForm.type,
        episode_id: adminCodeForm.type === 'episode' && adminCodeForm.episode_id ? Number(adminCodeForm.episode_id) : null,
        max_uses: Number(adminCodeForm.max_uses),
        expiry_date: adminCodeForm.expiry_date || null
      }, token);
      const data = await res.json();
      setAdminMessage(data.message || data.error);
      if (res.ok) {
        showToast('كود الـ XP اتعمل! 🔑');
        if (data.code) {
          const newCodeObj = {
            ...data.code,
            id: data.code.id ?? data.code._id ?? data.id,
            isNewHighlight: true
          };
          setAdminCodes((prev: any[]) => {
            const idStr = String(newCodeObj.id);
            const exists = prev.some(c => String(c.id ?? c._id) === idStr || (c.code && c.code === newCodeObj.code));
            if (exists) {
              return prev.map(c => (String(c.id ?? c._id) === idStr || (c.code && c.code === newCodeObj.code)) ? { ...c, ...newCodeObj } : c);
            }
            return [newCodeObj, ...prev];
          });
        } else {
          fetchAdminCodes();
        }
        setAdminCodeForm({ code: '', xp_reward: 50, type: 'social', episode_id: '', max_uses: 1000, expiry_date: '' });
      }
    } catch (err) {
      setAdminMessage('مش قادرين نوصل للسيرفر.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleAdminUpdateCode = async (codeId: number | string): Promise<boolean> => {
    if (!token) return false;
    setAdminSubmitting(true);
    setAdminMessage('');
    try {
      const res = await gameService.adminUpdateCode(codeId, {
        code: adminCodeForm.code,
        xp_reward: Number(adminCodeForm.xp_reward),
        type: adminCodeForm.type,
        episode_id: adminCodeForm.type === 'episode' && adminCodeForm.episode_id ? Number(adminCodeForm.episode_id) : null,
        max_uses: Number(adminCodeForm.max_uses),
        expiry_date: adminCodeForm.expiry_date || null
      }, token);
      const data = await res.json();
      setAdminMessage(data.message || data.error);
      if (res.ok) {
        showToast('كود الـ XP اتعدّل! ✏️');
        if (data.code) {
          const updatedObj = {
            ...data.code,
            id: data.code.id ?? data.code._id ?? codeId
          };
          const idStr = String(updatedObj.id);
          setAdminCodes((prev: any[]) => prev.map(c => String(c.id ?? c._id) === idStr ? { ...c, ...updatedObj } : c));
        } else {
          fetchAdminCodes();
        }
        setAdminCodeForm({ code: '', xp_reward: 50, type: 'social', episode_id: '', max_uses: 1000, expiry_date: '' });
        return true;
      }
      return false;
    } catch (err) {
      setAdminMessage('مش قادرين نوصل للسيرفر.');
      return false;
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleAdminUpdateUserRole = async (userId: number, newRole: string) => {
    if (!token) return;
    try {
      const res = await authService.toggleUserRole(userId, newRole, token);
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'الصلاحية اتغيرت! 🎉');
        fetchAdminUsers();
      } else {
        showToast(data.error || 'معرفناش نغيّر الصلاحية.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  const handleAdminUpdateSuggestionStatus = async (suggestionId: number, status: 'approved' | 'rejected', action?: string, reason?: string) => {
    if (!token) return;
    try {
      const body: any = { status };
      if (action) body.action = action;
      if (reason) body.reason = reason;

      const res = await fetch(`${API_BASE}/api/admin/suggestions/${suggestionId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        showToast('الاقتراح اتراجع!');
        fetchAdminSuggestions();
        fetchPublicSuggestions();
      } else {
        const data = await res.json();
        showToast(data.error || 'معرفناش نحدّث الاقتراح.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  const handleCreateSuggestion = async (
    title: string,
    content: string,
    imageUrl?: string | null,
    isPrivate?: boolean
  ) => {
    if (!token) {
      showToast('سجّل دخول عشان تقدّم اقتراح. 🔐');
      return;
    }
    try {
      const res = await communityService.createSuggestion(title, content, token, imageUrl, isPrivate);
      const data = await res.json();
      if (res.ok) {
        showToast(
          isPrivate
            ? 'تم إرسال اقتراحك الخاص للمشرفين والإدارة فقط 🔒'
            : 'شكرًا! الاقتراح وصل وهتاخد الـ XP أول ما الإدارة توافق عليه ⏳💡'
        );
        fetchPublicSuggestions();
        fetchUserProfile();
      } else {
        showToast(data.error || 'معرفناش نبعت الاقتراح.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  const handleUpvoteSuggestion = async (suggestionId: number) => {
    if (!token) {
      showToast('سجّل دخول عشان تصوّت. 🔐');
      return;
    }
    try {
      const res = await communityService.upvoteSuggestion(suggestionId, token);
      const data = await res.json();
      if (res.ok) {
        playChatSound('success');
        fetchPublicSuggestions();
      } else {
        showToast(data.error || 'معرفناش نسجّل صوتك.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  const handleEditSuggestion = async (suggestionId: number, title: string, content: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/suggestions/${suggestionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title, content })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'التعديل اتبعت للمراجعة. ⏳');
        fetchPublicSuggestions();
        fetchAdminSuggestions();
      } else {
        showToast(data.error || 'معرفناش نعدّل الاقتراح.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  const handleCancelSuggestionRevision = async (suggestionId: number) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/suggestions/${suggestionId}/revision`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'التعديلات المعلّقة اتلغت.');
        fetchPublicSuggestions();
        fetchAdminSuggestions();
      } else {
        showToast(data.error || 'معرفناش نلغي التعديل.');
      }
    } catch (e) {
      showToast('الاتصال فشل.');
    }
  };

  useEffect(() => {
    if (currentPage === 'admin' && (user?.role === 'admin' || user?.role === 'owner')) {
      fetchAdminUsers();
      fetchAdminCodes();
      fetchAdminSuggestions();
    }
  }, [currentPage, user, token]);

  async function fetchCommunityPosts(beforeId?: string, forceRefresh: boolean = false) {
    const userId = getUserId(user, token);

    if (beforeId) {
      setIsLoadingOlderPosts(true);
      try {
        const res = await communityService.fetchCommunityPosts(beforeId, token);
        const data = await res.json();
        if (res.ok) {
          setCommunityPosts(prev => {
            const existingIds = new Set(prev.map(p => String(p.id)));
            const pendingPosts = prev.filter(p => p.pending);
            const newPosts = data.filter((p: any) => {
              if (existingIds.has(String(p.id))) return false;
              if (pendingPosts.some(pp => 
                String(pp.user_id) === String(p.user_id) && 
                pp.content === p.content && 
                pp.title === p.title
              )) {
                return false;
              }
              return true;
            });
            if (newPosts.length === 0) {
              setHasMorePosts(false);
            }
            const updated = [...prev, ...newPosts];
            return updated;
          });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoadingOlderPosts(false);
      }
      return;
    }

    const reqKey = 'feed_main';
    if (inProgressRequests.current[reqKey]) return;
    inProgressRequests.current[reqKey] = true;

    let showSpinner = true;
    if (userId) {
      const cache = await feedCacheService.get(`feed_${userId}`);
      if (cache && cache.data && cache.data.length > 0) {
        setCommunityPosts(prev => {
          const pendingPosts = prev.filter(p => p.pending);
          const merged = mergePendingAndFresh(pendingPosts, cache.data);

          return merged;
        });

        const cacheAge = Date.now() - cache.cachedAt;
        const ttl = 5 * 60 * 1000;
        if (cacheAge < ttl && !forceRefresh) {
          showSpinner = false;
        }
      }
    }

    if (showSpinner) {
      setIsRefreshingFeed(true);
    }

    try {
      const res = await communityService.fetchCommunityPosts(undefined, token);
      if (res.ok) {
        const data = await res.json();
        setCommunityPosts(prev => {
          const pendingPosts = prev.filter(p => p.pending);
          const freshData = data || [];
          const merged = mergePendingAndFresh(pendingPosts, freshData);

          if (userId) {
            feedCacheService.set(`feed_${userId}`, merged);
          }
          setHasMorePosts(freshData.length >= 10);
          return merged;
        });
      } else if (showSpinner) {
        showToast('أوفلاين: بنعرض آخر بوستات اتحمّلت.');
      }
    } catch (e) {
      console.error(e);
      if (showSpinner) {
        showToast('أوفلاين: بنعرض آخر بوستات اتحمّلت.');
      }
    } finally {
      if (showSpinner) {
        setIsRefreshingFeed(false);
      }
      inProgressRequests.current[reqKey] = false;
    }
  };

  async function fetchNewsPosts(forceRefresh: boolean = false) {
    const reqKey = 'news';
    if (inProgressRequests.current[reqKey]) return;
    inProgressRequests.current[reqKey] = true;

    const userId = getUserId(user, token);
    let showSpinner = true;
    try {
      if (userId) {
        const cache = await feedCacheService.get(`news_${userId}`);
        if (cache && cache.data && cache.data.length > 0) {
          setNewsPosts(prev => {
            const pending = prev.filter(p => p.pending);
            const merged = mergePendingAndFresh(pending, cache.data);
            return merged;
          });
          const cacheAge = Date.now() - cache.cachedAt;
          const ttl = 5 * 60 * 1000;
          if (cacheAge < ttl && !forceRefresh) {
            showSpinner = false;
          }
        }
      }

      const res = await communityService.fetchNewsPosts(token);
      const data = await res.json();
      if (res.ok) {
        setNewsPosts(prev => {
          const pending = prev.filter(p => p.pending);
          const freshData = data || [];
          const merged = mergePendingAndFresh(pending, freshData);

          if (userId) {
            feedCacheService.set(`news_${userId}`, merged);
          }
          return merged;
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      inProgressRequests.current[reqKey] = false;
    }
  };

  const handleRedeem = async (e: any, episodeId?: number) => {
    if (e && e.preventDefault) e.preventDefault();
    setRedeemError('');
    setRedeemSuccess('');
    if (!token) {
      setRedeemError('سجّل دخول الأول.');
      return;
    }
    try {
      const res = await gameService.redeemXpCode(secretCode, token, episodeId);
      const data = await res.json();
      if (res.ok) {
        setRedeemSuccess(data.message);
        setSecretCode('');
        playChatSound('success');
        triggerXpPopup(data.xp_earned);
        fetchUserProfile();
        fetchLeaderboard();
      } else {
        setRedeemError(data.error);
        playChatSound('error');
      }
    } catch (e) {
      setRedeemError('الكود ماشتغلش.');
    }
  };

  // Auth Operations
  const {
    handleLogin,
    handleRegister,
    handleConfirm,
    handleForgotPassword,
    handleResetPassword
  } = useAppAuth({
    token,
    setToken,
    setUser,
    confirmEmail,
    setConfirmEmail,
    setForgotEmail,
    forgotEmail,
    loginForm,
    setLoginForm,
    registerForm,
    setRegisterForm,
    confirmCode,
    setConfirmCode,
    setAuthError,
    setAuthSuccess,
    setStreakOverlay,
    xpSettings,
    playChatSound,
    setCurrentPage,
    fetchUserProfile,
    fetchLeaderboard,
    showToast
  });

  const navigateToEpisode = (id: number) => {
    setSelectedEpisodeId(id);
    changePage('episode-detail', { id });
    setEpisodeDetailLoading(true);
    fetchEpisodeDetail(id);
  };

  // ── Deep links (notifications, moderator reports, push / shared URLs) ──────
  // Arriving on /post/:id?comment=X or /episodes/:id?comment=X from outside the app
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const commentId = parseInt(params.get('comment') || '', 10);
    if (!commentId) return;
    const postMatch = window.location.pathname.match(/^\/posts?\/(\d+)/);
    const epMatch = window.location.pathname.match(/^\/episodes\/(\d+)/);
    if (postMatch) {
      setDeepLinkTarget({ type: 'comment', postId: Number(postMatch[1]), commentId });
    } else if (epMatch) {
      setDeepLinkTarget({ type: 'episode_comment', episodeId: Number(epMatch[1]), commentId });
    }
    params.delete('comment');
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : ''));
  }, []);

  useEffect(() => {
    const t = deepLinkTarget;
    if (!t) return;

    // Posts & post comments always open on the post page, so old posts work too
    if ((t.type === 'post' || t.type === 'comment') && t.postId) {
      const pid = Number(t.postId);
      setSelectedPostId(pid);
      if (currentPage !== 'post-detail') changePage('post-detail', { id: pid });
      if (t.type === 'comment' && !(isCommentsPanelOpen && activeCommentsPost?.kind !== 'episode' && activeCommentsPost?.id === pid)) {
        handleOpenCommentsPanel(pid);
      }
      return;
    }

    if (t.type === 'episode' && t.episodeId) {
      navigateToEpisode(Number(t.episodeId));
      setDeepLinkTarget(null);
      return;
    }

    if (t.type === 'episode_comment' && t.episodeId) {
      const eid = Number(t.episodeId);
      if (selectedEpisodeId !== eid || currentPage !== 'episode-detail') navigateToEpisode(eid);
      if (!(isCommentsPanelOpen && activeCommentsPost?.kind === 'episode' && activeCommentsPost?.id === eid)) {
        handleOpenEpisodeComments(eid);
      }
    }
  }, [deepLinkTarget]);

  async function fetchEpisodeDetail(id: number) {
    try {
      const res = await episodeService.fetchEpisodeDetail(id, token);
      const data = await res.json();
      if (res.ok) setEpisodeDetail(data);
    } catch (e) {
      console.error(e);
    } finally {
      setEpisodeDetailLoading(false);
    }
  };

  const handleEpisodeInteract = async (type: string, content?: string, parentId?: number) => {
    if (!token || !selectedEpisodeId) return;
    setEpisodeInteracting(true);

    const commentLikeXp = 2;
    let wasCommentLiked = false;
    if (type === 'comment_like' && episodeDetail && episodeDetail.episode?.id === selectedEpisodeId && parentId) {
      for (const c of episodeDetail.comments || []) {
        if (c.id === parentId) { wasCommentLiked = c.has_liked; break; }
        const reply = (c.replies || []).find((r: any) => r.id === parentId);
        if (reply) { wasCommentLiked = reply.has_liked; break; }
      }
    }

    if (type === 'comment_like' && episodeDetail && episodeDetail.episode?.id === selectedEpisodeId) {
      setEpisodeDetail((prev: any) => {
        if (!prev) return prev;
        const updatedComments = prev.comments.map((c: any) => {
          if (c.id === parentId) {
            return { ...c, has_liked: !c.has_liked, likes_count: c.likes_count + (c.has_liked ? -1 : 1) };
          }
          if (c.replies) {
            return {
              ...c,
              replies: c.replies.map((r: any) =>
                r.id === parentId ? { ...r, has_liked: !r.has_liked, likes_count: r.likes_count + (r.has_liked ? -1 : 1) } : r
              )
            };
          }
          return c;
        });
        return { ...prev, comments: updatedComments };
      });
    }

    const xpDelta = wasCommentLiked ? -commentLikeXp : commentLikeXp;
    if (type === 'comment_like') {
      setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp + xpDelta, weekly_xp: (prev.weekly_xp || 0) + xpDelta } : prev);
      triggerXpPopup(xpDelta);
    }

    try {
      if (type === 'like') {
        await handleLikeEpisode(selectedEpisodeId);
      } else if (type === 'comment') {
        const res = await episodeService.addComment(selectedEpisodeId, content || '', parentId, token);
        const data = await res.json();
        if (res.ok) {
          triggerXpPopup(data.xp_earned || 15);
          setCommentInput('');
          setReplyingToComment(null);
          fetchEpisodeDetail(selectedEpisodeId);
          fetchUserProfile();
        }
      } else if (type === 'comment_like' && parentId) {
        const res = await fetch(`${API_BASE}/api/episodes/${selectedEpisodeId}/interact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
          body: JSON.stringify({ type: 'comment_like', parent_id: parentId })
        });
        if (res.ok) {
          fetchUserProfile();
        } else {
          setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
          fetchEpisodeDetail(selectedEpisodeId);
        }
      }
    } catch (e) {
      if (type === 'comment_like') {
        setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
      }
      console.error(e);
    } finally {
      setEpisodeInteracting(false);
    }
  };

  const handleLikeEpisode = async (episodeId: number) => {
    if (!token) {
      showToast('سجّل دخول عشان تعمل لايك.');
      return;
    }
    playChatSound('react');
    const likeXp = 5;
    const currentEp = (episodes as any[]).find((ep: any) => ep.id === episodeId);
    const wasLiked = currentEp?.isLiked ?? (episodeDetail?.episode?.id === episodeId ? episodeDetail.has_liked : false);
    
    setEpisodes((prev: any) => prev.map((ep: any) => {
      if (ep.id !== episodeId) return ep;
      return { ...ep, isLiked: !ep.isLiked, likes_count: ep.likes_count + (ep.isLiked ? -1 : 1) };
    }));
    if (episodeDetail && episodeDetail.episode?.id === episodeId) {
      setEpisodeDetail((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          has_liked: !prev.has_liked,
          likes_count: prev.likes_count + (prev.has_liked ? -1 : 1)
        };
      });
    }

    const xpDelta = wasLiked ? -likeXp : likeXp;
    setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp + xpDelta, weekly_xp: (prev.weekly_xp || 0) + xpDelta } : prev);
    triggerXpPopup(xpDelta);

    try {
      const res = await episodeService.likeEpisode(episodeId, token);
      if (res.ok) {
        fetchUserProfile();
      } else {
        setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
        fetchEpisodes();
      }
    } catch (e) {
      setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
      fetchEpisodes();
    }
  };

  const handleShareEpisode = async (episodeId: number) => {
    const ref = user ? user.username : '';
    const shareLink = `${window.location.origin}/episodes/${episodeId}${ref ? '?ref=' + ref : ''}`;
    await copyToClipboard(shareLink).catch(() => {});
    showToast('اتنسخ لينك الحلقة! 🔗');

    if (token) {
      try {
        const res = await episodeService.shareEpisode(episodeId, token);
        if (res.ok) {
          setEpisodes(prev => prev.map(ep => (
            ep.id === episodeId
              ? { ...ep, shares_count: (ep.shares_count || 0) + 1 }
              : ep
          )));
        }
      } catch (error) {
        console.error('Error recording episode share:', error);
      }
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'حلقة من Leh Physio',
          text: 'شوف الحلقة دي على Leh Physio',
          url: shareLink,
        });
      } catch {
        // The native share sheet may be dismissed by the user.
      }
    }
  };

  const handleQuizSubmit = async (quizId: number) => {
    if (quizAnswer === null || !token || !selectedEpisodeId) return;
    try {
      const res = await episodeService.submitQuiz(selectedEpisodeId, quizId, quizAnswer, token);
      const data = await res.json();
      if (res.ok) {
        setQuizResult(data);
        const isCorrect = Boolean(data.is_correct ?? data.isCorrect);
        if (isCorrect) {
          playChatSound('win');
          triggerXpPopup(data.xp_earned || 150);
        } else {
          playChatSound('error');
        }
        fetchUserProfile();
      } else {
        showToast(data.error || 'حصلت مشكلة في إرسال الإجابة.');
      }
    } catch (e) {
      console.error(e);
      showToast('مش قادرين نوصل للسيرفر.');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      const res = await episodeService.deleteComment(commentId, token);
      if (res.ok) {
        triggerXpPopup(-15);
        if (selectedEpisodeId) fetchEpisodeDetail(selectedEpisodeId);
        fetchUserProfile();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleEditComment = async (commentId: number, content: string) => {
    if (!content.trim()) return;
    try {
      const res = await episodeService.editComment(commentId, content, token);
      if (res.ok) {
        if (selectedEpisodeId) fetchEpisodeDetail(selectedEpisodeId);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleQuizSubmitRedirect = async (quizId: number) => {
    handleQuizSubmit(quizId);
  };



  const handleCreatePost = async (title: string, content: string, imageUrl: string, isNews: boolean = false) => {
    if (!token || !user) return;
    const userId = getUserId(user, token);

    const ROLE_WEIGHTS = { user: 0, moderator: 1, admin: 2, owner: 3 };
    const userWeight = ROLE_WEIGHTS[user.role as keyof typeof ROLE_WEIGHTS] || 0;
    const isApprovedStaff = userWeight >= 1;

    // Create local pending post object
    const tempId = `temp-${Date.now()}`;
    const pendingPost = {
      id: tempId,
      user_id: user.id,
      username: user.username,
      avatar_url: user.avatar_url,
      equipped_frame: user.equipped_frame || 'none',
      batch: user.batch || '',
      rank: getClientRank(user.total_xp || 0),
      title: title || null,
      content: content,
      image_url: imageUrl || null,
      likes_count: 0,
      shares_count: 0,
      comments_count: 0,
      created_at: new Date().toISOString(),
      status: isApprovedStaff ? 'approved' : 'pending',
      pending: !isApprovedStaff,
      isLiked: false,
      is_news: isNews
    };

    // Insert the post immediately into the current feed and save it to the cache
    if (isNews) {
      setNewsPosts(prev => {
        const updated = [pendingPost, ...prev];
        if (userId) feedCacheService.set(`news_${userId}`, updated);
        return updated;
      });
    } else {
      setCommunityPosts(prev => {
        const updated = [pendingPost, ...prev];
        if (userId) feedCacheService.set(`feed_${userId}`, updated);
        return updated;
      });
    }

    try {
      const res = await communityService.createPost(title, content, imageUrl, isNews, token);
      const data = await res.json();

      if (res.ok) {
        showToast(data.message || 'البوست اتنشر! 🎉');
        fetchUserProfile();

        if (isNews) {
          setNewsPosts(prev => {
            const updated = prev.map(p => {
              if (p.id === tempId) {
                return {
                  ...p,
                  id: data.id,
                  status: data.status,
                  pending: data.status === 'pending'
                };
              }
              return p;
            });
            if (userId) feedCacheService.set(`news_${userId}`, updated);
            return updated;
          });
          fetchNewsPosts(true);
        } else {
          setCommunityPosts(prev => {
            const updated = prev.map(p => {
              if (p.id === tempId) {
                return {
                  ...p,
                  id: data.id,
                  status: data.status,
                  pending: data.status === 'pending'
                };
              }
              return p;
            });
            if (userId) feedCacheService.set(`feed_${userId}`, updated);
            return updated;
          });
          fetchCommunityPosts(undefined, true);
        }
      } else {
        showToast(data.error || 'معرفناش ننشر البوست.');
        if (isNews) {
          setNewsPosts(prev => {
            const updated = prev.filter(p => p.id !== tempId);
            if (userId) feedCacheService.set(`news_${userId}`, updated);
            return updated;
          });
        } else {
          setCommunityPosts(prev => {
            const updated = prev.filter(p => p.id !== tempId);
            if (userId) feedCacheService.set(`feed_${userId}`, updated);
            return updated;
          });
        }
      }
    } catch (err) {
      showToast('الاتصال فشل.');
      if (isNews) {
        setNewsPosts(prev => {
          const updated = prev.filter(p => p.id !== tempId);
          if (userId) feedCacheService.set(`news_${userId}`, updated);
          return updated;
        });
      } else {
        setCommunityPosts(prev => {
          const updated = prev.filter(p => p.id !== tempId);
          if (userId) feedCacheService.set(`feed_${userId}`, updated);
          return updated;
        });
      }
    }
  };

  const handleEditPost = async (postId: number, content: string, imageUrl: string, title?: string | null) => {
    if (!token || !user) return;
    const userId = getUserId(user, token);
    try {
      const res = await communityService.editPost(postId, content, imageUrl, token);
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'البوست اتعدّل!');
        
        setCommunityPosts(prev => {
          const updated = prev.map(p => {
            if (p.id === postId) {
              return {
                ...p,
                content,
                image_url: imageUrl,
                status: data.status || p.status
              };
            }
            return p;
          });
          if (userId) feedCacheService.set(`feed_${userId}`, updated);
          return updated;
        });

        setNewsPosts(prev => {
          const updated = prev.map(p => {
            if (p.id === postId) {
              return {
                ...p,
                content,
                image_url: imageUrl,
                status: data.status || p.status
              };
            }
            return p;
          });
          if (userId) feedCacheService.set(`news_${userId}`, updated);
          return updated;
        });

        fetchCommunityPosts(undefined, true);
        fetchNewsPosts(true);
      } else {
        showToast(data.error || 'معرفناش نعدّل البوست.');
      }
    } catch (err) {
      showToast('مشكلة في الاتصال.');
    }
  };

  const handleDeletePost = async (postId: number) => {
    showConfirm(
      'حذف البوست',
      'متأكد إنك عايز تمسح البوست؟ مش هتقدر ترجّعه.',
      async () => {
        if (!token || !user) return;
        const userId = getUserId(user, token);
        try {
          const res = await communityService.deletePost(postId, token);
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'البوست اتمسح.');
            
            setCommunityPosts(prev => {
              const updated = prev.filter(p => p.id !== postId);
              if (userId) feedCacheService.set(`feed_${userId}`, updated);
              return updated;
            });
            setNewsPosts(prev => {
              const updated = prev.filter(p => p.id !== postId);
              if (userId) feedCacheService.set(`news_${userId}`, updated);
              return updated;
            });

            fetchCommunityPosts(undefined, true);
            fetchNewsPosts(true);
          } else {
            showToast(data.error || 'معرفناش نمسح البوست.');
          }
        } catch (err) {
          showToast('مشكلة في الاتصال.');
        }
      },
      undefined, 'احذف', 'إلغاء', 'danger'
    );
  };

  const handleCancelPostRevision = async (postId: number) => {
    showConfirm(
      'إلغاء التعديل المعلّق',
      'متأكد إنك عايز تلغي التعديل؟ البوست هيرجع للنسخة المنشورة.',
      async () => {
        if (!token || !user) return;
        const userId = getUserId(user, token);
        try {
          const res = await fetch(`${API_BASE}/api/community/posts/${postId}/revision`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'التعديل المعلّق اتلغى.');
            
            setCommunityPosts(prev => {
              const updated = prev.map(p => {
                if (p.id === postId) {
                  return { ...p, edit_draft: null };
                }
                return p;
              });
              if (userId) feedCacheService.set(`feed_${userId}`, updated);
              return updated;
            });

            fetchCommunityPosts(undefined, true);
          } else {
            showToast(data.error || 'معرفناش نلغي التعديل.');
          }
        } catch (err) {
          showToast('مشكلة في الاتصال.');
        }
      },
      undefined, 'إلغاء التعديل', 'إلغاء', 'warning'
    );
  };

  const handleLikePost = async (postId: number) => {
    if (!token || !user) return;
    const userId = getUserId(user, token);
    playChatSound('react');
    const likeXp = 5;

    const currentPost = communityPosts.find((p: any) => p.id === postId) || newsPosts.find((p: any) => p.id === postId);
    const wasLiked = currentPost?.isLiked ?? false;
    const xpDelta = wasLiked ? -likeXp : likeXp;

    setCommunityPosts((prev: any[]) => {
      const updated = prev.map((p: any) => {
        if (p.id !== postId) return p;
        return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
      });
      if (userId) feedCacheService.set(`feed_${userId}`, updated);
      return updated;
    });
    setNewsPosts((prev: any[]) => {
      const updated = prev.map((p: any) => {
        if (p.id !== postId) return p;
        return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
      });
      if (userId) feedCacheService.set(`news_${userId}`, updated);
      return updated;
    });

    setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp + xpDelta, weekly_xp: (prev.weekly_xp || 0) + xpDelta } : prev);
    triggerXpPopup(xpDelta);

    try {
      const res = await communityService.likePost(postId, token);
      if (res.ok) {
        fetchUserProfile();
      } else {
        setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
        
        setCommunityPosts((prev: any[]) => {
          const updated = prev.map((p: any) => {
            if (p.id !== postId) return p;
            return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
          });
          if (userId) feedCacheService.set(`feed_${userId}`, updated);
          return updated;
        });
        setNewsPosts((prev: any[]) => {
          const updated = prev.map((p: any) => {
            if (p.id !== postId) return p;
            return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
          });
          if (userId) feedCacheService.set(`news_${userId}`, updated);
          return updated;
        });
      }
    } catch (e) {
      setUser((prev: any) => prev ? { ...prev, total_xp: prev.total_xp - xpDelta, weekly_xp: (prev.weekly_xp || 0) - xpDelta } : prev);
      
      setCommunityPosts((prev: any[]) => {
        const updated = prev.map((p: any) => {
          if (p.id !== postId) return p;
          return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
        });
        if (userId) feedCacheService.set(`feed_${userId}`, updated);
        return updated;
      });
      setNewsPosts((prev: any[]) => {
        const updated = prev.map((p: any) => {
          if (p.id !== postId) return p;
          return { ...p, isLiked: !p.isLiked, likes_count: p.likes_count + (p.isLiked ? -1 : 1) };
        });
        if (userId) feedCacheService.set(`news_${userId}`, updated);
        return updated;
      });
      console.error(e);
    }
  };

  const handleDeleteSuggestion = (suggestionId: number) => {
    showConfirm(
      'حذف الاقتراح',
      'متأكد إنك عايز تمسح الاقتراح؟ مش هتقدر ترجّعه.',
      async () => {
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/suggestions/${suggestionId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'الاقتراح اتمسح.');
            fetchPublicSuggestions();
            fetchAdminSuggestions();
          } else {
            showToast(data.error || 'معرفناش نمسح الاقتراح.');
          }
        } catch (err) {
          showToast('مشكلة في الاتصال.');
        }
      },
      undefined, 'احذف', 'إلغاء', 'danger'
    );
  };

  const handleAdminDeleteUser = (userId: number, username: string) => {
    showConfirm(
      'حذف المستخدم نهائيًا',
      `⚠️ This will permanently delete user "${username}" and ALL their data (posts, messages, suggestions, XP, etc). This cannot be undone!`,
      async () => {
        if (!token) return;
        try {
          const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'المستخدم اتمسح.');
            fetchAdminUsers();
          } else {
            showToast(data.error || 'معرفناش نمسح المستخدم.');
          }
        } catch (err) {
          showToast('مشكلة في الاتصال.');
        }
      },
      undefined, 'حذف المستخدم', 'إلغاء', 'danger'
    );
  };

  const handleAdminDeleteCode = (codeId: number | string, codeName: string) => {
    showConfirm(
      'حذف كود XP',
      `Are you sure you want to delete the XP Code "${codeName}"? This action cannot be undone.`,
      async () => {
        if (!token) return;
        try {
          const res = await gameService.adminDeleteCode(codeId, token);
          const data = await res.json();
          if (res.ok) {
            showToast(data.message || 'الكود اتمسح.');
            setAdminCodes((prev: any[]) => prev.filter(c => String(c.id ?? c._id) !== String(codeId)));
          } else {
            showToast(data.error || 'معرفناش نمسح الكود.');
          }
        } catch (err) {
          showToast('مشكلة في الاتصال.');
        }
      },
      undefined,
      'احذف',
      'إلغاء',
      'danger'
    );
  };

  const handleOpenModerationModal = (username: string, userId: number) => {
    setModerationUser({ username, id: userId });
    setModerationAction('mute');
    setModerationDuration('1d');
  };

  const handleAdminModerateUser = async () => {
    if (!token || !moderationUser) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${moderationUser.id}/moderate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: moderationAction,
          duration: moderationDuration
        })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'اتنفّذ!');
        setModerationUser(null);
        fetchAdminUsers();
      } else {
        showToast(data.error || 'معرفناش ننفّذ.');
      }
    } catch (err) {
      showToast('الاتصال فشل.');
    }
  };

  const handleAdminCreateEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setAdminSubmitting(true);
    setAdminMessage('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/episodes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(adminEpisodeForm)
      });
      const data = await res.json();
      setAdminMessage(data.message || data.error);
      if (res.ok) {
        showToast('الحلقة اتضافت! 🎬');
        fetchEpisodes();
        setAdminEpisodeForm({
          episode_number: '',
          title_ar: '', title_en: '', description: '', thumbnail_url: '', youtube_url: '',
          quiz_question: '', quiz_options: ['', '', '', ''], quiz_correct: 0,
          code: '', code_max_uses: 200, code_expiry: ''
        });
      }
    } catch (err) {
      setAdminMessage('مش قادرين نوصل للسيرفر.');
    } finally {
      setAdminSubmitting(false);
    }
  };

  const handleShopPurchase = async (item: any): Promise<boolean> => {
    if (!token) {
      showToast('سجّل دخول عشان تشتري.');
      return false;
    }
    try {
      const res = await fetch(`${API_BASE}/api/rewards/buy-cosmetic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name: item.id, cost: item.cost, type: item.type })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'اتشترى! 🛍️');
        playChatSound('win');
        fetchUserProfile();
        return true;
      } else {
        showToast(data.error || 'معرفناش نكمّل الشراء.');
        playChatSound('error');
        return false;
      }
    } catch (err) {
      showToast('مشكلة في الاتصال.');
      return false;
    }
  };

  const handleClaimSurpriseBox = async (): Promise<{ xp_earned: number } | null> => {
    if (!token) return null;
    const todayStr = getLocalDateString();
    try {
      const res = await fetch(`${API_BASE}/api/rewards/surprise-box`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ clientDate: todayStr })
      });
      const data = await res.json();
      if (res.ok) {
        fetchUserProfile();
        return { xp_earned: data.xp_earned ?? 50 };
      } else {
        showToast(data.error || 'معرفناش نفتح الصندوق.');
        if (res.status === 400) fetchUserProfile();
        playChatSound('error');
        return null;
      }
    } catch (err) {
      showToast('مشكلة في الاتصال.');
      playChatSound('error');
      return null;
    }
  };

  const handleOpenReportModal = (type: 'post' | 'comment' | 'message', id: number, preview?: string, commentKind?: 'post_comment' | 'episode_comment') => {
    setReportTarget({ type, id, preview, commentKind });
    setReportReason('Spam');
  };

  const handleConfirmReport = async () => {
    if (!reportTarget) return;
    try {
      const { reportService } = await import('./services/reportService');
      const res = await reportService.submitReport(
        reportTarget.type,
        reportTarget.id,
        reportReason,
        reportTarget.preview,
        token,
        reportTarget.commentKind
      );
      if (res.ok) {
        showToast('البلاغ وصل، شكرًا ليك. ⚠️');
      } else {
        const data = await res.json();
        showToast(data.error || 'معرفناش نبعت البلاغ.');
      }
    } catch (err) {
      showToast('حصل خطأ في إرسال البلاغ.');
    } finally {
      setReportTarget(null);
      setReportReason('Spam');
    }
  };

  const renderReportModal = () => {
    if (!reportTarget) return null;
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[99999] animate-fade-in">
        <div className="glass-card w-full max-w-md p-6 relative flex flex-col gap-5 border border-white/10 shadow-xl">
          <div className="flex items-center gap-3 text-red-450">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h3 className="text-lg font-black tracking-tight">إبلاغ عن محتوى</h3>
          </div>
          
          <div className="flex flex-col gap-4 text-start">
            {reportTarget.preview && (
              <div className="p-3.5 rounded-xl bg-zinc-950/40 border border-white/5 max-h-24 overflow-y-auto">
                <p className="text-2xs text-zinc-500 font-bold uppercase tracking-wider">المحتوى</p>
                <p className="text-xs text-zinc-300 mt-1 leading-normal italic font-mono">"{reportTarget.preview}"</p>
              </div>
            )}

            <div>
              <label className="text-xs font-black text-zinc-400 uppercase tracking-wider">سبب الإبلاغ</label>
              <CustomSelect
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white font-bold mt-1.5 focus:border-red-500/50 outline-none cursor-pointer"
              >
                <option value="Spam">سبام / إزعاج</option>
                <option value="تنمّر أو إساءة">تنمّر أو إساءة</option>
                <option value="محتوى غير لائق">محتوى غير لائق</option>
                <option value="معلومات غلط">معلومات غلط</option>
                <option value="Other">سبب تاني</option>
              </CustomSelect>
            </div>
          </div>

          <div className="flex gap-3 mt-2">
            <button 
              onClick={handleConfirmReport}
              className="flex-1 bg-red-600 hover:bg-red-500 text-white font-black text-xs py-3 rounded-xl cursor-pointer transition-all active:scale-97"
            >
              ابعت البلاغ
            </button>
            <button 
              onClick={() => setReportTarget(null)}
              className="border border-zinc-800 hover:bg-zinc-900 text-zinc-400 font-bold text-xs py-3 px-5 rounded-xl cursor-pointer transition-all"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderModerationModal = () => {
    if (!moderationUser) return null;
    return (
      <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[99999] animate-fade-in">
        <div className="glass-card w-full max-w-md p-6 relative flex flex-col gap-5 border border-red-500/25 shadow-red-glow">
          <div className="flex items-center gap-3 text-red-500">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <h3 className="text-lg font-black tracking-tight">Action Against@{moderationUser.username}</h3>
          </div>
          
          <div className="flex flex-col gap-4 text-start">
            <div>
              <label className="text-xs font-black text-zinc-400 uppercase tracking-wider">الإجراء</label>
              <CustomSelect
                value={moderationAction}
                onChange={(e) => setModerationAction(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white font-bold mt-1.5 focus:border-red-500/50 outline-none"
              >
                <option value="mute">كتم</option>
                <option value="unmute">إلغاء الكتم</option>
                <option value="ban">حظر</option>
                <option value="unban">إلغاء الحظر</option>
              </CustomSelect>
            </div>

            {['mute', 'ban'].includes(moderationAction) && (
              <div>
                <label className="text-xs font-black text-zinc-400 uppercase tracking-wider">المدة</label>
                <CustomSelect
                  value={moderationDuration}
                  onChange={(e) => setModerationDuration(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white font-bold mt-1.5 focus:border-red-500/50 outline-none"
                >
                  <option value="1h">ساعة</option>
                  <option value="1d">يوم</option>
                  <option value="7d">7 أيام</option>
                  <option value="permanent">دائم</option>
                </CustomSelect>
              </div>
            )}
          </div>

          <div className="flex gap-3 mt-2">
            <button 
              onClick={handleAdminModerateUser}
              className="flex-1 bg-red-600 hover:bg-red-500 text-white font-black text-xs py-3 rounded-xl cursor-pointer transition-all active:scale-97"
            >
              تأكيد
            </button>
            <button 
              onClick={() => setModerationUser(null)}
              className="border border-zinc-800 hover:bg-zinc-900 text-zinc-400 font-bold text-xs py-3 px-5 rounded-xl cursor-pointer transition-all"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    );
  };

  const [lastSeenPostId, setLastSeenPostId] = useState<number | null>(() => {
    const raw = localStorage.getItem('lehphysio_last_seen_post_id');
    return raw ? Number(raw) : null;
  });
  const [lastSeenEpisodeId, setLastSeenEpisodeId] = useState<number | null>(() => {
    const raw = localStorage.getItem('lehphysio_last_seen_episode_id');
    return raw ? Number(raw) : null;
  });

  useEffect(() => {
    if (!communityPosts.length) return;
    const maxId = Math.max(...communityPosts.map((p: any) => Number(p.id || 0)));
    if (lastSeenPostId === null || currentPage === 'home') {
      if (maxId > (lastSeenPostId || 0)) {
        setLastSeenPostId(maxId);
        localStorage.setItem('lehphysio_last_seen_post_id', String(maxId));
      }
    }
  }, [communityPosts, currentPage, lastSeenPostId]);

  useEffect(() => {
    if (!episodes.length) return;
    const maxId = Math.max(...episodes.map((ep: any) => Number(ep.id || 0)));
    if (lastSeenEpisodeId === null || currentPage === 'episodes' || currentPage === 'episode-detail') {
      if (maxId > (lastSeenEpisodeId || 0)) {
        setLastSeenEpisodeId(maxId);
        localStorage.setItem('lehphysio_last_seen_episode_id', String(maxId));
      }
    }
  }, [episodes, currentPage, lastSeenEpisodeId]);

  const lastDateRef = useRef<string>(new Date().toDateString());
  useEffect(() => {
    if (!token) return undefined;
    const timer = setInterval(() => {
      const today = new Date().toDateString();
      if (today !== lastDateRef.current) {
        lastDateRef.current = today;
        gamesHook.fetchDailyPlays?.();
      }
    }, 60000);
    return () => clearInterval(timer);
  }, [token]);

  const unseenCount = currentPage === 'community' ? 0 : chatHook.chatMessages.filter((msg: any) => Number(msg.id || 0) > chatHook.lastSeenMessageId).length;
  const unseenPostsCount = currentPage === 'home' || lastSeenPostId === null
    ? 0
    : communityPosts.filter((p: any) => Number(p.id || 0) > lastSeenPostId).length;
  const unseenEpisodesCount = currentPage === 'episodes' || currentPage === 'episode-detail' || lastSeenEpisodeId === null
    ? 0
    : episodes.filter((ep: any) => Number(ep.id || 0) > lastSeenEpisodeId).length;
  const hasSpunToday = !!(user && user.last_spin_wheel_date === getLocalDateString());
  const availableGamesCount = user
    ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((id) => (gamesHook.dailyPlays?.[id] ?? 0) < 3).length +
      ((gamesHook.dailyPlays?.[12] ?? 0) < 5 ? 1 : 0) +
      (hasSpunToday ? 0 : 1) +
      3
    : 0;

  return (
      <MainLayout
        unseenCount={unseenCount}
        unseenPostsCount={unseenPostsCount}
        unseenEpisodesCount={unseenEpisodesCount}
        availableGamesCount={availableGamesCount}
        setCommunityTab={setCommunityTab}
      >
      <StableAppRouter
        loginReward={loginReward}
        dailyQuestion={dailyQuestion}
        handleAnswerQuestion={handleAnswerQuestion}
        newPostContent={newPostContent}
        setNewPostContent={setNewPostContent}
        handleCreatePost={handleCreatePost}
        handleEditPost={handleEditPost}
        communityPosts={communityPosts}
        handleLikePost={handleLikePost}
        handleDeletePost={handleDeletePost}
        handleCancelPostRevision={handleCancelPostRevision}
        selectedPostId={
          (deepLinkTarget && (deepLinkTarget.type === 'post' || deepLinkTarget.type === 'comment') && deepLinkTarget.postId)
            ? Number(deepLinkTarget.postId)
            : selectedPostId
        }
        onOpenComments={handleOpenCommentsPanel}
        onOpenEpisodeComments={handleOpenEpisodeComments}
        handleSharePost={handleSharePost}
        episodes={episodes}
        handleLikeEpisode={handleLikeEpisode}
        handleShareEpisode={handleShareEpisode}
        navigateToEpisode={navigateToEpisode}

        episodeDetailLoading={episodeDetailLoading}
        episodeDetail={episodeDetail}
        episodeInteracting={episodeInteracting}
        handleEpisodeInteract={handleEpisodeInteract}
        handleQuizSubmit={handleQuizSubmitRedirect}
        redeemError={redeemError}
        redeemSuccess={redeemSuccess}
        handleRedeem={handleRedeem}
        secretCode={secretCode}
        setSecretCode={setSecretCode}
        quizResult={quizResult}
        setQuizResult={setQuizResult}
        quizAnswer={quizAnswer}
        setQuizAnswer={setQuizAnswer}
        commentInput={commentInput}
        setCommentInput={setCommentInput}
        replyingToComment={replyingToComment}
        setReplyingToComment={setReplyingToComment}
        handleDeleteComment={handleDeleteComment}
        handleEditComment={handleEditComment}

        chatHook={chatHook}
        suggestions={suggestions}
        handleCreateSuggestion={handleCreateSuggestion}
        handleUpvoteSuggestion={handleUpvoteSuggestion}
        handleDeleteSuggestion={handleDeleteSuggestion}
        handleEditSuggestion={handleEditSuggestion}
        handleCancelSuggestionRevision={handleCancelSuggestionRevision}
        handleOpenModerationModal={handleOpenModerationModal}

        gamesHook={gamesHook}
        newsPosts={newsPosts}
        isLoadingOlderPosts={isLoadingOlderPosts}
        hasMorePosts={hasMorePosts}
        fetchCommunityPosts={fetchCommunityPosts}
        isRefreshingFeed={isRefreshingFeed}

        leaderboard={leaderboard}
        leaderboardTab={leaderboardTab}
        setLeaderboardTab={setLeaderboardTab}

        handleShopPurchase={handleShopPurchase}
        handleClaimSurpriseBox={handleClaimSurpriseBox}
        handleBuyFrame={async () => { fetchUserProfile(); return true; }}

        loginForm={loginForm}
        setLoginForm={setLoginForm}
        authError={authError}
        handleLogin={handleLogin}
        registerForm={registerForm}
        setRegisterForm={setRegisterForm}
        authSuccess={authSuccess}
        handleRegister={handleRegister}
        confirmCode={confirmCode}
        setConfirmCode={setConfirmCode}
        handleConfirm={handleConfirm}
        handleForgotPassword={handleForgotPassword}
        handleResetPassword={handleResetPassword}

        adminSection={adminSection}
        setAdminSection={setAdminSection}
        adminMessage={adminMessage}
        setAdminMessage={setAdminMessage}
        adminEpisodeForm={adminEpisodeForm}
        setAdminEpisodeForm={setAdminEpisodeForm}
        handleAdminCreateEpisode={handleAdminCreateEpisode}
        adminSubmitting={adminSubmitting}
        setAdminSubmitting={setAdminSubmitting}
        adminUsers={adminUsers}
        adminCodes={adminCodes}
        adminSuggestions={adminSuggestions}
        adminCodeForm={adminCodeForm}
        setAdminCodeForm={setAdminCodeForm}
        handleAdminCreateCode={handleAdminCreateCode}
        handleAdminUpdateCode={handleAdminUpdateCode}
        handleAdminUpdateUserRole={handleAdminUpdateUserRole}
        handleAdminUpdateSuggestionStatus={handleAdminUpdateSuggestionStatus}
        handleAdminDeleteCode={handleAdminDeleteCode}
        handleAdminDeleteUser={handleAdminDeleteUser}
        apiBase={API_BASE}
        handleOpenReportModal={handleOpenReportModal}
      />
      <CommentsSlideUpPanel
        isOpen={isCommentsPanelOpen}
        onClose={handleCloseCommentsPanel}
        postId={activeCommentsPost?.id || null}
        targetKind={activeCommentsPost?.kind || 'post'}
        headerSubtitle={
          activeCommentsPost?.kind === 'episode'
            ? (activeCommentsPost.subtitle || (episodeDetail?.episode?.id === activeCommentsPost.id && episodeDetail?.episode?.title_ar ? `الحلقة: ${episodeDetail.episode.title_ar}` : undefined))
            : undefined
        }
        deepLinkTarget={deepLinkTarget}
        setDeepLinkTarget={setDeepLinkTarget}
        handleOpenModerationModal={handleOpenModerationModal}
        onCommentsMutated={() => {
          fetchUserProfile();
          if (activeCommentsPost?.kind === 'episode' && activeCommentsPost.id === selectedEpisodeId) {
            fetchEpisodeDetail(activeCommentsPost.id);
          }
        }}
        postAuthorName={activeCommentsPost?.author}
        user={user}
        usernames={usernamesDirectory}
        triggerXpPopup={triggerXpPopup}
        showToast={showToast}
        handleOpenReportModal={handleOpenReportModal}
        onCommentCountChange={handleCommentCountChange}
      />
        {renderModerationModal()}
        {renderReportModal()}
        <LaunchNoticeModal />
        {user?.is_banned === 1 && (
          <BanScreen
            banExpiresAt={user.ban_expires_at}
            onExpired={fetchUserProfile}
            onLogout={() => {
              localStorage.removeItem('token');
              setToken(null);
              setUser(null);
              changePage('login');
            }}
          />
        )}
      </MainLayout>
  );
}

// Gives every handler App passes down a stable identity (see useStableProps).
function StableAppRouter(props: React.ComponentProps<typeof AppRouter>) {
  const stable = useStableProps(props);
  return <AppRouter {...stable} />;
}

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <PresenceProvider>
          <NotificationProvider>
            <InnerApp />
          </NotificationProvider>
        </PresenceProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
