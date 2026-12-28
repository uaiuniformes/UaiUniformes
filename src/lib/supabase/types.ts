export type SiteOrcamentoStatus =
  | 'parcial'
  | 'novo'
  | 'em_analise'
  | 'respondido'
  | 'fechado';

export interface SiteOrcamento {
  id: string;
  categoria: string;
  modelo: string;
  material: string;
  cor: string;
  gola: string;
  manga: string;
  adicionais: string[];
  tipo_estampa: string;
  arquivo_path: string | null;
  arquivo_nome: string | null;
  quantidade: string | null;
  observacoes: string | null;
  empresa: string;
  responsavel: string;
  whatsapp: string;
  email: string;
  status: string;
  created_at: string;
  updated_at: string;
  lead_capturado_em?: string | null;
}

export type SyncState =
  | 'disconnected'
  | 'unauthenticated'
  | 'forbidden'
  | 'missing_tables'
  | 'syncing'
  | 'synced'
  | 'error';

export interface SyncStatusInfo {
  state: SyncState;
  message: string;
  lastSyncedAt: string | null;
  userEmail: string | null;
  isAdmin: boolean;
  cloudCounts?: {
    customers: number;
    orders: number;
    quotes: number;
    siteOrcamentos: number;
    users: number;
    cashFlow: number;
    inventory: number;
  };
}

