import { ValidationError } from '@/domain/shared/errors';
import type { AuthSession, CustomerAuthSession } from '@/domain/tenants/entities';
import type { AuthProvider } from '@/domain/tenants/ports';
import type { MockStorage } from './storage';

const TENANT_SESSION_KEY = 'heladeria_saas_tenant_session_v1';
const CUSTOMER_SESSION_KEY = 'heladeria_saas_customer_session_v1';

export class MockAuthProvider implements AuthProvider {
  private memoryTenantSession: AuthSession | null = null;
  private memoryCustomerSession: CustomerAuthSession | null = null;

  constructor(private readonly storage: MockStorage) {}

  private hasStorage(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  async getSession(): Promise<AuthSession | null> {
    if (this.hasStorage()) {
      const raw = window.localStorage.getItem(TENANT_SESSION_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as AuthSession;
      } catch {
        return null;
      }
    }
    return this.memoryTenantSession;
  }

  async login(email: string, password: string): Promise<AuthSession> {
    if (!password || password.trim().length < 4) {
      throw new ValidationError('Ingresá una contraseña válida (mínimo 4 caracteres).');
    }
    const normalized = email.trim().toLowerCase();
    const user = this.storage
      .load()
      .users.find((u) => u.email.toLowerCase() === normalized && u.active);

    if (!user) {
      throw new ValidationError('Usuario no encontrado. Probá con dueno@polosur.com.ar');
    }

    const session: AuthSession = { user, mode: 'mock' };
    if (this.hasStorage()) {
      window.localStorage.setItem(TENANT_SESSION_KEY, JSON.stringify(session));
    } else {
      this.memoryTenantSession = session;
    }
    return session;
  }

  async logout(): Promise<void> {
    if (this.hasStorage()) {
      window.localStorage.removeItem(TENANT_SESSION_KEY);
    }
    this.memoryTenantSession = null;
  }

  async getCustomerSession(): Promise<CustomerAuthSession | null> {
    if (this.hasStorage()) {
      const raw = window.localStorage.getItem(CUSTOMER_SESSION_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as CustomerAuthSession;
      } catch {
        return null;
      }
    }
    return this.memoryCustomerSession;
  }

  async loginCustomerWithGoogle(
    mockProfile?: Partial<CustomerAuthSession>,
  ): Promise<CustomerAuthSession> {
    const profile: CustomerAuthSession = {
      googleId: mockProfile?.googleId ?? 'google_demo_frecuente',
      name: mockProfile?.name ?? 'Lucas Fernández',
      email: mockProfile?.email ?? 'lucas.f@gmail.com',
      avatarInitials: mockProfile?.avatarInitials ?? 'LF',
    };
    if (this.hasStorage()) {
      window.localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(profile));
    } else {
      this.memoryCustomerSession = profile;
    }
    return profile;
  }

  async logoutCustomer(): Promise<void> {
    if (this.hasStorage()) {
      window.localStorage.removeItem(CUSTOMER_SESSION_KEY);
    }
    this.memoryCustomerSession = null;
  }
}
