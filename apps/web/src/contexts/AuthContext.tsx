import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  AuthorProfile,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserSummary,
} from '@lawjournal/shared';
import { api, ApiError } from '../lib/api';

interface AuthContextValue {
  user: UserSummary | null;
  profile: AuthorProfile | null;
  loading: boolean;
  login: (input: LoginRequest) => Promise<void>;
  register: (input: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (input: UpdateProfileRequest) => Promise<AuthorProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setProfile(res.profile);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setProfile(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginRequest) => {
    const res = await api.login(input);
    setUser(res.user);
    setProfile(res.profile);
  }, []);

  const register = useCallback(async (input: RegisterRequest) => {
    const res = await api.register(input);
    setUser(res.user);
    setProfile(res.profile);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(async (input: UpdateProfileRequest) => {
    const res = await api.updateProfile(input);
    setProfile(res.profile);
    return res.profile;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, login, register, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
