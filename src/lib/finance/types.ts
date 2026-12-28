export type TransactionType = 'Entrada' | 'Saída' | 'Apagado';
export type ManagerialCategory = 'Receita' | 'Custo' | 'Despesa' | 'Investimento';
export type FixedExpenseStatus = 'Pago' | 'Pendente' | 'Apagado';

export type PeriodMode = 'mensal' | 'trimestral' | 'anual';
export type ActiveFilter =
  | 'Todos'
  | 'Entradas'
  | 'Saídas'
  | 'Despesas Fixas'
  | 'Receita'
  | 'Custo'
  | 'Despesa'
  | 'Investimento';

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD ou ISO
  description: string;
  name: string;
  value: number;
  type: TransactionType;
  category: string;
  payment_method: string;
  receipt_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface FixedExpense {
  id: string;
  description: string;
  value: number;
  status: FixedExpenseStatus;
  month: number; // 1..12
  year: number;
  due_date: number; // 1..31
  payment_method: string | null;
  receipt_url: string | null;
  created_at?: string;
  updated_at?: string;
}

// Marco Zero Contábil (início do fluxo de caixa real da Uai Uniformes)
export const BASE_START_YEAR = 2026;
export const BASE_START_MONTH = 1; // Janeiro
export const BASE_INITIAL_BALANCE = 0;

export const AVAILABLE_YEARS = [2026, 2027, 2028, 2029, 2030];

export const PAYMENT_METHODS = [
  'PIX',
  'Dinheiro',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Transferência Bancária',
  'Boleto',
  'Pix / Banco',
] as const;

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const QUARTER_LABELS: Record<number, { label: string; months: number[] }> = {
  1: { label: '1º Trimestre (Jan - Mar)', months: [1, 2, 3] },
  2: { label: '2º Trimestre (Abr - Jun)', months: [4, 5, 6] },
  3: { label: '3º Trimestre (Jul - Set)', months: [7, 8, 9] },
  4: { label: '4º Trimestre (Out - Dez)', months: [10, 11, 12] },
};

export interface PeriodSummary {
  initialBalance: number;
  income: number;
  outcome: number;
  fixed: number;
  profit: number;
  finalBalance: number;
  byCategory: Record<ManagerialCategory, number>;
}

