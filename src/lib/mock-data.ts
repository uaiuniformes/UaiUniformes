import type {
  Customer,
  Order,
  User,
  Quote,
  UserAction,
  DailyCashRecord,
  InventoryItem,
  ProductionLot,
  CuttingData,
} from './types';

/**
 * Dados mock removidos para uso em produção com dados reais.
 * Mantemos as exportações vazias por compatibilidade com importações legadas.
 */
export const mockCustomers: Customer[] = [];
export const mockUsers: User[] = [];
export const mockQuotes: Quote[] = [];
export const mockOrders: Order[] = [];
export const mockProductionLots: ProductionLot[] = [];
export const mockUserActions: UserAction[] = [];
export const mockCashFlowData: DailyCashRecord[] = [];
export const mockInventory: InventoryItem[] = [];
export const recentOrdersData: Order[] = [];

export const productionStats = {
  active: 0,
  cutting: 0,
  reposition: 0,
  printing: 0,
  separation: 0,
  sewing: 0,
  finishing: 0,
  correction: 0,
  finished: 0,
  delivered: 0,
};

export const monthlyProductionData: { name: string; Pedidos: number; fill: string }[] = [];
export const productionTypeData: { name: string; value: number; fill: string }[] = [];
export const cuttingChartData: CuttingData[] = [];
