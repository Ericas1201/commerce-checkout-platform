import { createStore } from "vuex";
import { session } from "./index";
import { getAccessToken, setAccessToken } from "@/shared/api/http-client";

describe("session store", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setAccessToken(null);
  });

  it("persiste USER solo en sessionStorage y actualiza el token HTTP", () => {
    const store = createStore({ modules: { session } });

    store.commit("setSession", {
      token: "user-token",
      type: "USER",
      expiresAt: null,
    });

    expect(sessionStorage.getItem("commerce.session.user")).toBe("user-token");
    expect(localStorage.getItem("commerce.session.guest")).toBeNull();
    expect(getAccessToken()).toBe("user-token");
    expect(store.state.session).toEqual({
      token: "user-token",
      type: "USER",
      expiresAt: null,
    });
  });

  it("persiste GUEST en localStorage con expiración", () => {
    const store = createStore({ modules: { session } });
    const expiresAt = Date.now() + 86400000;

    store.commit("setSession", {
      token: "guest-token",
      type: "GUEST",
      expiresAt,
    });

    const raw = localStorage.getItem("commerce.session.guest");
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      token: "guest-token",
      expiresAt,
    });
    expect(sessionStorage.getItem("commerce.session.user")).toBeNull();
  });

  it("rehidrata una sesión GUEST vigente y descarta una expirada", () => {
    localStorage.setItem(
      "commerce.session.guest",
      JSON.stringify({ token: "guest-live", expiresAt: Date.now() + 86400000 }),
    );

    const liveStore = createStore({ modules: { session } });
    expect((liveStore.state.session as { token: string | null }).token).toBe(
      "guest-live",
    );
    expect(getAccessToken()).toBe("guest-live");

    localStorage.setItem(
      "commerce.session.guest",
      JSON.stringify({ token: "guest-expired", expiresAt: Date.now() - 1000 }),
    );
    setAccessToken(null);

    const expiredStore = createStore({ modules: { session } });
    expect(
      (expiredStore.state.session as { token: string | null }).token,
    ).toBeNull();
    expect(localStorage.getItem("commerce.session.guest")).toBeNull();
  });

  it("clearSession elimina ambos almacenamientos y el token HTTP", () => {
    sessionStorage.setItem("commerce.session.user", "user-token");
    localStorage.setItem(
      "commerce.session.guest",
      JSON.stringify({ token: "guest-token", expiresAt: Date.now() + 1000 }),
    );

    const store = createStore({ modules: { session } });
    store.commit("clearSession");

    expect(sessionStorage.getItem("commerce.session.user")).toBeNull();
    expect(localStorage.getItem("commerce.session.guest")).toBeNull();
    expect(getAccessToken()).toBeNull();
  });
});
