export interface CartViewState {
  items: unknown[];
  loading: boolean;
  error: string | null;
}

export const cartView = {
  namespaced: true,
  state: (): CartViewState => ({
    items: [],
    loading: false,
    error: null,
  }),
  mutations: {
    setItems(state: CartViewState, items: unknown[]): void {
      state.items = items;
    },
    setLoading(state: CartViewState, loading: boolean): void {
      state.loading = loading;
    },
    setError(state: CartViewState, error: string | null): void {
      state.error = error;
    },
    clearCart(state: CartViewState): void {
      state.items = [];
      state.error = null;
    },
  },
  actions: {
    reset({
      commit,
    }: {
      commit: (type: string, payload?: unknown) => void;
    }): void {
      commit("clearCart");
      commit("setLoading", false);
    },
  },
};
