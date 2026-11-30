import router from "./index";

describe("router", () => {
  it("resuelve la ruta inicial", () => {
    const home = router.getRoutes().find((route) => route.name === "catalog");

    expect(home?.path).toBe("/");
  });
});
