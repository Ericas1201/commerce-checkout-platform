import { createStore, type Store } from "vuex";
import type { CartViewState } from "./cartView";
import type { CheckoutViewState } from "./checkoutView";
import type { SessionState } from "./session";
import { cartView } from "./cartView";
import { checkoutView } from "./checkoutView";
import { session } from "./session";

export interface RootState {
  session: SessionState;
  cartView: CartViewState;
  checkoutView: CheckoutViewState;
}

export const store = createStore({
  modules: {
    session,
    cartView,
    checkoutView,
  },
}) as unknown as Store<RootState>;

import {
  setAccessToken,
  setTokenRenewalHandler,
} from "@/shared/api/http-client";

setAccessToken(store.state.session.token);
setTokenRenewalHandler((token: string) => {
  store.commit("setSession", {
    token,
    type: store.state.session.type,
    expiresAt: store.state.session.expiresAt,
  });
});
store.dispatch("initialize");
