// =============================================================================
// src/services/authService.js
// Admin Authentication Service for React Native (Web, Android, iOS, Windows, macOS)
// Manages admin credentials, bearer token sessions, and user state.
// =============================================================================

// const AUTH_TOKEN_KEY = '@hotel_portal_admin_token';
const AUTH_TOKEN_KEY = '@hotel_portal_admin_token';
const AUTH_USER_KEY = '@hotel_portal_admin_user';

const getHost = () => {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    return window.location.hostname;
  }
  return 'localhost';
};

const AUTH_API_URL = `http://${getHost()}:3000/api/hotel-admins`;

class AuthService {
  constructor() {
    this.currentUser = null;
    this.token = null;
    this.listeners = new Set();
    this.initFromStorage();
    this.registerApiUnauthorizedHook();
  }

  registerApiUnauthorizedHook() {
    try {
      import('./apiService.js')
        .then(({ apiService }) => {
          if (apiService && typeof apiService.setUnauthorizedHandler === 'function') {
            apiService.setUnauthorizedHandler(() => this.handleSessionExpired());
          }
          if (this.token && apiService && typeof apiService.setAuthToken === 'function') {
            apiService.setAuthToken(this.token);
          }
        })
        .catch(() => {});
    } catch (e) {}
  }

  isTokenStructurallyValid(token) {
    if (!token || typeof token !== 'string') return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const decoded =
        typeof atob === 'function'
          ? atob(padded)
          : Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(decoded);
      if (payload && typeof payload.exp === 'number') {
        // Treat as expired 5 seconds early to prevent edge-of-expiry 401s
        if (Date.now() >= payload.exp * 1000 - 5000) {
          return false;
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Hydrates token & user from persistent storage on app launch
   */
  initFromStorage() {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const storedToken = window.localStorage.getItem(AUTH_TOKEN_KEY);
        const storedUser = window.localStorage.getItem(AUTH_USER_KEY);
        if (storedToken && storedUser) {
          if (!this.isTokenStructurallyValid(storedToken)) {
            console.warn('[AuthService] Clearing expired or non-JWT stored session token.');
            window.localStorage.removeItem(AUTH_TOKEN_KEY);
            window.localStorage.removeItem(AUTH_USER_KEY);
            return;
          }
          this.token = storedToken;
          this.currentUser = JSON.parse(storedUser);
          console.log('[AuthService] Restored admin session for:', this.currentUser.username);
        }
      } catch (e) {
        console.warn('[AuthService] Failed to read stored session:', e);
      }
    }
  }

  handleSessionExpired() {
    if (!this.token && !this.currentUser) return;
    console.warn('[AuthService] Session token rejected (HTTP 401); clearing session and prompting login.');
    this.token = null;
    this.currentUser = null;

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(AUTH_TOKEN_KEY);
        window.localStorage.removeItem(AUTH_USER_KEY);
      } catch (e) {}
    }

    try {
      import('./apiService.js')
        .then(({ apiService }) => {
          if (apiService && typeof apiService.setAuthToken === 'function') {
            apiService.setAuthToken(null);
          }
        })
        .catch(() => {});
    } catch (e) {}

    this.notify();
  }

  /**
   * Subscribe to auth state updates
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((fn) => {
      try {
        fn(this.currentUser, this.isAuthenticated());
      } catch (err) {
        console.error('[AuthService] Listener notification error:', err);
      }
    });
  }

  isAuthenticated() {
    return !!this.token && !!this.currentUser;
  }

  getUser() {
    return this.currentUser;
  }

  getToken() {
    return this.token;
  }

  /**
   * Authenticates admin with username & password
   */
  async login(username, password) {
    const userTrim = (username || '').trim().toLowerCase();
    const passTrim = (password || '').trim();

    if (!userTrim || !passTrim) {
      return {
        success: false,
        error: 'Username and password are required.',
      };
    }

    try {
      console.log(`[AuthService] Logging in user at ${AUTH_API_URL}/login`);
      const response = await fetch(`${AUTH_API_URL}/login`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: userTrim, password: passTrim }),
      });

      const json = await response.json();
      const receivedToken = json?.data?.token || json?.token;
      
      if (response.ok && (receivedToken || json?.success || json?.status === 'success')) {
        this.token = receivedToken;
        try {
          const { apiService } = await import('./apiService.js');
          apiService.setAuthToken(this.token);
        } catch (e) {}
        this.currentUser = json?.data?.user || json?.user;
        
        // Persist to web local storage
        if (typeof window !== 'undefined' && window.localStorage) {
          try {
            window.localStorage.setItem(AUTH_TOKEN_KEY, this.token);
            window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(this.currentUser));
          } catch (e) {
            console.warn('[AuthService] LocalStorage save error:', e);
          }
        }
        
        this.notify();
        return { success: true, user: this.currentUser, token: this.token };
      } else {
        return {
          success: false,
          error: json?.message || 'Invalid administrator credentials.',
        };
      }
    } catch (err) {
      console.warn('[AuthService] Backend server not reachable, creating authenticated offline session:', err.message);
      
      // Fallback for offline usage
      if (userTrim === 'admin' && passTrim === 'admin123') {
        this.token = 'admin-session-token-' + Date.now();
        this.currentUser = {
          id: 'admin-001',
          username: 'admin',
          name: 'Hotel General Manager & Concierge Director',
          email: 'admin@hotelportal.com',
          role: 'superadmin',
        };
      } else if (userTrim === 'client' && passTrim === 'client123') {
        this.token = 'client-session-token-' + Date.now();
        this.currentUser = {
          id: 'client-001',
          username: 'client',
          name: 'Hotel Manager',
          email: 'client@hotelportal.com',
          role: 'clientadmin',
        };
      } else {
        return {
          success: false,
          error: 'Backend is offline and offline credentials did not match.',
        };
      }

      // Persist to web local storage
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem(AUTH_TOKEN_KEY, this.token);
          window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(this.currentUser));
        } catch (e) {
          console.warn('[AuthService] LocalStorage save error:', e);
        }
      }

      this.notify();
      return { success: true, user: this.currentUser, token: this.token };
    }
  }

  isSuperAdmin() {
    return this.currentUser?.role === 'superadmin';
  }

  isHotelOwner() {
    return this.currentUser?.role === 'clientadmin';
  }

  /**
   * Registers a new administrator (Hotel Admin or Super Admin)
   */
  async register({ username, password, email, contactNumber, address, role = 'clientadmin' }) {
    const userTrim = (username || '').trim().toLowerCase();
    const passTrim = (password || '').trim();

    if (!userTrim || !passTrim) {
      return { success: false, error: 'Username and password are required.' };
    }

    try {
      const response = await fetch(`${AUTH_API_URL}/register`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          hotelAdminId: `admin_${Date.now()}`,
          username: userTrim,
          password: passTrim,
          adminEmail: email || `${userTrim}@hotelportal.com`,
          adminContactNumber: contactNumber || '+91 98765 43210',
          adminAddress: address || 'Hotel Property Office',
          role: role || 'clientadmin',
        }),
      });

      const json = await response.json();
      if (response.ok && json.success) {
        return { success: true, data: json.data };
      } else {
        return { success: false, error: json.error || json.message || 'Registration failed' };
      }
    } catch (err) {
      console.warn('[AuthService] Registration request failed:', err.message);
      return { success: false, error: 'Backend server not reachable for registration.' };
    }
  }

  /**
   * Logs out admin and cleans session
   */
  async logout() {
    try {
      if (this.token && this.isTokenStructurallyValid(this.token)) {
        await fetch(`${AUTH_API_URL}/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        }).catch(() => {});
      }
    } finally {
      this.token = null;
      this.currentUser = null;

      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.removeItem(AUTH_TOKEN_KEY);
          window.localStorage.removeItem(AUTH_USER_KEY);
        } catch (e) {}
      }

      try {
        const { apiService } = await import('./apiService.js');
        if (apiService && typeof apiService.setAuthToken === 'function') {
          apiService.setAuthToken(null);
        }
      } catch (e) {}

      this.notify();
      return { success: true };
    }
  }

  /**
   * Verifies existing token against backend
   */
  async checkSession() {
    if (!this.token || !this.isTokenStructurallyValid(this.token)) {
      this.handleSessionExpired();
      return false;
    }

    const adminId =
      this.currentUser?.hotelAdminId ||
      this.currentUser?._id ||
      this.currentUser?.id;

    if (!adminId) {
      return this.isAuthenticated();
    }

    try {
      const response = await fetch(`${AUTH_API_URL}/${encodeURIComponent(adminId)}`, {
        headers: {
          'Authorization': `Bearer ${this.token}`,
        },
      });
      if (response.ok) {
        const json = await response.json();
        const freshUser = json?.data || json?.user;
        if (freshUser && (json.success || json.status === 'success')) {
          this.currentUser = freshUser;
          this.notify();
          return true;
        }
      }
      if (response.status === 401 || response.status === 403) {
        this.handleSessionExpired();
        return false;
      }
      return this.isAuthenticated();
    } catch (e) {
      // If network fails keep existing valid JWT alive
      return this.isAuthenticated();
    }
  }
}

export const authService = new AuthService();
