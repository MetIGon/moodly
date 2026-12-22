import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, getToken, setToken, USER_CACHE_KEY } from '../lib/api';
import { useTheme } from './ThemeContext';
import type { User } from '../types';

interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  goal?: string | null;
  onboarded?: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  online: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
  updateUser: (patch: Record<string, unknown>) => Promise<User>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function cacheUser(user: User | null) {
  try {
    if (user) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const { setPref } = useTheme();

  const applyUser = useCallback(
    (next: User | null, syncTheme = false) => {
      setUser(next);
      cacheUser(next);
      if (next && syncTheme) setPref(next.theme);
    },
    [setPref]
  );

  // Восстановление сессии при загрузке приложения
  useEffect(() => {
    let alive = true;
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<{ user: User }>('/me')
      .then(({ user: fresh }) => {
        if (alive) applyUser(fresh, true);
      })
      .catch((error: { status?: number }) => {
        if (!alive) return;
        if (error?.status === 401) {
          setToken(null);
          applyUser(null);
        } else {
          // Нет сети — берём сохранённый профиль, чтобы дневник открывался офлайн
          try {
            const cached = localStorage.getItem(USER_CACHE_KEY);
            if (cached) setUser(JSON.parse(cached) as User);
          } catch {
            /* ignore */
          }
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [applyUser]);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null);
      applyUser(null);
    };
    window.addEventListener('moodly:unauthorized', onUnauthorized);
    return () => window.removeEventListener('moodly:unauthorized', onUnauthorized);
  }, [applyUser]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api.auth.login(email, password);
      setToken(result.token);
      applyUser(result.user, true);
      return result.user;
    },
    [applyUser]
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const result = await api.auth.register(input);
      setToken(result.token);
      applyUser(result.user, true);
      return result.user;
    },
    [applyUser]
  );

  const logout = useCallback(() => {
    setToken(null);
    applyUser(null);
  }, [applyUser]);

  const updateUser = useCallback(
    async (patch: Record<string, unknown>) => {
      const result = await api.patch<{ user: User }>('/me', patch);
      applyUser(result.user);
      return result.user;
    },
    [applyUser]
  );

  const refresh = useCallback(async () => {
    const result = await api.get<{ user: User }>('/me');
    applyUser(result.user);
  }, [applyUser]);

  const value = useMemo(
    () => ({ user, loading, online, login, register, logout, updateUser, refresh }),
    [user, loading, online, login, register, logout, updateUser, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth должен использоваться внутри AuthProvider');
  return ctx;
}
