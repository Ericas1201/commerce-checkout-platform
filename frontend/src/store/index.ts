import { createStore } from "vuex";

export interface SessionState {
  token: string | null;
  type: "USER" | "GUEST" | null;
}

export interface RootState {
  session: SessionState;
}

export const store = createStore<RootState>({
  state: () => ({
    session: {
      token: null,
      type: null,
    },
  }),
  mutations: {
    setSession(state, session: SessionState): void {
      state.session = session;
    },
    clearSession(state): void {
      state.session = {
        token: null,
        type: null,
      };
    },
  },
  actions: {},
  modules: {},
});
