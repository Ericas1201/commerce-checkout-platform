import { mount } from "@vue/test-utils";
import HomeView from "./HomeView.vue";

describe("HomeView", () => {
  it("renders the project title", () => {
    const wrapper = mount(HomeView);

    expect(wrapper.text()).toContain("Commerce Checkout Platform");
  });
});
