export type BusinessRole = 'administrator' | 'seller';

export type BusinessPrincipal = {
  readonly businessId: string;
  readonly role: BusinessRole;
};
