import { store } from "./index";

describe("store", () => {
  it("guarda y limpia la sesión visual", () => {
    store.commit("setSession", { token: "token", type: "GUEST" });
    expect(store.state.session).toEqual({ token: "token", type: "GUEST" });

    store.commit("clearSession");
    expect(store.state.session).toEqual({
      token: null,
      type: null,
      expiresAt: null,
    });
  });
});
