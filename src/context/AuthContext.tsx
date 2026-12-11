import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { authService } from '../services/authService';
import { feedCacheService } from '../services/feedCacheService';
import { getOrCreateDeviceId } from '../utils/countdown';
import { playChatSound, setFramesCache } from '../utils/helpers';
import { playSound } from '../utils/soundEngine';
import type { StreakRestorePhase } from '../components/streak/StreakRestoreModal';
import { User, XpSettings } from '../types';

interface AuthContextType {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  token: string;
  setToken: React.Dispatch<React.SetStateAction<string>>;
  confirmEmail: string;
  setConfirmEmail: React.Dispatch<React.SetStateAction<string>>;
  forgotEmail: string;
  setForgotEmail: React.Dispatch<React.SetStateAction<string>>;
  currentPage: string;
  setCurrentPage: (page: string) => void;
  changePage: (page: string, params?: any) => void;
  /** Sets the page from the current URL without touching history (deep links, back/forward). */
  setPageFromUrl: (page: string) => void;
  
  // Custom dialogs
  customModal: any;
  setCustomModal: React.Dispatch<React.SetStateAction<any>>;
  showAlert: (title: string, message: string, type?: 'success' | 'error' | 'info') => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void,
    confirmText?: string,
    cancelText?: string,
    type?: 'danger' | 'info' | 'success' | 'warning'
  ) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;

  // XP Popups
  xpPopups: any[];
  triggerXpPopup: (amount: number, fromSocket?: boolean) => void;
  xpSettings: XpSettings;
  setXpSettings: React.Dispatch<React.SetStateAction<XpSettings>>;

  // User directory / profiles
  usernamesDirectory: any[];
  fetchUserProfile: () => Promise<void>;
  fetchUsernamesDirectory: () => Promise<void>;
  handleUpdateProfile: (batch?: string, avatarUrl?: string, equippedFrameVal?: string, equippedTitleVal?: string) => Promise<void>;
  handleUploadImage: (file: File) => Promise<string | null>;

  // Cosmetics
  equippedFrame: string;
  setEquippedFrame: React.Dispatch<React.SetStateAction<string>>;
  equippedTitle: string;
  setEquippedTitle: React.Dispatch<React.SetStateAction<string>>;
  unlockedCosmetics: string[];
  setUnlockedCosmetics: React.Dispatch<React.SetStateAction<string[]>>;

  // PWA & notifications
  deferredPrompt: any;
  showInstallBanner: boolean;
  setShowInstallBanner: React.Dispatch<React.SetStateAction<boolean>>;
  showPushPrompt: boolean;
  setShowPushPrompt: React.Dispatch<React.SetStateAction<boolean>>;
  enablePushNotifications: () => Promise<boolean>;
  dismissPushPrompt: () => void;
  isSubscribed: boolean;
  pushLoading: boolean;
  isStandalone: boolean;
  showIOSInstall: boolean;
  setShowIOSInstall: React.Dispatch<React.SetStateAction<boolean>>;
  handleInstallPWA: () => Promise<void>;
  dismissInstallBanner: () => void;
  handleTogglePushNotifications: () => Promise<void>;
  dismissIOSInstall: () => void;

  // Streak
  streakOverlay: {
    show: boolean;
    days: number;
    xpEarned: number;
    hasStreakBonus: boolean;
  };
  setStreakOverlay: React.Dispatch<React.SetStateAction<{
    show: boolean;
    days: number;
    xpEarned: number;
    hasStreakBonus: boolean;
  }>>;
  streakRestoreOverlay: {
    show: boolean;
    phase: StreakRestorePhase;
    days: number;
    mode: 'gifted' | 'restored';
    remaining?: number;
    limit?: number;
  };
  closeStreakRestoreOverlay: () => void;
  restoreBrokenStreak: () => Promise<void>;
  getFlameTier: (days: number) => any;
  getAvatarFrameClass: () => string;

  // Auth Handlers
  handleLogout: () => void;
  isOffline: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const pageFromPath = (path: string): string => {
  if (path === '/chat') return 'community';
  if (path === '/episodes') return 'episodes';
  if (/^\/episodes\/\d+/.test(path)) return 'episode-detail';
  if (/^\/posts?\/\d+/.test(path)) return 'post-detail';
  if (/^\/u\/[^/]+/.test(path)) return 'public-profile';
  if (path === '/moderation') return 'moderator-dashboard';
  if (path === '/auth/social-register' || path === '/social-register') return 'social-register';
  const simple = ['games', 'leaderboard', 'rewards', 'profile', 'login', 'register', 'social-register', 'confirm', 'forgot-password', 'reset-password', 'admin', 'news'];
  const seg = path.replace(/^\//, '');
  return simple.includes(seg) ? seg : 'home';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Start on the page the URL points to, so deep links don't flash the home page first.
  const [currentPage, _setCurrentPage] = useState(() => pageFromPath(window.location.pathname));
  const [user, setUser] = useState<User | null>(() => {
    if (window.location.pathname.startsWith('/auth/callback')) {
      const userParam = new URLSearchParams(window.location.search).get('user');
      if (userParam) {
        try {
          return JSON.parse(userParam);
        } catch {
          try {
            return JSON.parse(decodeURIComponent(userParam));
          } catch {}
        }
      }
    }
    return null;
  });
  const [token, setToken] = useState(() => {
    if (window.location.pathname.startsWith('/auth/callback')) {
      const fromCallback = new URLSearchParams(window.location.search).get('token');
      if (fromCallback) {
        localStorage.setItem('token', fromCallback);
        return fromCallback;
      }
    }
    return localStorage.getItem('token') || '';
  });
  const [confirmEmail, setConfirmEmail] = useState(() => {
    // One-tap link from the verification email: /confirm?email=...&code=...
    if (window.location.pathname === '/confirm') {
      const fromLink = new URLSearchParams(window.location.search).get('email');
      if (fromLink) {
        localStorage.setItem('confirmEmail', fromLink);
        return fromLink;
      }
    }
    return localStorage.getItem('confirmEmail') || '';
  });
  const [forgotEmail, setForgotEmail] = useState('');

  // Cosmetics
  const [equippedFrame, setEquippedFrame] = useState(localStorage.getItem('eq_frame') || 'none');
  const [equippedTitle, setEquippedTitle] = useState(localStorage.getItem('eq_title') || 'none');
  const [unlockedCosmetics, setUnlockedCosmetics] = useState<string[]>(
    JSON.parse(localStorage.getItem('cosmetics') || '[]')
  );

  // Global Dialogs / Popups
  const [customModal, setCustomModal] = useState<any>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [xpPopups, setXpPopups] = useState<any[]>([]);
  const [usernamesDirectory, setUsernamesDirectory] = useState<any[]>([]);

  const [xpSettings, setXpSettings] = useState<XpSettings>({
    like: 5,
    comment: 15,
    share: 25,
    comment_like: 2,
    daily_login: 10,
    streak_bonus: 70,
    game_play: 50,
    referral: 25,
    surprise_box: 50,
    poll_vote: 30,
    quiz_solve: 150,
    suggestion_create: 50
  });

  const profileFetchInProgress = useRef(false);

  // PWA & Push
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIOSInstall, setShowIOSInstall] = useState(false);

  const [streakOverlay, setStreakOverlay] = useState<{
    show: boolean;
    days: number;
    xpEarned: number;
    hasStreakBonus: boolean;
  }>({ show: false, days: 0, xpEarned: 0, hasStreakBonus: false });

  const [streakRestoreOverlay, setStreakRestoreOverlay] = useState<{
    show: boolean;
    phase: StreakRestorePhase;
    days: number;
    mode: 'gifted' | 'restored';
    remaining?: number;
    limit?: number;
  }>({ show: false, phase: 'charging', days: 0, mode: 'restored' });

  const restoreTimersRef = useRef<number[]>([]);
  const restoreInProgressRef = useRef(false);

  const clearRestoreTimers = () => {
    restoreTimersRef.current.forEach((id) => window.clearTimeout(id));
    restoreTimersRef.current = [];
  };

  useEffect(() => () => clearRestoreTimers(), []);

  const closeStreakRestoreOverlay = () => {
    clearRestoreTimers();
    setStreakRestoreOverlay((prev) => ({ ...prev, show: false }));
  };

  const playRestoreCelebrationSequence = (
    days: number,
    mode: 'gifted' | 'restored',
    remaining?: number,
    limit?: number
  ) => {
    clearRestoreTimers();
    setStreakRestoreOverlay({
      show: true,
      phase: 'charging',
      days,
      mode,
      remaining,
      limit,
    });
    playSound('round_start');

    const t1 = window.setTimeout(() => {
      setStreakRestoreOverlay((prev) => ({ ...prev, phase: 'burst' }));
      playSound(days >= 15 ? 'jackpot' : 'reward');
      const t2 = window.setTimeout(() => {
        setStreakRestoreOverlay((prev) => ({ ...prev, phase: 'revealed' }));
      }, 380);
      restoreTimersRef.current.push(t2);
    }, 1080);
    restoreTimersRef.current.push(t1);
  };

  const restoreBrokenStreak = async () => {
    if (!token || restoreInProgressRef.current) return;
    restoreInProgressRef.current = true;
    clearRestoreTimers();

    const previewDays = user?.streak_restore?.restorable_days || user?.streak_count || 2;
    setStreakRestoreOverlay({
      show: true,
      phase: 'charging',
      days: previewDays,
      mode: 'restored',
    });
    playSound('round_start');

    try {
      const [res] = await Promise.all([
        authService.restoreStreak(token),
        new Promise((r) => setTimeout(r, 1080)),
      ]);
      const data = await res.json();

      if (!res.ok) {
        setStreakRestoreOverlay((prev) => ({ ...prev, show: false }));
        showToast(data.error || 'معرفناش نسترجع الستريك.');
        playSound('wrong');
        if (res.status === 400 || res.status === 409) {
          fetchUserProfile();
        }
        return;
      }

      const restoredDays = Number(data.streak_count) || previewDays;
      setUser((prev: any) => {
        if (!prev) return prev;
        const nextUser = {
          ...prev,
          streak_count: restoredDays,
          last_login_date: data.last_login_date || prev.last_login_date,
          streak_restore: data.streak_restore || prev.streak_restore,
        };
        const uid = prev.id || (prev as any)._id;
        if (uid) {
          feedCacheService.set(`user_profile_${uid}`, nextUser);
        }
        return nextUser;
      });

      setStreakRestoreOverlay({
        show: true,
        phase: 'burst',
        days: restoredDays,
        mode: 'restored',
        remaining: data.streak_restore?.remaining,
        limit: data.streak_restore?.limit,
      });
      playSound(restoredDays >= 15 ? 'jackpot' : 'reward');

      const tReveal = window.setTimeout(() => {
        setStreakRestoreOverlay((prev) => ({ ...prev, phase: 'revealed' }));
      }, 380);
      restoreTimersRef.current.push(tReveal);
    } catch {
      setStreakRestoreOverlay((prev) => ({ ...prev, show: false }));
      showToast('مشكلة في الاتصال.');
      playSound('wrong');
    } finally {
      restoreInProgressRef.current = false;
    }
  };

  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      showToast('رجع النت! بنحدّث البيانات… 🟢');
      window.dispatchEvent(new Event('app_online'));
    };

    const handleOffline = () => {
      setIsOffline(true);
      showToast('أوفلاين: بنعرض آخر محتوى اتحمّل. 🔴');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    let timer: any;
    if (toastMessage) {
      timer = setTimeout(() => setToastMessage(null), 2500);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [toastMessage]);

  const recentPopupsRef = useRef<{ amount: number; timestamp: number; fromSocket: boolean }[]>([]);

  const triggerXpPopup = (amount: number, fromSocket = false) => {
    const now = Date.now();
    // Keep entries for 3.5 seconds
    recentPopupsRef.current = recentPopupsRef.current.filter(p => now - p.timestamp < 3500);
    
    // Check if we have a duplicate of the same amount from the OTHER source (socket vs API)
    const foundIdx = recentPopupsRef.current.findIndex(
      p => p.amount === amount && p.fromSocket !== fromSocket
    );
    
    if (foundIdx !== -1) {
      // Remove it from the cache to keep it clean and return without displaying the popup
      recentPopupsRef.current.splice(foundIdx, 1);
      return;
    }
    
    // Otherwise, this is the first of the two notifications. Cache it and display.
    recentPopupsRef.current.push({ amount, timestamp: now, fromSocket });

    const id = now + Math.random();
    setXpPopups(prev => [...prev, { id, amount }]);
    playChatSound(amount > 0 ? 'xp_gain' : 'xp_loss');
    setTimeout(() => {
      setXpPopups(prev => prev.filter(p => p.id !== id));
    }, 1500);
  };

  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setCustomModal({
      isOpen: true,
      title,
      message,
      confirmText: 'OK',
      onConfirm: () => setCustomModal(null),
      type
    });
  };

  const showConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void,
    confirmText: string = 'Confirm',
    cancelText: string = 'إلغاء',
    type: 'danger' | 'info' | 'success' | 'warning' = 'warning'
  ) => {
    setCustomModal({
      isOpen: true,
      title,
      message,
      confirmText,
      cancelText,
      onConfirm: () => {
        onConfirm();
        setCustomModal(null);
      },
      onCancel: () => {
        if (onCancel) onCancel();
        setCustomModal(null);
      },
      type
    });
  };

  // Sync token and load Profile
  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);

      if (token.includes('.')) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const userId = payload?.id;
          if (userId) {
            feedCacheService.get(`user_profile_${userId}`).then(cache => {
              if (cache && cache.data) {
                setUser(cache.data);
              }
            });
          }
        } catch (e) {
          console.error('Error decoding token for user cache:', e);
        }
      }

      fetchUserProfile();
      fetchUsernamesDirectory();
    } else {
      localStorage.removeItem('token');
      setUser(null);
      setUsernamesDirectory([]);
    }
  }, [token]);

  // Sync user profile (e.g. spin wheel / surprise box played on another device) when tab/PWA regains focus
  useEffect(() => {
    if (!token) return undefined;
    let lastSyncAt = Date.now();
    const syncOnReturn = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncAt < 10000) return;
      lastSyncAt = now;
      fetchUserProfile();
    };
    window.addEventListener('focus', syncOnReturn);
    document.addEventListener('visibilitychange', syncOnReturn);
    return () => {
      window.removeEventListener('focus', syncOnReturn);
      document.removeEventListener('visibilitychange', syncOnReturn);
    };
  }, [token]);

  const fetchUserProfile = async () => {
    if (!token) return;
    if (profileFetchInProgress.current) return;
    profileFetchInProgress.current = true;
    try {
      const res = await authService.fetchUserProfile(token);
      const data = await res.json();
      if (res.status === 403 && data?.is_banned) {
        setUser((prev: any) => ({
          ...(prev || {}),
          is_banned: 1,
          ban_expires_at: data.ban_expires_at || null,
        }));
        return;
      }
      if (res.ok) {
        const userId = data.user.id || data.user._id;
        setUser(prev => {
          if (JSON.stringify(prev) !== JSON.stringify(data.user)) {
            if (userId) {
              feedCacheService.set(`user_profile_${userId}`, data.user);
            }
            return data.user;
          }
          return prev;
        });
        if (data.user.equipped_frame) {
          setEquippedFrame(data.user.equipped_frame);
          localStorage.setItem('eq_frame', data.user.equipped_frame);
        }
        if (data.user.equipped_title) {
          setEquippedTitle(data.user.equipped_title);
          localStorage.setItem('eq_title', data.user.equipped_title);
        }
        if (data.user.unlocked_cosmetics) {
          setUnlockedCosmetics(data.user.unlocked_cosmetics);
          localStorage.setItem('cosmetics', JSON.stringify(data.user.unlocked_cosmetics));
        }
        if (data.rewards) {
          if (data.rewards.streak_restored && data.rewards.streak_restored.days > 0) {
            playRestoreCelebrationSequence(data.rewards.streak_restored.days, 'gifted');
          } else {
            const totalXpEarned = (data.rewards.daily_login ? (xpSettings.daily_login || 10) : 0) + 
                                 (data.rewards.streak_bonus ? (xpSettings.streak_bonus || 70) : 0);
            
            if (data.rewards.daily_login || data.rewards.streak_bonus) {
              setStreakOverlay({
                show: true,
                days: data.user.streak_count || 1,
                xpEarned: totalXpEarned,
                hasStreakBonus: !!data.rewards.streak_bonus
              });
              playChatSound('win');
            }
          }
        }
      } else {
        setToken('');
      }
    } catch (err) {
      console.error(err);
    } finally {
      profileFetchInProgress.current = false;
    }
  };

  const fetchXpSettings = async () => {
    try {
      const res = await authService.fetchXpSettings();
      const data = await res.json();
      if (res.ok) {
        setXpSettings(data);
      }
    } catch (err) {
      console.error('Failed to fetch XP settings:', err);
    }
  };

  const fetchUsernamesDirectory = async () => {
    if (!token) return;
    try {
      const res = await authService.fetchUsernamesDirectory(token);
      const data = await res.json();
      if (res.ok) {
        setUsernamesDirectory(data);
      }
    } catch (e) {
      console.error('Error fetching usernames directory:', e);
    }
  };

  const handleUpdateProfile = async (batch?: string, avatarUrl?: string, equippedFrameVal?: string, equippedTitleVal?: string) => {
    if (!token) return;
    try {
      const body: any = {};
      if (batch) body.batch = batch;
      if (avatarUrl !== undefined) body.avatar_url = avatarUrl;
      if (equippedFrameVal !== undefined) body.equipped_frame = equippedFrameVal;
      if (equippedTitleVal !== undefined) body.equipped_title = equippedTitleVal;
      const res = await authService.updateProfile(body, token);
      const data = await res.json();
      if (res.ok) {
        fetchUserProfile();
        fetchUsernamesDirectory();
        showToast(data.message || 'البروفايل اتحدّث!');
      } else {
        showToast(data.error || 'معرفناش نحدّث البروفايل.');
      }
    } catch (e) {
      console.error(e);
      showToast('حصل خطأ في تحديث البروفايل.');
    }
  };

  const resizeImage = (file: File, maxWidth: number, maxHeight: number): Promise<Blob> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          0.85
        );
      };
      img.onerror = () => {
        resolve(file);
      };
    });
  };

  const handleUploadImage = async (file: File): Promise<string | null> => {
    if (!token) return null;
    try {
      showToast('بنصغّر الصورة… ⚙️');
      const compressedBlob = await resizeImage(file, 1200, 1200);
      const res = await authService.uploadImage(compressedBlob, file.name.replace(/\.[^/.]+$/, "") + ".jpg", token);
      
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        console.error('Server returned non-JSON response:', res.status);
        showToast('الرفع فشل: الصورة كبيرة أو في مشكلة في السيرفر.');
        return null;
      }

      const data = await res.json();
      if (res.ok) {
        return data.url;
      } else {
        showToast(data.error || 'الرفع فشل.');
        return null;
      }
    } catch (e) {
      console.error('Error uploading image:', e);
      showToast('حصل خطأ في الرفع.');
      return null;
    }
  };

  // PWA detect standalone
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true;
    setIsStandalone(standalone);
  }, []);

  // Catch PWA install prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);

      const dismissedAt = localStorage.getItem('pwa_install_dismissed');
      if (dismissedAt) {
        const daysSince = (Date.now() - Number(dismissedAt)) / (1000 * 60 * 60 * 24);
        if (daysSince < 7) return;
      }

      const standalone = window.matchMedia('(display-mode: standalone)').matches
        || (window.navigator as any).standalone === true;
      if (standalone) return;

      setTimeout(() => setShowInstallBanner(true), 3000);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // iOS PWA detect
  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as any).standalone === true;

    if (isIOS && !standalone) {
      const dismissedAt = localStorage.getItem('ios_pwa_install_dismissed');
      if (dismissedAt) {
        const daysSince = (Date.now() - Number(dismissedAt)) / (1000 * 60 * 60 * 24);
        if (daysSince < 7) return;
      }
      setTimeout(() => setShowIOSInstall(true), 3000);
    }
  }, []);

  const withTimeout = <T,>(promise: Promise<T>, ms: number, code: string): Promise<T> =>
    new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error(code)), ms);
      promise.then(
        (val) => {
          window.clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        }
      );
    });

  const getActiveSwRegistration = async (): Promise<ServiceWorkerRegistration> => {
    let reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    if (!reg) {
      reg = await withTimeout(
        navigator.serviceWorker.register('/sw.js', { scope: '/' }),
        8000,
        'SW_REGISTER_TIMEOUT'
      );
    }
    if (reg?.active) return reg;
    const readyReg = await withTimeout(navigator.serviceWorker.ready, 8000, 'SW_READY_TIMEOUT');
    if (!readyReg?.pushManager) {
      throw new Error('SW_NO_PUSH');
    }
    return readyReg;
  };

  // Service Worker and Push Activation
  useEffect(() => {
    // The service worker itself is registered once in main.tsx.
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg || navigator.serviceWorker.ready)
      .then((reg) => reg?.pushManager?.getSubscription())
      .then((sub) => {
        setIsSubscribed(!!sub);
      })
      .catch(() => {});
  }, [token]);

  // Auto-prompt to enable notifications when app is installed or opened
  useEffect(() => {
    let isMounted = true;
    let timerId: any = null;

    if (!token || !user) return () => {};
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return () => {};
    if (Notification.permission === 'denied') return () => {};

    // Check if dismissed recently (cooldown: 4 days)
    const dismissedAt = localStorage.getItem('push_prompt_dismissed');
    if (dismissedAt) {
      const daysSince = (Date.now() - Number(dismissedAt)) / (1000 * 60 * 60 * 24);
      if (daysSince < 4) return () => {};
    }

    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg || navigator.serviceWorker.ready)
      .then(async (reg) => {
        try {
          const sub = await reg?.pushManager?.getSubscription();
          if (!isMounted) return;
          if (sub) {
            setIsSubscribed(true);
            return;
          }
          setIsSubscribed(false);

          // If running as an installed PWA (standalone), prompt quickly after 2.5s
          // If in regular browser, wait 4.5s so it doesn't collide with install prompt
          const delay = isStandalone ? 2500 : 4500;
          timerId = setTimeout(() => {
            if (isMounted) setShowPushPrompt(true);
          }, delay);
        } catch {
          // Ignore service worker query errors
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [token, user, isStandalone]);

  // Listen to PWA installation completion
  useEffect(() => {
    const onAppInstalled = () => {
      setShowInstallBanner(false);
      setDeferredPrompt(null);
      setIsStandalone(true);
      localStorage.removeItem('pwa_install_dismissed');
      // Prompt for notifications right after installation!
      setTimeout(() => {
        if (!isSubscribed && Notification.permission !== 'denied') {
          setShowPushPrompt(true);
        }
      }, 1000);
    };

    window.addEventListener('appinstalled', onAppInstalled);
    return () => window.removeEventListener('appinstalled', onAppInstalled);
  }, [isSubscribed]);

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowInstallBanner(false);
      setDeferredPrompt(null);
      localStorage.removeItem('pwa_install_dismissed');
      setTimeout(() => {
        if (!isSubscribed && Notification.permission !== 'denied') {
          setShowPushPrompt(true);
        }
      }, 1200);
    }
  };

  const dismissInstallBanner = () => {
    setShowInstallBanner(false);
    localStorage.setItem('pwa_install_dismissed', Date.now().toString());
  };

  const dismissIOSInstall = () => {
    setShowIOSInstall(false);
    localStorage.setItem('ios_pwa_install_dismissed', Date.now().toString());
  };

  const dismissPushPrompt = () => {
    setShowPushPrompt(false);
    localStorage.setItem('push_prompt_dismissed', Date.now().toString());
  };

  const enablePushNotifications = async (): Promise<boolean> => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

    if (isIOS && !standalone) {
      setShowIOSInstall(true);
      showToast('على الآيفون لازم تضيف التطبيق للشاشة الرئيسية الأول (Add to Home Screen) عشان الإشعارات تشتغل 📲');
      return false;
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      showToast('الإشعارات غير مدعومة على هذا الجهاز أو المتصفح.');
      return false;
    }

    if (Notification.permission === 'denied') {
      showToast('صلاحية الإشعارات مقفولة للموقع. فعّلها من أيقونة القفل جنب الرابط فوق أو إعدادات المتصفح.');
      return false;
    }

    // Request permission SYNCHRONOUSLY while inside the user's tap gesture (required for iOS/Safari & strict mobile browsers)
    const permissionPromise =
      Notification.permission === 'granted'
        ? Promise.resolve<NotificationPermission>('granted')
        : Notification.requestPermission();

    setPushLoading(true);
    try {
      const permission = await withTimeout(permissionPromise, 30000, 'PERMISSION_TIMEOUT');
      if (permission !== 'granted') {
        showToast('يرجى السماح بصلاحية الإشعارات من المتصفح عشان نقدر نفعلها.');
        return false;
      }

      const reg = await getActiveSwRegistration();
      const devType = isIOS ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'desktop';

      const existingSub = await withTimeout(reg.pushManager.getSubscription(), 5000, 'SUB_CHECK_TIMEOUT').catch(() => null);
      if (existingSub) {
        await authService.subscribePush(existingSub, devType, token).catch(() => {});
        setIsSubscribed(true);
        setShowPushPrompt(false);
        localStorage.removeItem('push_prompt_dismissed');
        showToast('تم تفعيل الإشعارات على هذا الجهاز! 🔔');
        return true;
      }

      const keyRes = await authService.getVapidKey();
      if (!keyRes.ok) {
        const errData = await keyRes.json().catch(() => ({}));
        showToast(errData.error || 'فشل تشغيل الإشعارات: يرجى التحقق من اتصال السيرفر.');
        return false;
      }
      const keyData = await keyRes.json();

      const urlBase64ToUint8Array = (base64String: string) => {
        const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
          outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
      };

      const convertedKey = urlBase64ToUint8Array(keyData.publicKey);
      let newSub: PushSubscription;

      try {
        newSub = await withTimeout(
          reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: convertedKey,
          }),
          15000,
          'PUSH_SUBSCRIBE_TIMEOUT'
        );
      } catch (subErr: any) {
        // Recover from stale VAPID subscription automatically on InvalidStateError
        if (subErr?.name === 'InvalidStateError') {
          const oldSub = await reg.pushManager.getSubscription().catch(() => null);
          if (oldSub) await oldSub.unsubscribe().catch(() => {});
          newSub = await withTimeout(
            reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: convertedKey,
            }),
            15000,
            'PUSH_SUBSCRIBE_TIMEOUT'
          );
        } else {
          throw subErr;
        }
      }

      const saveRes = await authService.subscribePush(newSub, devType, token);
      if (!saveRes.ok) {
        const saveErr = await saveRes.json().catch(() => ({}));
        showToast(saveErr.error || 'حصلت مشكلة في حفظ اشتراك الإشعارات على السيرفر.');
        return false;
      }

      setIsSubscribed(true);
      setShowPushPrompt(false);
      localStorage.removeItem('push_prompt_dismissed');
      showToast('تم تفعيل الإشعارات بنجاح! 🔔');
      return true;
    } catch (err) {
      console.error('Error enabling push notifications:', err);
      const e = err as { name?: string; message?: string };
      const msg = (e?.message || '').toLowerCase();
      if (msg === 'sw_register_timeout' || msg === 'sw_ready_timeout' || msg === 'sw_no_push') {
        showToast('الخدمة الخلفية للتطبيق لسه بتحمّل — اعمل Reload للصفحة وجرب تفعل الإشعارات تاني.');
      } else if (msg === 'push_subscribe_timeout') {
        showToast('خدمة إشعارات المتصفح ما ردتش في الوقت المحدد (تأكد من النت أو اقفل أي VPN / موفر بطارية وجرب تاني).');
      } else if (msg === 'permission_timeout') {
        showToast('طلب صلاحية الإشعارات اتقفل قبل ما يترد عليه — جرب تدوس تفعيل تاني.');
      } else if (e?.name === 'AbortError' && !msg.includes('aborted')) {
        showToast('خدمة الإشعارات مقفولة في المتصفح ده. لو بتستخدم Brave فعّل Google Push أو جرب Chrome/Safari.');
      } else if (e?.name === 'AbortError' || msg.includes('push service')) {
        showToast('تعذر الاتصال بخدمة إشعارات الجهاز (FCM/APNs). تأكد من الإنترنت أو فعّل Google Services في المتصفح.');
      } else if (e?.name === 'NotAllowedError') {
        showToast('الإشعارات مقفولة للموقع أو للجهاز. فعّلها من إعدادات المتصفح ومن إعدادات الجهاز.');
      } else if (e?.name === 'InvalidStateError') {
        showToast('في اشتراك قديم متعارض — امسح كاش الموقع وجرب تاني.');
      } else {
        showToast(`تعذر تفعيل الإشعارات (${e?.name || 'Error'}). جرب تاني أو حدّث التطبيق.`);
      }
      return false;
    } finally {
      setPushLoading(false);
    }
  };

  const handleTogglePushNotifications = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      showToast('الإشعارات غير مدعومة على هذا الجهاز أو المتصفح.');
      return;
    }

    if (!isSubscribed) {
      await enablePushNotifications();
      return;
    }

    setPushLoading(true);
    try {
      const reg = await getActiveSwRegistration();
      const existingSub = await withTimeout(reg.pushManager.getSubscription(), 5000, 'SUB_CHECK_TIMEOUT').catch(() => null);

      if (existingSub) {
        await existingSub.unsubscribe().catch(() => {});
        await authService.unsubscribePush(existingSub.endpoint).catch(() => {});
      }
      setIsSubscribed(false);
      showToast('تم إلغاء تفعيل الإشعارات.');
    } catch (err) {
      console.error('Error toggling push notifications:', err);
      showToast('معرفناش نغيّر حالة الإشعارات، جرب تاني.');
    } finally {
      setPushLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    setEquippedFrame('none');
    setEquippedTitle('none');
    setUnlockedCosmetics([]);
    localStorage.removeItem('token');
    localStorage.removeItem('eq_frame');
    localStorage.removeItem('eq_title');
    localStorage.removeItem('cosmetics');
    changePage('home');
  };

  const getAvatarFrameClass = () => {
    return '';
  };

  const getFlameTier = (days: number) => {
    if (days >= 30) {
      return {
        name: "إنفيرنو",
        badge: "مفيش بعدك 👑",
        outer: ["#6b0014", "#ff1744", "#ffd6de"],
        mid: ["#be123c", "#ff4d6d", "#ffffff"],
        inner: ["#fda4af", "#ffffff", "#ffffff"],
        shadow: "drop-shadow-[0_0_75px_rgba(255,23,68,0.95)]",
        textClass: "text-rose-300 drop-shadow-[0_0_18px_rgba(255,23,68,0.75)] font-black",
        particleColor: "from-rose-600 to-rose-300",
        ambientGlow: "bg-rose-600/25"
      };
    }
    if (days >= 15) {
      return {
        name: "سوبرنوفا",
        badge: "فحل",
        outer: ["#002080", "#00bfff", "#e0ffff"],
        mid: ["#0055ff", "#00ffff", "#ffffff"],
        inner: ["#00ffff", "#ffffff", "#ffffff"],
        shadow: "drop-shadow-[0_0_65px_rgba(0,191,255,0.9)]",
        textClass: "text-cyan-400 drop-shadow-[0_0_15px_rgba(6,182,212,0.6)] font-black",
        particleColor: "from-cyan-500 to-blue-300",
        ambientGlow: "bg-cyan-500/20"
      };
    }
    if (days >= 7) {
      return {
        name: "بلازما",
        badge: "ولعة ومحدش قدك",
        outer: ["#310062", "#8a2be2", "#ff007f"],
        mid: ["#4b0082", "#ff00ff", "#ffffff"],
        inner: ["#ff00ff", "#ffffff", "#ffffff"],
        shadow: "drop-shadow-[0_0_65px_rgba(255,0,255,0.9)]",
        textClass: "text-pink-400 drop-shadow-[0_0_15px_rgba(236,72,153,0.6)] font-black",
        particleColor: "from-purple-600 to-pink-400",
        ambientGlow: "bg-purple-500/20"
      };
    }
    if (days >= 3) {
      return {
        name: "اون فاير",
        badge: "انت اون فاير",
        outer: ["#b8860b", "#ffaa00", "#ffea80"],
        mid: ["#d4af37", "#ffdf00", "#ffffff"],
        inner: ["#ffdf00", "#ffffff", "#ffffff"],
        shadow: "drop-shadow-[0_0_65px_rgba(255,215,0,0.9)]",
        textClass: "text-yellow-400 drop-shadow-[0_0_15px_rgba(234,179,8,0.6)] font-black",
        particleColor: "from-yellow-500 to-amber-300",
        ambientGlow: "bg-yellow-500/20"
      };
    }
    return {
      name: "شرارة",
      badge: "لسه بتسخّن 🔥",
      outer: ["#d90429", "#f77f00", "#fcbf49"],
      mid: ["#f77f00", "#fcbf49", "#eae2b7"],
      inner: ["#fcbf49", "#ffffff", "#ffffff"],
      shadow: "drop-shadow-[0_0_60px_rgba(255,106,0,0.85)]",
      textClass: "text-brand-orange drop-shadow-[0_0_15px_rgba(242,101,34,0.6)] font-black",
      particleColor: "from-brand-orange to-yellow-400",
      ambientGlow: "bg-brand-orange/20"
    };
  };

  // Fetch initial configs on mount
  useEffect(() => {
    fetchXpSettings();
    const fetchFramesCache = async () => {
      try {
        const res = await authService.fetchFrames();
        const data = await res.json();
        if (res.ok) setFramesCache(data);
      } catch (e) {
        console.error(e);
      }
    };
    // Capture ?ref=inviter for App Invite (+1000 XP) & ensure device fingerprint ID
    getOrCreateDeviceId();
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam && refParam.trim()) {
        localStorage.setItem('lehphysio_invited_by', refParam.trim());
      }
    } catch {
      // ignore URL parse error
    }
    fetchFramesCache();
  }, []);

  const changePage = (page: string, params?: any) => {
    let path = '/';
    if (page === 'home') path = '/';
    else if (page === 'episodes') path = '/episodes';
    else if (page === 'episode-detail') {
      const epId = params?.id || '';
      path = `/episodes/${epId}`;
    }
    else if (page === 'post-detail') {
      const postId = params?.id || '';
      path = `/post/${postId}`;
    }
    else if (page === 'community') path = '/chat';
    else if (page === 'games') {
      path = params?.game ? `/games?play=${encodeURIComponent(params.game)}` : '/games';
    }
    else if (page === 'play-game') {
      const code = params?.roomCode || '';
      path = `/game/${code}`;
    }
    else if (page === 'leaderboard') path = '/leaderboard';
    else if (page === 'rewards') path = '/rewards';
    else if (page === 'profile') path = '/profile';
    else if (page === 'login') path = '/login';
    else if (page === 'register') path = '/register';
    else if (page === 'confirm') path = '/confirm';
    else if (page === 'forgot-password') path = '/forgot-password';
    else if (page === 'reset-password') path = '/reset-password';
    else if (page === 'admin') path = '/admin';
    else if (page === 'moderator-dashboard') path = '/moderation';
    else if (page === 'news') path = '/news';
    else if (page === 'public-profile') path = `/u/${encodeURIComponent(params?.username || '')}`;
    
    // Detail pages without an id keep the URL they already have instead of
    // degrading to "/episodes/" or "/post/" (a broken, unshareable link).
    const isIdlessDetail = /\/(episodes|post|game|u)\/$/.test(path);
    if (!isIdlessDetail && window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
    if (page !== currentPage) window.scrollTo({ top: 0 });
    _setCurrentPage(page);
    if (page === 'games' && params?.game) {
      window.dispatchEvent(new CustomEvent('open_game', { detail: { game: params.game } }));
    }
  };

  const setCurrentPage = (page: string) => {
    changePage(page);
  };

  const setPageFromUrl = (page: string) => {
    _setCurrentPage(page);
  };

  return (
    <AuthContext.Provider value={{
      user, setUser, token, setToken, confirmEmail, setConfirmEmail, forgotEmail, setForgotEmail,
      currentPage, setCurrentPage, changePage, setPageFromUrl,
      customModal, setCustomModal, showAlert, showConfirm,
      toastMessage, showToast,
      xpPopups, triggerXpPopup, xpSettings, setXpSettings,
      usernamesDirectory, fetchUserProfile, fetchUsernamesDirectory, handleUpdateProfile, handleUploadImage,
      equippedFrame, setEquippedFrame, equippedTitle, setEquippedTitle, unlockedCosmetics, setUnlockedCosmetics,
      deferredPrompt, showInstallBanner, setShowInstallBanner,
      showPushPrompt, setShowPushPrompt, enablePushNotifications, dismissPushPrompt,
      isSubscribed, pushLoading, isStandalone,
      showIOSInstall, setShowIOSInstall, handleInstallPWA, dismissInstallBanner, handleTogglePushNotifications, dismissIOSInstall,
      streakOverlay, setStreakOverlay, streakRestoreOverlay, closeStreakRestoreOverlay, restoreBrokenStreak, getFlameTier, getAvatarFrameClass, handleLogout, isOffline
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
