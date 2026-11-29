import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('audit_logs')
@Index('IDX_audit_logs_event_created', ['eventType', 'createdAt'])
@Index('IDX_audit_logs_correlation', ['correlationId'])
@Check(
  'CHK_audit_logs_actor_type',
  `"actor_type" IN ('GUEST', 'USER', 'SYSTEM')`,
)
@Check('CHK_audit_logs_result', `"result" IN ('SUCCESS', 'FAILURE')`)
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'event_type', type: 'text' })
  eventType!: string;

  @Column({ name: 'actor_type', type: 'text' })
  actorType!: 'GUEST' | 'USER' | 'SYSTEM';

  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId!: string | null;

  @Column({ name: 'correlation_id', type: 'text' })
  correlationId!: string;

  @Column({ type: 'text' })
  result!: 'SUCCESS' | 'FAILURE';

  @Column({ name: 'ip_hash', type: 'text', nullable: true })
  ipHash!: string | null;

  @Column({ type: 'jsonb' })
  metadata!: Record<string, unknown>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
