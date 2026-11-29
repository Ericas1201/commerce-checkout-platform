import { mount } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import HomeView from "./views/HomeView.vue";

describe("App", () => {
  it("renderiza el encabezado", async () => {
    const router = createRouter({
      history: createWebHistory(),
      routes: [{ path: "/", component: HomeView }],
    });
    router.push("/");
    await router.isReady();

    const wrapper = mount(App, {
      global: {
        plugins: [router],
      },
    });

    expect(wrapper.text()).toContain("Commerce Checkout");
  });
});
