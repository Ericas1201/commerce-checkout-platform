export interface CheckoutViewState {
  formData: Record<string, string>;
  quote: unknown | null;
  loading: boolean;
  error: string | null;
}

export const checkoutView = {
  namespaced: true,
  state: (): CheckoutViewState => ({
    formData: {},
    quote: null,
    loading: false,
    error: null,
  }),
  mutations: {
    setFormData(
      state: CheckoutViewState,
      formData: Record<string, string>,
    ): void {
      state.formData = formData;
    },
    setQuote(state: CheckoutViewState, quote: unknown | null): void {
      state.quote = quote;
    },
    setLoading(state: CheckoutViewState, loading: boolean): void {
      state.loading = loading;
    },
    setError(state: CheckoutViewState, error: string | null): void {
      state.error = error;
    },
    clearCheckout(state: CheckoutViewState): void {
      state.formData = {};
      state.quote = null;
      state.error = null;
    },
  },
};
