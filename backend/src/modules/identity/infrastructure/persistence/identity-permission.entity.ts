import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { TimestampedEntity } from '../../../../shared/database/timestamped.entity';

@Entity('identity_permissions')
@Unique('UQ_identity_permissions_type_code', ['identityType', 'permissionCode'])
@Check('CHK_identity_permissions_type', `"identity_type" IN ('GUEST', 'USER')`)
export class IdentityPermissionEntity extends TimestampedEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'identity_type', type: 'text' })
  identityType!: 'GUEST' | 'USER';

  @Column({ name: 'permission_code', type: 'text' })
  permissionCode!: string;
}
