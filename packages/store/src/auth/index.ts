import { makeAutoObservable, reaction } from 'mobx';
import '../config';

export interface SessionUser {
  id: string;
  name: string;
}

export interface Session {
  user: SessionUser;
  token: string;
}

export const SESSION_STORAGE_KEY = 'mf-session';

export type AuthPersistenceMode = 'localStorage' | 'cookie';

let persistenceMode: AuthPersistenceMode = 'localStorage';

/**
 * 配置认证持久化模式：
 * - `localStorage`（默认）：由前端持久化 token 到 `localStorage`
 * - `cookie`：由后端 `HttpOnly` Cookie 管理会话，前端不在 `localStorage` 落盘凭证
 */
export function configureAuthPersistence(options: { mode: AuthPersistenceMode }) {
  persistenceMode = options.mode;
}

function readStoredSession(): Session | null {
  if (typeof window === 'undefined' || persistenceMode === 'cookie') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (!parsed?.token || !parsed?.user?.id) return null;
    return parsed as Session;
  } catch {
    return null;
  }
}

function persistSession(next: Session | null) {
  if (typeof window === 'undefined' || persistenceMode === 'cookie') return;
  if (next) window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
  else window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

/** 演示登录用，不是鉴权 API。 */
export const demoSession: Session = {
  user: { id: 'demo-001', name: 'Demo' },
  token: 'demo-token',
};

const initState = {
  session: null as Session | null,
  hydrated: false,
};

export const authStore = makeAutoObservable({
  data: { ...initState },

  get token(): string | undefined {
    return this.data.session?.token;
  },

  get isLoggedIn(): boolean {
    return Boolean(this.data.session);
  },

  hydrate() {
    if (this.data.hydrated || typeof window === 'undefined') return;
    this.data.hydrated = true;
    this.data.session = readStoredSession();
  },

  login(next: Session) {
    this.data.hydrated = true;
    this.data.session = next;
  },

  logout() {
    this.data.hydrated = true;
    this.data.session = null;
  },
});

reaction(() => authStore.data.session, persistSession);
