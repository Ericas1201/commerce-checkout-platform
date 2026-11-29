import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { IdentityType } from '../../domain/identity-permission';

export interface CurrentActorInfo {
  id: string;
  identityType: IdentityType;
  tokenVersion: number;
}

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentActorInfo | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.actor ?? request.user;
  },
);
