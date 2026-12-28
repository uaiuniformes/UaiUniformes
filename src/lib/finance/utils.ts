import {
  BASE_INITIAL_BALANCE,
  BASE_START_MONTH,
  BASE_START_YEAR,
  MONTH_NAMES,
  QUARTER_LABELS,
  type FinanceTransaction,
  type FixedExpense,
  type ManagerialCategory,
  type PeriodMode,
  type PeriodSummary,
} from './types';

/**
 * Retorna ano e mês atuais no fuso horário de Brasília (America/Sao_Paulo).
 */
export function getBrasiliaNow(): { year: number; month: number; day: number; ymd: string } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const ymd = formatter.format(new Date()); // YYYY-MM-DD
  const [y, m, d] = ymd.split('-').map(Number);
  return { year: y, month: m, day: d, ymd };
}

/**
 * Extrai estritamente YYYY-MM-DD sem bug de fuso horário.
 */
export function normalizeDateYMD(dateStr?: string | null): string {
  if (!dateStr) return '';
  const raw = String(dateStr).trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const brMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return raw.slice(0, 10);
}

export function formatDateBR(dateStr?: string | null): string {
  const ymd = normalizeDateYMD(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return dateStr || '—';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function maskDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parseDateBRToYMD(br: string): string | null {
  const match = br.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatBRL(value: number): string {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Normaliza qualquer categoria (inclusive legadas) nas 4 Categorias Gerenciais oficiais.
 */
export function normalizeTransactionCategory(
  rawCategory?: string | null,
  type?: string | null
): ManagerialCategory {
  const cat = String(rawCategory || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (cat === 'RECEITA' || cat === 'ALUNO' || cat === 'CLIENTE' || cat === 'ENTRADA') {
    return 'Receita';
  }
  if (cat === 'CUSTO' || cat === 'CUSTOS') {
    return 'Custo';
  }
  if (cat === 'INVESTIMENTO' || cat === 'INVESTIMENTOS') {
    return 'Investimento';
  }
  if (
    cat === 'DESPESA' ||
    cat === 'DESPESAS' ||
    cat === 'GASTO' ||
    cat === 'GASTOS' ||
    cat === 'DESPESA FIXA' ||
    cat === 'FORNECEDOR' ||
    cat === 'SAIDA'
  ) {
    return 'Despesa';
  }

  return type === 'Entrada' ? 'Receita' : 'Despesa';
}

export function getCategoryStyles(category: ManagerialCategory) {
  switch (category) {
    case 'Receita':
      return {
        dot: 'bg-emerald-500',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
        hex: '#10b981',
        text: 'text-emerald-600',
      };
    case 'Custo':
      return {
        dot: 'bg-orange-500',
        badge: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
        hex: '#f97316',
        text: 'text-orange-600',
      };
    case 'Despesa':
      return {
        dot: 'bg-amber-500',
        badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
        hex: '#eab308',
        text: 'text-amber-600',
      };
    case 'Investimento':
      return {
        dot: 'bg-cyan-500',
        badge: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
        hex: '#06b6d4',
        text: 'text-cyan-600',
      };
  }
}

export function getTargetMonths(mode: PeriodMode, month: number, quarter: number): number[] {
  if (mode === 'mensal') return [month];
  if (mode === 'trimestral') return QUARTER_LABELS[quarter]?.months || [1, 2, 3];
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
}

export function getPeriodLabel(mode: PeriodMode, year: number, month: number, quarter: number): string {
  if (mode === 'mensal') return `${MONTH_NAMES[month - 1]} de ${year}`;
  if (mode === 'trimestral') return `${QUARTER_LABELS[quarter]?.label || '1º Trimestre'} de ${year}`;
  return `Ano Completo de ${year}`;
}

export function getPreviousPeriodHint(mode: PeriodMode): string {
  if (mode === 'mensal') return 'Do mês anterior';
  if (mode === 'trimestral') return 'Do trimestre anterior';
  return 'Do ano anterior';
}

export function isTransactionInMonth(tx: FinanceTransaction, year: number, month: number): boolean {
  const ymd = normalizeDateYMD(tx.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const ty = Number(ymd.slice(0, 4));
  const tm = Number(ymd.slice(5, 7));
  return ty === year && tm === month;
}

/**
 * Cálculo cumulativo do Saldo Inicial a partir do Marco Zero Contábil.
 */
export function computePeriodSummary(
  transactions: FinanceTransaction[],
  fixedExpenses: FixedExpense[],
  targetYear: number,
  targetMonths: number[]
): PeriodSummary {
  const activeTx = transactions.filter((t) => t.type !== 'Apagado');
  const activeFixed = fixedExpenses.filter((f) => f.status !== 'Apagado');

  const firstMonth = Math.min(...targetMonths);
  let runningBalance = BASE_INITIAL_BALANCE;

  // Itera mês a mês desde (BASE_START_YEAR, BASE_START_MONTH) até o mês anterior ao início do período
  let y = BASE_START_YEAR;
  let m = BASE_START_MONTH;
  while (y < targetYear || (y === targetYear && m < firstMonth)) {
    const mIncome = activeTx
      .filter((t) => t.type === 'Entrada' && isTransactionInMonth(t, y, m))
      .reduce((sum, t) => sum + (Number(t.value) || 0), 0);
    const mOutcome = activeTx
      .filter((t) => t.type === 'Saída' && isTransactionInMonth(t, y, m))
      .reduce((sum, t) => sum + (Number(t.value) || 0), 0);
    const mPendingFixed = activeFixed
      .filter((f) => f.status === 'Pendente' && f.year === y && f.month === m)
      .reduce((sum, f) => sum + (Number(f.value) || 0), 0);

    runningBalance += mIncome - mOutcome - mPendingFixed;

    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }

  const periodTx = activeTx.filter((t) =>
    targetMonths.some((tm) => isTransactionInMonth(t, targetYear, tm))
  );
  const periodPendingFixed = activeFixed.filter(
    (f) => f.status === 'Pendente' && f.year === targetYear && targetMonths.includes(f.month)
  );

  const income = periodTx
    .filter((t) => t.type === 'Entrada')
    .reduce((sum, t) => sum + (Number(t.value) || 0), 0);
  const outcome = periodTx
    .filter((t) => t.type === 'Saída')
    .reduce((sum, t) => sum + (Number(t.value) || 0), 0);
  const fixed = periodPendingFixed.reduce((sum, f) => sum + (Number(f.value) || 0), 0);

  const byCategory: Record<ManagerialCategory, number> = {
    Receita: 0,
    Custo: 0,
    Despesa: 0,
    Investimento: 0,
  };

  for (const t of periodTx) {
    const cat = normalizeTransactionCategory(t.category, t.type);
    byCategory[cat] += Number(t.value) || 0;
  }

  const profit = income - outcome - fixed;
  const finalBalance = runningBalance + profit;

  return {
    initialBalance: runningBalance,
    income,
    outcome,
    fixed,
    profit,
    finalBalance,
    byCategory,
  };
}

export function isStatementFileUrl(url?: string | null): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('/extratos/') ||
    /\.(xlsx|xls|csv|ofx|xml)($|\?)/.test(lower)
  );
}

export function classifyBankStatementRow(
  description: string,
  name: string,
  type: 'Entrada' | 'Saída',
  collaborators: string[] = []
): ManagerialCategory {
  if (type === 'Entrada') return 'Receita';

  const haystack = `${description} ${name}`
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Investimentos
  if (
    /APLICACAO|RESGATE|INVEST|POUPANCA|CDB|REFORMA|EQUIPAMENTO|MAQUINA|COMPUTADOR|NOTEBOOK|MOVEIS|PATRIMONIO/.test(
      haystack
    )
  ) {
    return 'Investimento';
  }

  // Custos (equipe, pró-labore, salários, produção direta)
  const normCollabs = collaborators
    .map((c) => c.trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .filter((c) => c.length >= 3);

  if (
    /SALARIO|FOLHA|PRO-LABORE|PROLABORE|DECIMO|13|FERIAS|FGTS|INSS|COSTUREIRA|CORTADEIRA|CORTE|ESTAMPA|DTF|SILK|TECIDO|MALHA|AVIAMENTO|BORDADO|FACCAO|COMISSAO/.test(
      haystack
    ) ||
    normCollabs.some((c) => haystack.includes(c))
  ) {
    return 'Custo';
  }

  return 'Despesa';
}

export function buildAuditDeleteTag(params: {
  origType: string;
  reason: string;
  userEmail: string;
}): string {
  const dateStr = getBrasiliaNow().ymd.split('-').reverse().join('/');
  return ` [ORIG_TYPE:${params.origType}] [EXCLUIDO: ${params.reason.trim()} | por: ${params.userEmail} | em: ${dateStr}]`;
}

export function extractOrigTypeFromAudit(text: string): string | null {
  const match = text.match(/\[ORIG_TYPE:([^\]]+)\]/);
  return match ? match[1] : null;
}

export function stripAuditTags(text: string): string {
  return (text || '')
    .replace(/\s*\[ORIG_TYPE:[^\]]+\]/g, '')
    .replace(/\s*\[EXCLUIDO:[^\]]+\]/g, '')
    .trim();
}

