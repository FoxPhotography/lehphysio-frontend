import { apiFetch, API_BASE } from './api';

export const authService = {
  async fetchUserProfile(token?: string) {
    const res = await apiFetch('/api/auth/me', {}, token);
    return res;
  },

  async fetchXpSettings() {
    const res = await apiFetch('/api/xp-settings');
    return res;
  },

  async fetchUsernamesDirectory(token?: string) {
    const res = await apiFetch('/api/users/usernames', {}, token);
    return res;
  },

  async updateProfile(body: any, token?: string) {
    const res = await apiFetch('/api/user/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }, token);
    return res;
  },

  async uploadImage(file: Blob, fileName: string, token?: string) {
    const formData = new FormData();
    formData.append('image', file, fileName);

    const res = await apiFetch('/api/upload/image', {
      method: 'POST',
      body: formData,
    }, token);
    return res;
  },

  async fetchFrames() {
    const res = await apiFetch('/api/frames');
    return res;
  },

  async restoreStreak(token?: string) {
    const res = await apiFetch('/api/rewards/restore-streak', {
      method: 'POST',
      body: JSON.stringify({}),
    }, token);
    return res;
  },

  async login(form: any) {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    return res;
  },

  async register(form: any) {
    const res = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    return res;
  },

  async confirmCode(email: string, code: string) {
    const res = await apiFetch('/api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    return res;
  },

  async forgotPassword(email: string) {
    const res = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res;
  },

  async resetPassword(email: string, code: string, newPassword: string) {
    const res = await apiFetch('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    });
    return res;
  },

  // Push Notifications API
  async unsubscribePush(endpoint: string) {
    const res = await apiFetch('/api/notifications/unsubscribe', {
      method: 'POST',
      timeoutMs: 10000,
      body: JSON.stringify({ endpoint }),
    });
    return res;
  },

  async getVapidKey() {
    const res = await apiFetch('/api/notifications/vapid-key', { timeoutMs: 10000 });
    return res;
  },

  async subscribePush(subscription: any, deviceType: string, token?: string) {
    const res = await apiFetch('/api/notifications/subscribe', {
      method: 'POST',
      timeoutMs: 12000,
      body: JSON.stringify({
        subscription,
        device_type: deviceType,
      }),
    }, token);
    return res;
  },

  // Admin User operations
  async fetchAdminUsers(token?: string) {
    const res = await apiFetch('/api/admin/users', {}, token);
    return res;
  },

  async toggleUserRole(userId: number, role: string, token?: string) {
    const res = await apiFetch(`/api/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }, token);
    return res;
  },

  // Google OAuth operations
  getGoogleAuthUrl(origin?: string) {
    const orig = origin || window.location.origin;
    return `${API_BASE}/api/auth/google?origin=${encodeURIComponent(orig)}`;
  },

  getGoogleLinkUrl(token: string, origin?: string) {
    const orig = origin || window.location.origin;
    return `${API_BASE}/api/auth/google?action=link&token=${encodeURIComponent(token)}&origin=${encodeURIComponent(orig)}`;
  },

  getGoogleVerifyUsernameUrl(token: string, origin?: string) {
    const orig = origin || window.location.origin;
    return `${API_BASE}/api/auth/google?action=verify-username&token=${encodeURIComponent(token)}&origin=${encodeURIComponent(orig)}`;
  },

  async requestUsername2FA(token: string) {
    return apiFetch('/api/users/username/request-2fa', {
      method: 'POST',
    }, token);
  },

  async changeUsername(
    data: { newUsername: string; method: 'password' | '2fa' | 'google'; password?: string; code?: string; reauthToken?: string },
    token: string
  ) {
    return apiFetch('/api/users/username/change', {
      method: 'POST',
      body: JSON.stringify(data),
    }, token);
  },

  async completeGoogleRegistration(data: { regToken: string; username: string; batch: string; password: string }) {
    const res = await apiFetch('/api/auth/google/complete-registration', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res;
  },

  async unlinkGoogle(token?: string) {
    const res = await apiFetch('/api/auth/google/unlink', {
      method: 'POST',
    }, token);
    return res;
  },
};
