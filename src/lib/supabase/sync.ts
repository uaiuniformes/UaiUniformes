'use client';

import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  Customer,
  DailyCashRecord,
  InventoryItem,
  Order,
  Quote,
  User,
} from '@/lib/types';
import type { DEFAULT_COST_RATES } from '@/lib/cost-calculator';
type CostRates = typeof DEFAULT_COST_RATES;
import { getSupabaseClient, isSupabaseConfigured } from './client';
import {
  SITE_ARTES_BUCKET,
  copySiteArteToErpMedia,
  uploadDataUrlToErpMedia,
} from './storage';
import type { SiteOrcamento, SyncStatusInfo } from './types';

const STORAGE_KEYS = {
  ORDERS: 'uai_orders_v1',
  CUSTOMERS: 'uai_customers_v1',
  USERS: 'uai_users_v1',
  QUOTES: 'uai_quotes_v1',
  CASH_FLOW: 'uai_cash_flow_v1',
  INVENTORY: 'uai_inventory_v1',
  SETTINGS: 'uai_settings_v1',
  COST_RATES: 'uai_cost_rates_v2',
} as const;

const EVENT_NAME = 'uai_datastore_change';
const SYNC_EVENT_NAME = 'uai_sync_status_change';

let currentStatus: SyncStatusInfo = {
  state: isSupabaseConfigured() ? 'unauthenticated' : 'disconnected',
  message: isSupabaseConfigured()
    ? 'Aguardando login de administrador no Supabase.'
    : 'Variáveis NEXT_PUBLIC_SUPABASE_URL / ANON_KEY não configuradas.',
  lastSyncedAt: null,
  userEmail: null,
  isAdmin: false,
};

let activeChannel: RealtimeChannel | null = null;
let cloudSyncEnabled = false;

function updateStatus(partial: Partial<SyncStatusInfo>) {
  currentStatus = { ...currentStatus, ...partial };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME, { detail: currentStatus }));
  }
}

export function getSyncStatus(): SyncStatusInfo {
  return currentStatus;
}

export function subscribeSyncStatus(listener: (info: SyncStatusInfo) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<SyncStatusInfo>;
    listener(custom.detail || currentStatus);
  };
  window.addEventListener(SYNC_EVENT_NAME, handler);
  return () => window.removeEventListener(SYNC_EVENT_NAME, handler);
}

export function isCloudSyncEnabled(): boolean {
  return cloudSyncEnabled && isSupabaseConfigured();
}

export function setCloudSyncEnabled(enabled: boolean, userEmail: string | null, isAdmin: boolean) {
  cloudSyncEnabled = enabled && isAdmin && isSupabaseConfigured();
  if (!isSupabaseConfigured()) {
    updateStatus({
      state: 'disconnected',
      message: 'Supabase não configurado neste ambiente.',
      userEmail,
      isAdmin,
    });
    return;
  }
  if (!userEmail) {
    updateStatus({
      state: 'unauthenticated',
      message: 'Modo local ativo. Entre com sua conta admin para sincronizar na nuvem.',
      userEmail: null,
      isAdmin: false,
    });
    return;
  }
  if (!isAdmin) {
    updateStatus({
      state: 'forbidden',
      message: `A conta ${userEmail} não possui permissão de administrador (user_roles).`,
      userEmail,
      isAdmin: false,
    });
    return;
  }
  updateStatus({
    userEmail,
    isAdmin: true,
    state: 'syncing',
    message: 'Conectando ao Supabase...',
  });
}

function writeLocalOnly(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { key } }));
  } catch (err) {
    console.warn(`[Sync] Falha ao atualizar cache local ${key}:`, err);
  }
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('does not exist')) ||
    Boolean(error.message?.includes('Could not find the table'))
  );
}

// ============================================================
// MAPPERS (ERP <-> Supabase)
// ============================================================

function customerToRow(c: Customer) {
  return {
    id: c.id,
    company_name: c.companyName || '',
    responsible: c.responsible || '',
    role: c.role || 'Responsável',
    email: c.email || '',
    phone: c.phone || '',
    address: c.address || '',
    cnpj: c.cnpj || '',
    cpf: c.cpf || '',
    image_url: c.imageUrl || '',
    city: c.city || '',
    uf: c.uf || '',
  };
}

function rowToCustomer(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id || ''),
    companyName: String(row.company_name || ''),
    responsible: String(row.responsible || ''),
    role: String(row.role || 'Responsável'),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    cnpj: String(row.cnpj || ''),
    cpf: row.cpf ? String(row.cpf) : '',
    imageUrl: row.image_url ? String(row.image_url) : '',
    city: row.city ? String(row.city) : '',
    uf: row.uf ? String(row.uf) : '',
  };
}

function orderToRow(o: Order) {
  return {
    id: o.id,
    customer_id: o.customerId || '',
    customer_name: o.customerName || '',
    customer_responsible: o.customerResponsible || '',
    model: o.model || 'Tradicional',
    stage: o.stage || 'Corte',
    value: Number(o.value) || 0,
    quantity: Math.round(Number(o.quantity) || 0),
    order_date: o.orderDate || null,
    delivery_date: o.deliveryDate || null,
    is_priority: Boolean(o.isPriority),
    data: o,
  };
}

function rowToOrder(row: Record<string, unknown>): Order {
  const data = (row.data && typeof row.data === 'object' ? row.data : {}) as Partial<Order>;
  const rawCost = (data.costDetails && typeof data.costDetails === 'object'
    ? data.costDetails
    : null) as Record<string, unknown> | null;

  const costDetails = rawCost
    ? {
        fabricCost: Number(rawCost.fabricCost) || 0,
        laborCost: Number(rawCost.laborCost) || 0,
        stampCost: Number(rawCost.stampCost) || 0,
        accessoriesCost: Number(rawCost.accessoriesCost ?? rawCost.packagingCost) || 0,
        taxRatePercent: Number(rawCost.taxRatePercent) || 0,
        paymentFeePercent: Number(rawCost.paymentFeePercent) || 0,
        unitCost: Number(rawCost.unitCost) || 0,
        totalCost: Number(rawCost.totalCost) || 0,
        netProfit: Number(rawCost.netProfit) || 0,
        profitMarginPercent: Number(rawCost.profitMarginPercent ?? rawCost.profitMargin) || 0,
        ...(rawCost.customStampCostPerPiece !== undefined
          ? { customStampCostPerPiece: Number(rawCost.customStampCostPerPiece) }
          : {}),
        ...(rawCost.dtfDetails ? { dtfDetails: rawCost.dtfDetails as Order['costDetails'] extends infer T ? T extends { dtfDetails?: infer D } ? D : never : never } : {}),
      }
    : undefined;

  return {
    ...(data as Order),
    id: String(row.id || data.id || ''),
    customerId: String(row.customer_id ?? data.customerId ?? ''),
    customerName: String(row.customer_name ?? data.customerName ?? ''),
    customerResponsible: String(row.customer_responsible ?? data.customerResponsible ?? ''),
    model: String(row.model ?? data.model ?? 'Tradicional'),
    stage: (row.stage ?? data.stage ?? 'Corte') as Order['stage'],
    value: Number(row.value ?? data.value ?? 0),
    quantity: Number(row.quantity ?? data.quantity ?? 0),
    orderDate: String(row.order_date ?? data.orderDate ?? new Date().toISOString()),
    deliveryDate: String(row.delivery_date ?? data.deliveryDate ?? new Date().toISOString()),
    isPriority: Boolean(row.is_priority ?? data.isPriority ?? false),
    color: Array.isArray(data.color) ? data.color : [],
    type: Array.isArray(data.type) ? data.type : [],
    responsible: data.responsible || 'Eduardo',
    artSeparation: data.artSeparation || 'À Separar',
    notifications: data.notifications ?? true,
    ...(costDetails ? { costDetails } : {}),
  };
}

function quoteToRow(q: Quote & { siteOrcamentoId?: string | null }) {
  return {
    id: q.id,
    site_orcamento_id: q.siteOrcamentoId || null,
    customer_id: q.customerId || '',
    customer_name: q.customerName || '',
    creation_date: q.creationDate || '',
    expiration_date: q.expirationDate || '',
    product_type: q.productType || '',
    color: q.color || '',
    print_type: q.printType || '',
    data: q,
  };
}

function rowToQuote(row: Record<string, unknown>): Quote {
  const data = (row.data && typeof row.data === 'object' ? row.data : {}) as Partial<Quote>;
  return {
    ...data,
    id: String(row.id || data.id || ''),
    customerId: String(row.customer_id ?? data.customerId ?? ''),
    customerName: String(row.customer_name ?? data.customerName ?? ''),
    creationDate: String(row.creation_date ?? data.creationDate ?? ''),
    expirationDate: String(row.expiration_date ?? data.expirationDate ?? ''),
    productType: String(row.product_type ?? data.productType ?? ''),
    color: String(row.color ?? data.color ?? ''),
    printType: String(row.print_type ?? data.printType ?? ''),
  };
}

function userToRow(u: User) {
  return {
    id: u.id,
    name: u.name || '',
    email: u.email || '',
    avatar: u.avatar || '/avatars/01.png',
    role: u.role || 'Vendedor',
  };
}

function rowToUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    email: String(row.email || ''),
    avatar: String(row.avatar || '/avatars/01.png'),
    role: (row.role || 'Vendedor') as User['role'],
  };
}

function cashFlowToRow(r: DailyCashRecord) {
  return {
    date: r.date.split('T')[0],
    initial_balance: Number(r.initialBalance) || 0,
    transactions: r.transactions || [],
    balance: r.balance || { cash: 0, coins: 0 },
  };
}

function rowToCashFlow(row: Record<string, unknown>): DailyCashRecord {
  return {
    date: String(row.date || ''),
    initialBalance: Number(row.initial_balance) || 0,
    transactions: Array.isArray(row.transactions) ? row.transactions : [],
    balance:
      row.balance && typeof row.balance === 'object'
        ? (row.balance as DailyCashRecord['balance'])
        : { cash: 0, coins: 0 },
  };
}

function inventoryToRow(i: InventoryItem) {
  return {
    id: i.id,
    category: i.category || 'Outros',
    name: i.name || '',
    color: i.color || '',
    quantity: Number(i.quantity) || 0,
    supplier: i.supplier || '',
    last_updated: i.lastUpdated || new Date().toISOString(),
  };
}

function rowToInventory(row: Record<string, unknown>): InventoryItem {
  return {
    id: String(row.id || ''),
    category: (row.category || 'Outros') as InventoryItem['category'],
    name: String(row.name || ''),
    color: String(row.color || ''),
    quantity: Number(row.quantity) || 0,
    supplier: String(row.supplier || ''),
    lastUpdated: String(row.last_updated || new Date().toISOString()),
  };
}

// ============================================================
// HIDRATAÇÃO (Supabase -> Cache Local)
// ============================================================

export async function hydrateFromSupabase(): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase || !cloudSyncEnabled) return false;

  updateStatus({ state: 'syncing', message: 'Sincronizando dados com o Supabase...' });

  try {
    const [
      customersRes,
      ordersRes,
      quotesRes,
      usersRes,
      cashFlowRes,
      inventoryRes,
      settingsRes,
      siteOrcamentosRes,
    ] = await Promise.all([
      supabase.from('erp_customers').select('*').order('created_at', { ascending: false }),
      supabase.from('erp_orders').select('*').order('created_at', { ascending: false }),
      supabase.from('erp_quotes').select('*').order('created_at', { ascending: false }),
      supabase.from('erp_users').select('*').order('created_at', { ascending: true }),
      supabase.from('erp_cash_flow').select('*').order('date', { ascending: false }),
      supabase.from('erp_inventory').select('*').order('name', { ascending: true }),
      supabase.from('erp_settings').select('*'),
      supabase.from('orcamentos').select('id', { count: 'exact', head: true }),
    ]);

    const firstError =
      customersRes.error ||
      ordersRes.error ||
      quotesRes.error ||
      usersRes.error ||
      cashFlowRes.error ||
      inventoryRes.error ||
      settingsRes.error;

    if (firstError) {
      if (isMissingTableError(firstError)) {
        updateStatus({
          state: 'missing_tables',
          message:
            'Tabelas erp_* ainda não foram criadas no Supabase. Execute o SQL em Configurações → Nuvem / Supabase.',
        });
        return false;
      }
      updateStatus({
        state: 'error',
        message: `Erro ao sincronizar: ${firstError.message}`,
      });
      return false;
    }

    // Só substitui o cache local se houver dados na nuvem para aquela tabela
    // (evita apagar dados locais antes da primeira migração)
    const customers = (customersRes.data || []).map(rowToCustomer);
    const orders = (ordersRes.data || []).map(rowToOrder);
    const quotes = (quotesRes.data || []).map(rowToQuote);
    const users = (usersRes.data || []).map(rowToUser);
    const cashFlow = (cashFlowRes.data || []).map(rowToCashFlow);
    const inventory = (inventoryRes.data || []).map(rowToInventory);
    const settingsRows = settingsRes.data || [];

    if (customers.length > 0) writeLocalOnly(STORAGE_KEYS.CUSTOMERS, customers);
    if (orders.length > 0) writeLocalOnly(STORAGE_KEYS.ORDERS, orders);
    if (quotes.length > 0) writeLocalOnly(STORAGE_KEYS.QUOTES, quotes);
    if (users.length > 0) writeLocalOnly(STORAGE_KEYS.USERS, users);
    if (cashFlow.length > 0) writeLocalOnly(STORAGE_KEYS.CASH_FLOW, cashFlow);
    if (inventory.length > 0) writeLocalOnly(STORAGE_KEYS.INVENTORY, inventory);

    for (const row of settingsRows) {
      if (row.key === 'categories' && row.value) {
        writeLocalOnly(STORAGE_KEYS.SETTINGS, row.value);
      }
      if (row.key === 'cost_rates' && row.value) {
        writeLocalOnly(STORAGE_KEYS.COST_RATES, row.value);
      }
    }

    const totalErpRows =
      customers.length + orders.length + quotes.length + users.length + cashFlow.length + inventory.length;

    updateStatus({
      state: 'synced',
      message:
        totalErpRows > 0
          ? 'Conectado e sincronizado com o Supabase.'
          : 'Conectado ao Supabase! Clique em "Enviar dados locais" em Configurações para fazer a carga inicial.',
      lastSyncedAt: new Date().toISOString(),
      cloudCounts: {
        customers: customers.length,
        orders: orders.length,
        quotes: quotes.length,
        siteOrcamentos: siteOrcamentosRes.count || 0,
        users: users.length,
        cashFlow: cashFlow.length,
        inventory: inventory.length,
      },
    });

    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro desconhecido';
    updateStatus({
      state: 'error',
      message: `Falha de conexão com Supabase: ${message}`,
    });
    return false;
  }
}

// ============================================================
// ESCRITA AUTOMÁTICA (Cache Local -> Supabase em background)
// ============================================================

async function safeUpsert(table: string, payload: Record<string, unknown>) {
  if (!isCloudSyncEnabled()) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  try {
    const { error } = await supabase.from(table).upsert(payload);
    if (error) {
      if (isMissingTableError(error)) {
        updateStatus({
          state: 'missing_tables',
          message: 'Tabelas erp_* não encontradas no Supabase. Execute o SQL de migração.',
        });
      } else {
        console.warn(`[Supabase] Erro ao salvar em ${table}:`, error.message);
      }
      return;
    }
    updateStatus({ state: 'synced', lastSyncedAt: new Date().toISOString() });
  } catch (err) {
    console.warn(`[Supabase] Exceção ao salvar em ${table}:`, err);
  }
}

async function safeDelete(table: string, idColumn: string, idValue: string) {
  if (!isCloudSyncEnabled()) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  try {
    const { error } = await supabase.from(table).delete().eq(idColumn, idValue);
    if (error) {
      console.warn(`[Supabase] Erro ao excluir de ${table}:`, error.message);
      return;
    }
    updateStatus({ state: 'synced', lastSyncedAt: new Date().toISOString() });
  } catch (err) {
    console.warn(`[Supabase] Exceção ao excluir de ${table}:`, err);
  }
}

async function prepareOrderMediaForCloud(order: Order): Promise<Order> {
  if (!isCloudSyncEnabled()) return order;
  const copy: Order = { ...order };

  if (Array.isArray(copy.imageUrls) && copy.imageUrls.some((u) => u?.startsWith('data:'))) {
    copy.imageUrls = await Promise.all(
      copy.imageUrls.map((url, idx) =>
        url && url.startsWith('data:')
          ? uploadDataUrlToErpMedia(url, `orders/${copy.id}`, `layout-${idx + 1}.jpg`)
          : Promise.resolve(url)
      )
    );
  }

  if (copy.entryAmountProofUrl?.startsWith('data:')) {
    copy.entryAmountProofUrl = await uploadDataUrlToErpMedia(
      copy.entryAmountProofUrl,
      `orders/${copy.id}`,
      copy.entryAmountProofName || 'comprovante-entrada'
    );
  }

  if (copy.remainingAmountProofUrl?.startsWith('data:')) {
    copy.remainingAmountProofUrl = await uploadDataUrlToErpMedia(
      copy.remainingAmountProofUrl,
      `orders/${copy.id}`,
      copy.remainingAmountProofName || 'comprovante-restante'
    );
  }

  return copy;
}

export const supabaseSync = {
  syncCustomer(customer: Customer) {
    void safeUpsert('erp_customers', customerToRow(customer));
  },
  deleteCustomer(id: string) {
    void safeDelete('erp_customers', 'id', id);
  },
  syncOrder(order: Order) {
    if (!isCloudSyncEnabled()) return;
    void prepareOrderMediaForCloud(order).then((prepared) => {
      void safeUpsert('erp_orders', orderToRow(prepared));
    });
  },
  syncQuote(quote: Quote & { siteOrcamentoId?: string | null }) {
    void safeUpsert('erp_quotes', quoteToRow(quote));
  },
  deleteQuote(id: string) {
    void safeDelete('erp_quotes', 'id', id);
  },
  syncUser(user: User) {
    void safeUpsert('erp_users', userToRow(user));
  },
  deleteUser(id: string) {
    void safeDelete('erp_users', 'id', id);
  },
  syncCashFlow(record: DailyCashRecord) {
    void safeUpsert('erp_cash_flow', cashFlowToRow(record));
  },
  syncInventoryItem(item: InventoryItem) {
    void safeUpsert('erp_inventory', inventoryToRow(item));
  },
  deleteInventoryItem(id: string) {
    void safeDelete('erp_inventory', 'id', id);
  },
  syncSettingsCategories(categories: Record<string, string[]>) {
    void safeUpsert('erp_settings', { key: 'categories', value: categories });
  },
  syncCostRates(costRates: CostRates) {
    void safeUpsert('erp_settings', { key: 'cost_rates', value: costRates });
  },
};

// ============================================================
// MIGRAÇÃO INICIAL (localStorage -> Supabase)
// ============================================================

export async function pushLocalSnapshotToSupabase(snapshot: {
  customers: Customer[];
  orders: Order[];
  quotes: Quote[];
  users: User[];
  cashFlow: DailyCashRecord[];
  inventory: InventoryItem[];
  settings: Record<string, string[]>;
  costRates: CostRates;
}): Promise<{ ok: boolean; message: string }> {
  const supabase = getSupabaseClient();
  if (!supabase || !isCloudSyncEnabled()) {
    return { ok: false, message: 'Faça login como administrador no Supabase antes de migrar.' };
  }

  updateStatus({ state: 'syncing', message: 'Enviando dados locais para o Supabase...' });

  try {
    if (snapshot.customers.length > 0) {
      const { error } = await supabase
        .from('erp_customers')
        .upsert(snapshot.customers.map(customerToRow));
      if (error) throw error;
    }

    if (snapshot.orders.length > 0) {
      const preparedOrders: Order[] = [];
      for (const ord of snapshot.orders) {
        preparedOrders.push(await prepareOrderMediaForCloud(ord));
      }
      const { error } = await supabase
        .from('erp_orders')
        .upsert(preparedOrders.map(orderToRow));
      if (error) throw error;
    }

    if (snapshot.quotes.length > 0) {
      const { error } = await supabase
        .from('erp_quotes')
        .upsert(snapshot.quotes.map(quoteToRow));
      if (error) throw error;
    }

    if (snapshot.users.length > 0) {
      const { error } = await supabase
        .from('erp_users')
        .upsert(snapshot.users.map(userToRow));
      if (error) throw error;
    }

    if (snapshot.cashFlow.length > 0) {
      const { error } = await supabase
        .from('erp_cash_flow')
        .upsert(snapshot.cashFlow.map(cashFlowToRow));
      if (error) throw error;
    }

    if (snapshot.inventory.length > 0) {
      const { error } = await supabase
        .from('erp_inventory')
        .upsert(snapshot.inventory.map(inventoryToRow));
      if (error) throw error;
    }

    const { error: settingsErr } = await supabase.from('erp_settings').upsert([
      { key: 'categories', value: snapshot.settings },
      { key: 'cost_rates', value: snapshot.costRates },
    ]);
    if (settingsErr) throw settingsErr;

    await hydrateFromSupabase();

    return {
      ok: true,
      message: `Migração concluída! ${snapshot.orders.length} pedidos, ${snapshot.customers.length} clientes e demais cadastros sincronizados.`,
    };
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (isMissingTableError(e)) {
      updateStatus({
        state: 'missing_tables',
        message: 'Execute o SQL de migração no painel do Supabase antes de migrar os dados.',
      });
      return {
        ok: false,
        message: 'As tabelas erp_* ainda não existem no Supabase. Copie e execute o SQL abaixo no SQL Editor.',
      };
    }
    const msg = e?.message || 'Erro inesperado durante a migração.';
    updateStatus({ state: 'error', message: msg });
    return { ok: false, message: msg };
  }
}

// ============================================================
// REALTIME (atualização automática entre computadores/celulares)
// ============================================================

export function subscribeToSupabaseRealtime(onSiteOrcamentoChange?: () => void) {
  const supabase = getSupabaseClient();
  if (!supabase || !isCloudSyncEnabled()) return;

  unsubscribeSupabaseRealtime();

  const tables = [
    'erp_customers',
    'erp_orders',
    'erp_quotes',
    'erp_users',
    'erp_cash_flow',
    'erp_inventory',
    'erp_settings',
  ];

  let channel = supabase.channel('uai-erp-realtime');
  for (const tbl of tables) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: tbl },
      () => {
        void hydrateFromSupabase();
      }
    );
  }

  channel = channel.on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'orcamentos' },
    () => {
      if (onSiteOrcamentoChange) onSiteOrcamentoChange();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('uai_site_orcamentos_change'));
      }
    }
  );

  activeChannel = channel.subscribe();
}

export function unsubscribeSupabaseRealtime() {
  const supabase = getSupabaseClient();
  if (supabase && activeChannel) {
    void supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
}

// ============================================================
// ORÇAMENTOS VINDOS DO SITE PÚBLICO (public.orcamentos)
// ============================================================

export async function fetchSiteOrcamentos(): Promise<{
  data: SiteOrcamento[];
  error: string | null;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [], error: 'Supabase não configurado.' };

  const { data, error } = await supabase
    .from('orcamentos')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return { data: (data || []) as SiteOrcamento[], error: null };
}

export async function updateSiteOrcamentoStatus(
  id: string,
  status: string
): Promise<{ ok: boolean; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  const { error } = await supabase.from('orcamentos').update({ status }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export async function deleteSiteOrcamento(
  orcamento: Pick<SiteOrcamento, 'id' | 'arquivo_path'>
): Promise<{ ok: boolean; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { ok: false, error: 'Supabase não configurado.' };

  if (orcamento.arquivo_path) {
    await supabase.storage.from(SITE_ARTES_BUCKET).remove([orcamento.arquivo_path]);
  }
  const { error } = await supabase.from('orcamentos').delete().eq('id', orcamento.id);
  if (error) return { ok: false, error: error.message };
  return { ok: true, error: null };
}

export async function prepareSiteArteForOrder(
  orcamento: SiteOrcamento,
  orderId: string
): Promise<string | null> {
  if (!orcamento.arquivo_path) return null;
  return copySiteArteToErpMedia(orcamento.arquivo_path, orderId, orcamento.arquivo_nome);
}
