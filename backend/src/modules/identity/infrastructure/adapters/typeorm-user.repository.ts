import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRepositoryPort } from '../../application/ports/user-repository.port';
import { UserAccount } from '../../domain/user-account';
import { UserEntity } from '../persistence/user.entity';

@Injectable()
export class TypeOrmUserRepository implements UserRepositoryPort {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repository: Repository<UserEntity>,
  ) {}

  async findById(id: string): Promise<UserAccount | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByEmail(email: string): Promise<UserAccount | null> {
    const normalizedEmail = email.toLowerCase().trim();
    const entity = await this.repository.findOne({
      where: { email: normalizedEmail },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async save(user: UserAccount): Promise<UserAccount> {
    const entity = this.toEntity(user);
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: UserEntity): UserAccount {
    return new UserAccount({
      id: entity.id,
      email: entity.email,
      passwordHash: entity.passwordHash,
      fullName: entity.fullName,
      phone: entity.phone,
      tokenVersion: entity.tokenVersion,
      failedLoginAttempts: entity.failedLoginAttempts,
      lockedUntil: entity.lockedUntil,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(domain: UserAccount): UserEntity {
    const entity = new UserEntity();
    entity.id = domain.id;
    entity.email = domain.email;
    entity.passwordHash = domain.passwordHash;
    entity.fullName = domain.fullName;
    entity.phone = domain.phone;
    entity.tokenVersion = domain.tokenVersion;
    entity.failedLoginAttempts = domain.failedLoginAttempts;
    entity.lockedUntil = domain.lockedUntil;
    return entity;
  }
}
