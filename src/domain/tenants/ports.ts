import type { TenantId } from '../shared/types';
import type { AuthSession, CustomerAuthSession, Tenant, TenantUser } from './entities';

export interface TenantRepository {
  findById(tenantId: TenantId): Promise<Tenant | null>;
  findBySlug(slug: string): Promise<Tenant | null>;
  save(tenant: Tenant): Promise<Tenant>;
  listUsers(tenantId: TenantId): Promise<TenantUser[]>;
}

export interface AuthProvider {
  getSession(): Promise<AuthSession | null>;
  login(email: string, password: string): Promise<AuthSession>;
  logout(): Promise<void>;
  getCustomerSession(): Promise<CustomerAuthSession | null>;
  loginCustomerWithGoogle(mockProfile?: Partial<CustomerAuthSession>): Promise<CustomerAuthSession>;
  logoutCustomer(): Promise<void>;
}

export interface MediaStorageProvider {
  uploadImage(tenantId: TenantId, folder: string, file: File | Blob, filename?: string): Promise<string>;
  deleteImage(tenantId: TenantId, url: string): Promise<void>;
}
