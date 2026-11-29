export type IdentityType = 'GUEST' | 'USER';

export interface IdentityPermissionProps {
  id: string;
  identityType: IdentityType;
  permissionCode: string;
}

export class IdentityPermission {
  readonly id: string;
  readonly identityType: IdentityType;
  readonly permissionCode: string;

  constructor(props: IdentityPermissionProps) {
    this.id = props.id;
    this.identityType = props.identityType;
    this.permissionCode = props.permissionCode;
  }
}
