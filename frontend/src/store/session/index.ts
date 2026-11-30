import { setAccessToken } from "@/shared/api/http-client";
import { createStore, type Module } from "vuex";

export type SessionType = "USER" | "GUEST" | null;

export interface SessionState {
  token: string | null;
  type: SessionType;
  expiresAt: number | null;
}

interface StoredGuestSession {
  token: string;
  expiresAt: number;
}

const USER_STORAGE_KEY = "commerce.session.user";
const GUEST_STORAGE_KEY = "commerce.session.guest";
const GUEST_SESSION_DAYS = 7;

function now(): number {
  return Date.now();
}

function readStoredSession(): SessionState {
  const guestRaw = localStorage.getItem(GUEST_STORAGE_KEY);

  if (guestRaw) {
    try {
      const parsed = JSON.parse(guestRaw) as StoredGuestSession;

      if (
        typeof parsed.token === "string" &&
        typeof parsed.expiresAt === "number" &&
        parsed.expiresAt > now()
      ) {
        return {
          token: parsed.token,
          type: "GUEST",
          expiresAt: parsed.expiresAt,
        };
      }
    } catch {
      // Se ignora el almacenamiento corrupto y se limpia abajo.
    }

    localStorage.removeItem(GUEST_STORAGE_KEY);
  }

  const userToken = sessionStorage.getItem(USER_STORAGE_KEY);

  if (userToken) {
    return {
      token: userToken,
      type: "USER",
      expiresAt: null,
    };
  }

  return {
    token: null,
    type: null,
    expiresAt: null,
  };
}

function persistSession(session: SessionState): void {
  clearStoredSession();

  if (!session.token || !session.type) {
    return;
  }

  if (session.type === "USER") {
    sessionStorage.setItem(USER_STORAGE_KEY, session.token);
    return;
  }

  const expiresAt =
    session.expiresAt ?? now() + GUEST_SESSION_DAYS * 24 * 60 * 60 * 1000;

  localStorage.setItem(
    GUEST_STORAGE_KEY,
    JSON.stringify({ token: session.token, expiresAt }),
  );
}

function clearStoredSession(): void {
  sessionStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem(GUEST_STORAGE_KEY);
}

export const session: Module<SessionState, Record<string, unknown>> = {
  state: () => {
    const stored = readStoredSession();
    setAccessToken(stored.token);
    return stored;
  },
  getters: {
    isAuthenticated: (state) => state.type === "USER" && Boolean(state.token),
    isGuest: (state) => state.type === "GUEST" && Boolean(state.token),
  },
  mutations: {
    setSession(state, session: SessionState): void {
      state.token = session.token;
      state.type = session.type;
      state.expiresAt = session.expiresAt;
      persistSession(state);
      setAccessToken(state.token);
    },
    clearSession(state): void {
      state.token = null;
      state.type = null;
      state.expiresAt = null;
      clearStoredSession();
      setAccessToken(null);
    },
    hydrateSession(state, session: SessionState): void {
      state.token = session.token;
      state.type = session.type;
      state.expiresAt = session.expiresAt;
      setAccessToken(state.token);
    },
  },
  actions: {
    initialize({ commit }): void {
      commit("hydrateSession", readStoredSession());
    },
    setSession({ commit }, session: SessionState): void {
      commit("setSession", session);
    },
    clearSession({ commit }): void {
      commit("clearSession");
    },
  },
};

export function createSessionStore() {
  return createStore({
    modules: {
      session,
    },
  });
}
