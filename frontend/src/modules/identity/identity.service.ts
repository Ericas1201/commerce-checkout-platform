import { http, ApiError } from "@/shared/api/http-client";
import { store } from "@/store";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
  transferredItems?: unknown[];
  omittedItems?: unknown[];
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  fullName?: string;
  phone?: string;
}

const GUEST_SESSION_DAYS = 7;

export async function ensureGuestSession(): Promise<void> {
  const session = store.state.session;

  if (session.type === "GUEST" && session.token) {
    return;
  }

  if (session.type === "USER" && session.token) {
    return;
  }

  const response = await http.post<{
    token: string;
    session: { expiresAt: string };
  }>("/auth/guest", {});
  const expiresAt = new Date(response.data.session.expiresAt).getTime();

  store.commit("setSession", {
    token: response.data.token,
    type: "GUEST",
    expiresAt: Number.isFinite(expiresAt)
      ? expiresAt
      : Date.now() + GUEST_SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const response = await http.post<AuthResponse>("/auth/register", input);
  const data = response.data;

  store.commit("setSession", {
    token: data.token,
    type: "USER",
    expiresAt: null,
  });

  return data;
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const response = await http.post<AuthResponse>("/auth/login", input);
  const data = response.data;

  store.commit("setSession", {
    token: data.token,
    type: "USER",
    expiresAt: null,
  });

  return data;
}

export async function logout(): Promise<void> {
  try {
    await http.post("/auth/logout", {});
  } finally {
    store.commit("clearSession");
  }
}

export async function getProfile(): Promise<AuthUser> {
  const response = await http.get<AuthUser>("/me");
  return response.data;
}

export async function updateProfile(
  input: UpdateProfileInput,
): Promise<AuthUser> {
  const response = await http.patch<AuthUser>("/me", input);
  return response.data;
}

export function toErrorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Ocurrió un error inesperado.";
}
