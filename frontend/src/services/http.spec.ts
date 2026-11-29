import { http } from "./http";

describe("http", () => {
  it("apunta al API y no incluye secretos de Wompi", () => {
    expect(String(http.defaults.baseURL)).toContain("/api");
    expect(JSON.stringify(http.defaults.headers)).not.toMatch(/wompi|jwt/i);
  });
});
