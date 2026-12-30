import { GetSalesDashboardUseCase } from '@/application/analytics/getSalesDashboard';
import { AssistantUseCases } from '@/application/assistant/assistantUseCases';
import { ManageCategoriesUseCase } from '@/application/catalog/manageCategories';
import { ManageFlavorsUseCase } from '@/application/catalog/manageFlavors';
import { ManageFormatsAndExtrasUseCase } from '@/application/catalog/manageFormatsAndExtras';
import { CrmUseCases } from '@/application/crm/crmUseCases';
import { LoyaltyUseCases } from '@/application/loyalty/loyaltyUseCases';
import { ConfirmPaymentUseCase } from '@/application/orders/confirmPayment';
import { CreateOrderUseCase } from '@/application/orders/createOrder';
import { RetryWhatsappNotificationUseCase } from '@/application/orders/retryWhatsappNotification';
import { TransitionOrderStatusUseCase } from '@/application/orders/transitionOrderStatus';
import { TenantUseCases } from '@/application/tenants/tenantUseCases';
import type { AiAssistantProvider, AssistantLogRepository } from '@/domain/assistant/ports';
import type {
  CouponRepository,
  ExtraRepository,
  FlavorCategoryRepository,
  FlavorRepository,
  ProductFormatRepository,
} from '@/domain/catalog/ports';
import type {
  CustomerRepository,
  MessageLogRepository,
  MessagingProvider,
} from '@/domain/crm/ports';
import type { LoyaltyRepository } from '@/domain/loyalty/ports';
import type { OrderEvents, OrderRepository, PaymentProvider } from '@/domain/orders/ports';
import type { DataSourceMode } from '@/domain/shared/types';
import type { AuthProvider, MediaStorageProvider, TenantRepository } from '@/domain/tenants/ports';
import { MockAiAssistantProvider } from '@/infrastructure/ai/aiAssistantProviders';
import {
  CloudApiMessagingProvider,
  MockMessagingProvider,
  WaLinkMessagingProvider,
} from '@/infrastructure/messaging/messagingProviders';
import { MockAuthProvider } from '@/infrastructure/mock/MockAuthProvider';
import { MockMediaStorage } from '@/infrastructure/mock/MockMediaStorage';
import { MockOrderEvents } from '@/infrastructure/mock/MockOrderEvents';
import {
  MockAssistantLogRepository,
  MockCouponRepository,
  MockCustomerRepository,
  MockExtraRepository,
  MockFlavorCategoryRepository,
  MockFlavorRepository,
  MockLoyaltyRepository,
  MockMessageLogRepository,
  MockOrderRepository,
  MockProductFormatRepository,
  MockTenantRepository,
} from '@/infrastructure/mock/repositories/mockRepositories';
import { MockStorage } from '@/infrastructure/mock/storage';
import { MockPaymentProvider } from '@/infrastructure/payments/paymentProviders';

export interface AppContainer {
  readonly dataSource: DataSourceMode;
  readonly storage: MockStorage;
  readonly repos: {
    tenants: TenantRepository;
    categories: FlavorCategoryRepository;
    flavors: FlavorRepository;
    formats: ProductFormatRepository;
    extras: ExtraRepository;
    coupons: CouponRepository;
    orders: OrderRepository;
    loyalty: LoyaltyRepository;
    customers: CustomerRepository;
    messageLogs: MessageLogRepository;
    assistantLogs: AssistantLogRepository;
  };
  readonly providers: {
    auth: AuthProvider;
    payment: PaymentProvider;
    messaging: MessagingProvider;
    waLinkMessaging: MessagingProvider;
    cloudApiMessaging: MessagingProvider;
    orderEvents: OrderEvents;
    mediaStorage: MediaStorageProvider;
    aiAssistant: AiAssistantProvider;
  };
  readonly useCases: {
    manageCategories: ManageCategoriesUseCase;
    manageFlavors: ManageFlavorsUseCase;
    manageFormatsAndExtras: ManageFormatsAndExtrasUseCase;
    createOrder: CreateOrderUseCase;
    transitionOrderStatus: TransitionOrderStatusUseCase;
    confirmPayment: ConfirmPaymentUseCase;
    retryWhatsapp: RetryWhatsappNotificationUseCase;
    loyalty: LoyaltyUseCases;
    crm: CrmUseCases;
    tenants: TenantUseCases;
    salesDashboard: GetSalesDashboardUseCase;
    assistant: AssistantUseCases;
  };
  resetMockData(): void;
}

export function getDataSourceMode(): DataSourceMode {
  const raw = process.env.NEXT_PUBLIC_DATA_SOURCE ?? process.env.DATA_SOURCE ?? 'mock';
  return raw === 'supabase' ? 'supabase' : 'mock';
}

export function createContainer(storageOverride?: MockStorage): AppContainer {
  const dataSource = getDataSourceMode();
  // En Fase 2-5 siempre opera sobre mock; en Fase 6 se entregan los repositorios Supabase pendientes.
  const storage = storageOverride ?? new MockStorage();

  const repos = {
    tenants: new MockTenantRepository(storage),
    categories: new MockFlavorCategoryRepository(storage),
    flavors: new MockFlavorRepository(storage),
    formats: new MockProductFormatRepository(storage),
    extras: new MockExtraRepository(storage),
    coupons: new MockCouponRepository(storage),
    orders: new MockOrderRepository(storage),
    loyalty: new MockLoyaltyRepository(storage),
    customers: new MockCustomerRepository(storage),
    messageLogs: new MockMessageLogRepository(storage),
    assistantLogs: new MockAssistantLogRepository(storage),
  };

  const messaging = new MockMessagingProvider(repos.messageLogs);
  const providers = {
    auth: new MockAuthProvider(storage),
    payment: new MockPaymentProvider(),
    messaging,
    waLinkMessaging: new WaLinkMessagingProvider(repos.messageLogs),
    cloudApiMessaging: new CloudApiMessagingProvider(repos.messageLogs),
    orderEvents: new MockOrderEvents(),
    mediaStorage: new MockMediaStorage(),
    aiAssistant: new MockAiAssistantProvider(),
  };

  const loyalty = new LoyaltyUseCases(repos.tenants, repos.loyalty);
  const crm = new CrmUseCases(repos.tenants, repos.customers, providers.messaging);
  const manageCategories = new ManageCategoriesUseCase(repos.categories, repos.flavors);
  const manageFlavors = new ManageFlavorsUseCase(repos.tenants, repos.categories, repos.flavors);
  const manageFormatsAndExtras = new ManageFormatsAndExtrasUseCase(
    repos.tenants,
    repos.formats,
    repos.extras,
    repos.coupons,
  );
  const transitionOrderStatus = new TransitionOrderStatusUseCase(
    repos.tenants,
    repos.orders,
    providers.messaging,
    providers.orderEvents,
    loyalty,
    crm,
  );
  const confirmPayment = new ConfirmPaymentUseCase(
    repos.orders,
    providers.payment,
    providers.orderEvents,
    transitionOrderStatus,
  );
  const createOrder = new CreateOrderUseCase(
    repos.tenants,
    repos.categories,
    repos.flavors,
    repos.formats,
    repos.extras,
    repos.coupons,
    repos.orders,
    providers.payment,
    providers.messaging,
    providers.orderEvents,
    crm,
  );
  const retryWhatsapp = new RetryWhatsappNotificationUseCase(
    repos.tenants,
    repos.orders,
    providers.messaging,
    providers.orderEvents,
  );
  const tenants = new TenantUseCases(repos.tenants);
  const salesDashboard = new GetSalesDashboardUseCase(repos.orders);
  const assistant = new AssistantUseCases(
    repos.tenants,
    repos.formats,
    repos.flavors,
    providers.aiAssistant,
    repos.assistantLogs,
    manageFlavors,
    manageFormatsAndExtras,
  );

  return {
    dataSource,
    storage,
    repos,
    providers,
    useCases: {
      manageCategories,
      manageFlavors,
      manageFormatsAndExtras,
      createOrder,
      transitionOrderStatus,
      confirmPayment,
      retryWhatsapp,
      loyalty,
      crm,
      tenants,
      salesDashboard,
      assistant,
    },
    resetMockData() {
      storage.reset();
    },
  };
}

let singletonContainer: AppContainer | null = null;

export function getContainer(): AppContainer {
  if (!singletonContainer) {
    singletonContainer = createContainer();
  }
  return singletonContainer;
}
