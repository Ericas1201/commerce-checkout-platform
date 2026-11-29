import { IdentityType } from '../../domain/identity-permission';

export const PERMISSION_REPOSITORY_PORT = Symbol('PERMISSION_REPOSITORY_PORT');

export interface PermissionRepositoryPort {
  findPermissionsByType(identityType: IdentityType): Promise<string[]>;
  hasPermission(
    identityType: IdentityType,
    permissionCode: string,
  ): Promise<boolean>;
}
