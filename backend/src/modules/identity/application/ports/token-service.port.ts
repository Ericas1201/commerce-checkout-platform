import { Result } from '../../../../shared/result/result';
import { IdentityType } from '../../domain/identity-permission';

export interface JwtTokenPayload {
  sub: string;
  aud: string;
  tokenType: IdentityType;
  tokenVersion: number;
  iat?: number;
  exp?: number;
}

export type TokenVerificationError = 'INVALID_TOKEN' | 'EXPIRED_TOKEN';

export const TOKEN_SERVICE_PORT = Symbol('TOKEN_SERVICE_PORT');

export interface TokenServicePort {
  generateToken(
    payload: {
      sub: string;
      aud?: string;
      tokenType: IdentityType;
      tokenVersion: number;
    },
    expiresInSeconds?: number,
  ): Promise<string>;

  verifyToken(
    token: string,
  ): Promise<Result<JwtTokenPayload, TokenVerificationError>>;
}
