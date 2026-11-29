import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { err, ok, Result } from '../../../../shared/result/result';
import {
  JwtTokenPayload,
  TokenServicePort,
  TokenVerificationError,
} from '../../application/ports/token-service.port';
import { IdentityType } from '../../domain/identity-permission';

@Injectable()
export class JwtTokenService implements TokenServicePort {
  private readonly secret: string;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly algorithm: jwt.Algorithm;

  constructor(private readonly configService: ConfigService) {
    this.secret = this.configService.get<string>('JWT_SECRET', 'test-secret');
    this.issuer = this.configService.get<string>(
      'JWT_ISSUER',
      'commerce-checkout',
    );
    this.audience = this.configService.get<string>(
      'JWT_AUDIENCE',
      'commerce-checkout-web',
    );
    this.algorithm = this.configService.get<string>(
      'JWT_ALGORITHM',
      'HS256',
    ) as jwt.Algorithm;
  }

  async generateToken(
    payload: {
      sub: string;
      aud?: string;
      tokenType: IdentityType;
      tokenVersion: number;
    },
    expiresInSeconds?: number,
  ): Promise<string> {
    const defaultTtlSeconds =
      payload.tokenType === 'GUEST' ? 7 * 24 * 3600 : 15 * 60;
    const finalExpiresIn = expiresInSeconds ?? defaultTtlSeconds;

    return jwt.sign(
      {
        tokenType: payload.tokenType,
        tokenVersion: payload.tokenVersion,
      },
      this.secret,
      {
        algorithm: this.algorithm,
        subject: payload.sub,
        issuer: this.issuer,
        audience: payload.aud ?? this.audience,
        expiresIn: finalExpiresIn,
      },
    );
  }

  async verifyToken(
    token: string,
  ): Promise<Result<JwtTokenPayload, TokenVerificationError>> {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: [this.algorithm],
        issuer: this.issuer,
        audience: this.audience,
      }) as jwt.JwtPayload;

      if (
        !decoded.sub ||
        !decoded.aud ||
        !decoded.tokenType ||
        decoded.tokenVersion === undefined
      ) {
        return err('INVALID_TOKEN');
      }

      return ok({
        sub: decoded.sub,
        aud: typeof decoded.aud === 'string' ? decoded.aud : decoded.aud[0],
        tokenType: decoded.tokenType as IdentityType,
        tokenVersion: Number(decoded.tokenVersion),
        iat: decoded.iat,
        exp: decoded.exp,
      });
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        return err('EXPIRED_TOKEN');
      }
      return err('INVALID_TOKEN');
    }
  }
}
