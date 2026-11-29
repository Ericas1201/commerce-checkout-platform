import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GuestSessionRepositoryPort } from '../../application/ports/guest-session-repository.port';
import { GuestSession } from '../../domain/guest-session';
import { GuestSessionEntity } from '../persistence/guest-session.entity';

@Injectable()
export class TypeOrmGuestSessionRepository implements GuestSessionRepositoryPort {
  constructor(
    @InjectRepository(GuestSessionEntity)
    private readonly repository: Repository<GuestSessionEntity>,
  ) {}

  async findById(id: string): Promise<GuestSession | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async save(session: GuestSession): Promise<GuestSession> {
    const entity = this.toEntity(session);
    const saved = await this.repository.save(entity);
    return this.toDomain(saved);
  }

  private toDomain(entity: GuestSessionEntity): GuestSession {
    return new GuestSession({
      id: entity.id,
      tokenVersion: entity.tokenVersion,
      expiresAt: entity.expiresAt,
      closedAt: entity.closedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(domain: GuestSession): GuestSessionEntity {
    const entity = new GuestSessionEntity();
    entity.id = domain.id;
    entity.tokenVersion = domain.tokenVersion;
    entity.expiresAt = domain.expiresAt;
    entity.closedAt = domain.closedAt;
    return entity;
  }
}
