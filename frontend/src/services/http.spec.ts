import {
  getAccessToken,
  http,
  setAccessToken,
  setTokenRenewalHandler,
} from "@/shared/api/http-client";

describe("http client", () => {
  beforeEach(() => {
    setAccessToken(null);
    setTokenRenewalHandler(null);
    http.defaults.adapter = undefined;
  });

  it("apunta al API y no incluye secretos de PaymentProvider", () => {
    expect(String(http.defaults.baseURL)).toContain("/api");
    expect(JSON.stringify(http.defaults.headers)).not.toMatch(
      /payment_provider|jwt/i,
    );
  });

  it("inyecta Authorization Bearer cuando hay token activo", async () => {
    setAccessToken("token-activo");
    let capturedConfig: { headers?: Record<string, string> } | undefined;

    http.defaults.adapter = async (config) => {
      capturedConfig = config;
      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    await http.get("/cart");

    expect(capturedConfig?.headers?.Authorization).toBe("Bearer token-activo");
  });

  it("renueva el token desde X-Renewed-Access-Token", async () => {
    const renewedHandler = jest.fn();
    setTokenRenewalHandler(renewedHandler);

    http.defaults.adapter = async (config) => ({
      data: { ok: true },
      status: 200,
      statusText: "OK",
      headers: { "x-renewed-access-token": "token-renovado" },
      config,
    });

    await http.get("/cart");

    expect(renewedHandler).toHaveBeenCalledWith("token-renovado");
    expect(getAccessToken()).toBe("token-renovado");
  });

  it("normaliza errores HTTP a ApiError", async () => {
    http.defaults.adapter = async () => {
      const error = new Error("Request failed with status code 409");
      (error as { isAxiosError?: boolean }).isAxiosError = true;
      (error as { response?: unknown }).response = {
        status: 409,
        data: {
          code: "PRICE_CONFIRMATION_REQUIRED",
          message: "Confirme el precio",
          details: { totalCents: 100000 },
        },
      };
      throw error;
    };

    await expect(http.get("/checkout/orders")).rejects.toMatchObject({
      name: "ApiError",
      code: "PRICE_CONFIRMATION_REQUIRED",
      message: "Confirme el precio",
      status: 409,
      details: { totalCents: 100000 },
    });
  });
});
