import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PermissionRepositoryPort } from '../../application/ports/permission-repository.port';
import { IdentityType } from '../../domain/identity-permission';
import { IdentityPermissionEntity } from '../persistence/identity-permission.entity';

@Injectable()
export class TypeOrmPermissionRepository implements PermissionRepositoryPort {
  constructor(
    @InjectRepository(IdentityPermissionEntity)
    private readonly repository: Repository<IdentityPermissionEntity>,
  ) {}

  async findPermissionsByType(identityType: IdentityType): Promise<string[]> {
    const permissions = await this.repository.find({
      where: { identityType },
      select: { permissionCode: true },
    });
    return permissions.map((p) => p.permissionCode);
  }

  async hasPermission(
    identityType: IdentityType,
    permissionCode: string,
  ): Promise<boolean> {
    const count = await this.repository.count({
      where: {
        identityType,
        permissionCode,
      },
    });
    return count > 0;
  }
}
