import axios, {
  type AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

export interface NormalizedApiErrorPayload {
  code: string;
  message: string;
  details: Record<string, unknown>;
  status?: number;
}

export class ApiError extends Error {
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly status?: number;

  constructor(payload: NormalizedApiErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.code = payload.code;
    this.details = payload.details;
    this.status = payload.status;
  }
}

let accessToken: string | null = null;
let tokenRenewalHandler: ((token: string) => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setTokenRenewalHandler(
  handler: ((token: string) => void) | null,
): void {
  tokenRenewalHandler = handler;
}

function normalizeAxiosError(error: AxiosError): ApiError {
  const response = error.response;
  const data = response?.data as
    { code?: unknown; message?: unknown; details?: unknown } | undefined;

  const code =
    typeof data?.code === "string"
      ? data.code
      : response?.status
        ? `HTTP_${response.status}`
        : "NETWORK_ERROR";

  const message =
    typeof data?.message === "string"
      ? data.message
      : error.message || "Error de red";

  const details =
    typeof data?.details === "object" && data?.details !== null
      ? (data.details as Record<string, unknown>)
      : {};

  return new ApiError({
    code,
    message,
    details,
    status: response?.status,
  });
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

http.interceptors.response.use(
  (response: AxiosResponse) => {
    const renewedToken = response.headers?.["x-renewed-access-token"];

    if (typeof renewedToken === "string" && renewedToken.length > 0) {
      accessToken = renewedToken;
      tokenRenewalHandler?.(renewedToken);
    }

    return response;
  },
  (error: AxiosError) => Promise.reject(normalizeAxiosError(error)),
);
