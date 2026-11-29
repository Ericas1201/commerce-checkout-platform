export const SHARED_PERMISSIONS = [
  'CART_READ',
  'CART_WRITE',
  'CHECKOUT_CREATE',
  'ORDER_READ_OWN',
  'ORDER_VERIFY_PAYMENT',
  'PAYMENT_RETRY',
  'PAYMENT_CLOSE',
] as const;

export const USER_ONLY_PERMISSIONS = [
  'ORDER_LIST_OWN',
  'PROFILE_READ',
  'PROFILE_WRITE',
  'SESSION_LOGOUT',
  'PASSWORD_CHANGE',
] as const;

export interface IdentityPermissionSeed {
  identityType: 'GUEST' | 'USER';
  permissionCode: string;
}

export const IDENTITY_PERMISSIONS: IdentityPermissionSeed[] = [
  ...SHARED_PERMISSIONS.map((permissionCode) => ({
    identityType: 'GUEST' as const,
    permissionCode,
  })),
  ...SHARED_PERMISSIONS.map((permissionCode) => ({
    identityType: 'USER' as const,
    permissionCode,
  })),
  ...USER_ONLY_PERMISSIONS.map((permissionCode) => ({
    identityType: 'USER' as const,
    permissionCode,
  })),
];
