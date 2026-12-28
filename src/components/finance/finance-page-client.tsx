'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Home,
  PieChart,
  AlertCircle,
  FileSpreadsheet,
  Paperclip,
  Plus,
  Printer,
  Download,
  Eye,
  Pencil,
  Trash2,
  ArrowUpCircle,
  ArrowDownCircle,
  Wallet,
  CheckCircle2,
  RotateCcw,
  Loader2,
  ExternalLink,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useLoader } from '@/hooks/use-loader';
import { LoaderLink } from '@/components/dashboard/loader-link';
import { useAuth } from '@/components/auth/auth-provider';
import { useCustomers, useOrders, useUsers } from '@/lib/data-store';
import { getSupabaseClient } from '@/lib/supabase/client';
import { resolveMediaUrl } from '@/lib/supabase/storage';
import {
  AVAILABLE_YEARS,
  MONTH_NAMES,
  QUARTER_LABELS,
  type ActiveFilter,
  type FinanceTransaction,
  type FixedExpense,
  type ManagerialCategory,
  type PeriodMode,
} from '@/lib/finance/types';
import {
  computePeriodSummary,
  formatBRL,
  formatDateBR,
  getBrasiliaNow,
  getCategoryStyles,
  getPeriodLabel,
  getPreviousPeriodHint,
  getTargetMonths,
  isStatementFileUrl,
  isTransactionInMonth,
  normalizeTransactionCategory,
  stripAuditTags,
} from '@/lib/finance/utils';
import {
  exportTransactionsToExcel,
  fetchAllFixedExpenses,
  fetchAllTransactions,
  payFixedExpense,
  restoreFixedExpense,
  restoreTransaction,
  softDeleteFixedExpense,
  softDeleteTransactions,
  upsertFixedExpense,
  upsertTransaction,
} from '@/lib/finance/service';
import { TransactionFormDialog } from './transaction-form-dialog';
import {
  FixedExpenseFormDialog,
  PayFixedExpenseDialog,
} from './fixed-expense-dialogs';
import { StatementImporterDialog } from './statement-importer-dialog';
import { InfographicDialog } from './infographic-dialog';

export function FinancePageClient() {
  const router = useRouter();
  const { showLoader } = useLoader();
  const { toast } = useToast();
  const { user, isAdmin } = useAuth();
  const { customers } = useCustomers();
  const { orders } = useOrders();
  const { users } = useUsers();

  const useCloud = Boolean(user && isAdmin);
  const currentUserLabel = user?.email || 'admin@uai.com';

  // Fuso horário de Brasília para mês/ano inicial
  const [nowBR] = React.useState(() => getBrasiliaNow());
  const [periodMode, setPeriodMode] = React.useState<PeriodMode>('mensal');
  const [selectedMonth, setSelectedMonth] = React.useState<number>(nowBR.month);
  const [selectedQuarter, setSelectedQuarter] = React.useState<number>(
    Math.ceil(nowBR.month / 3)
  );
  const [selectedYear, setSelectedYear] = React.useState<number>(
    AVAILABLE_YEARS.includes(nowBR.year) ? nowBR.year : 2026
  );

  const [activeFilter, setActiveFilter] = React.useState<ActiveFilter>('Todos');
  const [transactions, setTransactions] = React.useState<FinanceTransaction[]>([]);
  const [fixedExpenses, setFixedExpenses] = React.useState<FixedExpense[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Seleção em massa
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  // Modais
  const [isTxFormOpen, setIsTxFormOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<FinanceTransaction | null>(null);
  const [viewingTx, setViewingTx] = React.useState<FinanceTransaction | null>(null);
  const [viewingReceiptUrl, setViewingReceiptUrl] = React.useState<string | null>(null);

  const [isFixedFormOpen, setIsFixedFormOpen] = React.useState(false);
  const [editingFixed, setEditingFixed] = React.useState<FixedExpense | null>(null);
  const [payingFixed, setPayingFixed] = React.useState<FixedExpense | null>(null);

  const [isImporterOpen, setIsImporterOpen] = React.useState(false);
  const [isInfographicOpen, setIsInfographicOpen] = React.useState(false);
  const [isPendingsOpen, setIsPendingsOpen] = React.useState(false);
  const [isStatementsOpen, setIsStatementsOpen] = React.useState(false);
  const [isTrashOpen, setIsTrashOpen] = React.useState(false);

  // Exclusão segura (soft-delete com motivo obrigatório)
  const [deleteTarget, setDeleteTarget] = React.useState<
    | { kind: 'transactions'; items: FinanceTransaction[] }
    | { kind: 'fixed'; item: FixedExpense }
    | null
  >(null);
  const [deleteReason, setDeleteReason] = React.useState('');
  const [deleting, setDeleting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    const [txRes, fxRes] = await Promise.all([
      fetchAllTransactions(useCloud),
      fetchAllFixedExpenses(useCloud),
    ]);
    if (txRes.error) {
      toast({
        title: 'Aviso ao carregar transações',
        description: txRes.error,
        variant: 'destructive',
      });
    }
    if (fxRes.error) {
      toast({
        title: 'Aviso ao carregar despesas fixas',
        description: fxRes.error,
        variant: 'destructive',
      });
    }
    setTransactions(txRes.data);
    setFixedExpenses(fxRes.data);
    setLoading(false);
  }, [useCloud, toast]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Realtime Supabase
  React.useEffect(() => {
    if (!useCloud) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const channel = supabase
      .channel('uai-finance-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fixed_expenses' }, () => {
        void loadData();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [useCloud, loadData]);

  // Limpa checkboxes ao trocar período ou filtro
  React.useEffect(() => {
    setSelectedIds(new Set());
  }, [periodMode, selectedMonth, selectedQuarter, selectedYear, activeFilter]);

  // Resolve URL de comprovante ao abrir visualização
  React.useEffect(() => {
    let active = true;
    if (!viewingTx?.receipt_url) {
      setViewingReceiptUrl(null);
      return;
    }
    void resolveMediaUrl(viewingTx.receipt_url).then((url) => {
      if (active) setViewingReceiptUrl(url);
    });
    return () => {
      active = false;
    };
  }, [viewingTx]);

  const targetMonths = React.useMemo(
    () => getTargetMonths(periodMode, selectedMonth, selectedQuarter),
    [periodMode, selectedMonth, selectedQuarter]
  );

  const periodLabel = React.useMemo(
    () => getPeriodLabel(periodMode, selectedYear, selectedMonth, selectedQuarter),
    [periodMode, selectedYear, selectedMonth, selectedQuarter]
  );

  const summary = React.useMemo(
    () => computePeriodSummary(transactions, fixedExpenses, selectedYear, targetMonths),
    [transactions, fixedExpenses, selectedYear, targetMonths]
  );

  const periodTransactions = React.useMemo(
    () =>
      transactions
        .filter((t) => t.type !== 'Apagado')
        .filter((t) => targetMonths.some((tm) => isTransactionInMonth(t, selectedYear, tm)))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, selectedYear, targetMonths]
  );

  const filteredTransactions = React.useMemo(() => {
    return periodTransactions.filter((t) => {
      if (activeFilter === 'Todos') return true;
      if (activeFilter === 'Entradas') return t.type === 'Entrada';
      if (activeFilter === 'Saídas') return t.type === 'Saída';
      if (['Receita', 'Custo', 'Despesa', 'Investimento'].includes(activeFilter)) {
        return normalizeTransactionCategory(t.category, t.type) === activeFilter;
      }
      return true;
    });
  }, [periodTransactions, activeFilter]);

  const periodFixedExpenses = React.useMemo(
    () =>
      fixedExpenses
        .filter((f) => f.status !== 'Apagado')
        .filter((f) => f.year === selectedYear && targetMonths.includes(f.month))
        .sort((a, b) => a.month - b.month || a.due_date - b.due_date),
    [fixedExpenses, selectedYear, targetMonths]
  );

  // Extratos anexados no período
  const statementAttachments = React.useMemo(() => {
    const urls = new Set<string>();
    for (const t of periodTransactions) {
      if (isStatementFileUrl(t.receipt_url)) urls.add(t.receipt_url!);
    }
    return Array.from(urls);
  }, [periodTransactions]);

  // Pendências de recebimento de pedidos da Uai Uniformes
  const pendingOrders = React.useMemo(() => {
    return orders
      .filter((o) => o.stage !== 'Cancelado' && o.stage !== 'Deletado')
      .map((o) => {
        const paid = (Number(o.amountPaid) || 0) + (Number(o.remainingAmountPaid) || 0);
        const remaining = Math.max(0, (Number(o.value) || 0) - paid);
        return { order: o, paid, remaining };
      })
      .filter((x) => x.remaining > 0.01);
  }, [orders]);

  // Lixeira (soft-deleted)
  const deletedTransactions = React.useMemo(
    () => transactions.filter((t) => t.type === 'Apagado'),
    [transactions]
  );
  const deletedFixed = React.useMemo(
    () => fixedExpenses.filter((f) => f.status === 'Apagado'),
    [fixedExpenses]
  );

  const toggleCategoryPill = (cat: ManagerialCategory) => {
    setActiveFilter((prev) => (prev === cat ? 'Todos' : cat));
  };

  const handleSaveTransaction = async (
    payload: Omit<FinanceTransaction, 'id'> & { id?: string }
  ) => {
    const res = await upsertTransaction(payload, useCloud);
    if (res.error) {
      toast({
        title: 'Erro ao salvar transação',
        description: res.error,
        variant: 'destructive',
      });
      return;
    }
    toast({
      title: payload.id ? 'Transação atualizada!' : 'Transação registrada!',
      description: `${payload.description} (${formatBRL(payload.value)})`,
    });
    await loadData();
  };

  const handleSaveFixed = async (
    payload: Omit<FixedExpense, 'id'> & { id?: string }
  ) => {
    const res = await upsertFixedExpense(payload, useCloud);
    if (res.error) {
      toast({
        title: 'Erro ao salvar despesa fixa',
        description: res.error,
        variant: 'destructive',
      });
      return;
    }
    toast({ title: payload.id ? 'Despesa fixa atualizada!' : 'Despesa fixa cadastrada!' });
    await loadData();
  };

  const handlePayFixed = async (params: {
    expense: FixedExpense;
    paidValue: number;
    paidDate: string;
    paymentMethod: string;
    receiptUrl: string | null;
  }) => {
    const res = await payFixedExpense({ ...params, useCloud });
    if (!res.ok) {
      toast({
        title: 'Erro ao dar baixa',
        description: res.error || 'Tente novamente.',
        variant: 'destructive',
      });
      return;
    }
    toast({
      title: 'Pagamento confirmado!',
      description: `${params.expense.description} baixada e lançada como Saída no fluxo de caixa.`,
    });
    await loadData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !deleteReason.trim()) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'transactions') {
        const res = await softDeleteTransactions(
          deleteTarget.items,
          deleteReason,
          currentUserLabel,
          useCloud
        );
        if (!res.ok) {
          toast({ title: 'Erro ao excluir', description: res.error || '', variant: 'destructive' });
          return;
        }
        toast({
          title: `${deleteTarget.items.length} transação(ões) movida(s) para a Lixeira`,
        });
        setSelectedIds(new Set());
      } else {
        const res = await softDeleteFixedExpense(
          deleteTarget.item,
          deleteReason,
          currentUserLabel,
          useCloud
        );
        if (!res.ok) {
          toast({ title: 'Erro ao excluir', description: res.error || '', variant: 'destructive' });
          return;
        }
        toast({ title: 'Despesa fixa movida para a Lixeira' });
      }
      setDeleteTarget(null);
      setDeleteReason('');
      await loadData();
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenExternalUrl = async (rawUrl: string) => {
    const resolved = await resolveMediaUrl(rawUrl);
    if (resolved) window.open(resolved, '_blank', 'noopener,noreferrer');
  };

  const allFilteredSelected =
    filteredTransactions.length > 0 &&
    filteredTransactions.every((t) => selectedIds.has(t.id));

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredTransactions.map((t) => t.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const collaborators = React.useMemo(
    () => users.map((u) => u.name).filter(Boolean),
    [users]
  );

  return (
    <div className="space-y-5">
      {/* A. Cabeçalho e Barra de Ações */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <Button
              onClick={() => {
                showLoader();
                router.back();
              }}
              variant="outline"
              size="icon"
              className="h-8 w-8"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <LoaderLink href="/dashboard">
              <Button variant="outline" size="icon" className="h-8 w-8">
                <Home className="h-4 w-4" />
              </Button>
            </LoaderLink>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-headline text-slate-900 dark:text-white">
              Financeiro
            </h1>
            <p className="text-sm text-muted-foreground">
              Controle completo do fluxo de caixa da Uai Uniformes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            title="Infográfico Gerencial"
            onClick={() => setIsInfographicOpen(true)}
          >
            <PieChart className="h-4 w-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            className="relative"
            title="Pendências de Recebimento"
            onClick={() => setIsPendingsOpen(true)}
          >
            <AlertCircle className="h-4 w-4 text-amber-600" />
            {pendingOrders.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {pendingOrders.length}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            size="icon"
            className="relative"
            title="Lixeira (Exclusões Seguras)"
            onClick={() => setIsTrashOpen(true)}
          >
            <Trash2 className="h-4 w-4 text-muted-foreground" />
            {deletedTransactions.length + deletedFixed.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-700 px-1 text-[10px] font-bold text-white">
                {deletedTransactions.length + deletedFixed.length}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={() => setIsImporterOpen(true)}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
          >
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar Extrato
          </Button>

          {statementAttachments.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setIsStatementsOpen(true)}
            >
              <Paperclip className="mr-2 h-4 w-4 text-emerald-600" />
              Anexo do Extrato
            </Button>
          )}

          {activeFilter === 'Despesas Fixas' && (
            <Button
              variant="secondary"
              onClick={() => {
                setEditingFixed(null);
                setIsFixedFormOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nova Despesa Fixa
            </Button>
          )}

          <Button
            onClick={() => {
              setEditingTx(null);
              setIsTxFormOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova Transação
          </Button>
        </div>
      </div>

      {/* B. 5 Cards de Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <Card className="border-sky-200 bg-sky-50/50 dark:bg-sky-950/20 dark:border-sky-900">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-sky-700 dark:text-sky-300">
              <span>Saldo Inicial</span>
              <Wallet className="h-4 w-4" />
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-sky-700 dark:text-sky-300 mt-2">
              {formatBRL(summary.initialBalance)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {getPreviousPeriodHint(periodMode)}
            </p>
          </CardContent>
        </Card>

        <Card
          onClick={() => setActiveFilter((p) => (p === 'Entradas' ? 'Todos' : 'Entradas'))}
          className={`cursor-pointer transition hover:shadow-md ${
            activeFilter === 'Entradas'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-emerald-200/80'
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
              <span>Entradas</span>
              <ArrowUpCircle className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 mt-2">
              {formatBRL(summary.income)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Recebimentos</p>
          </CardContent>
        </Card>

        <Card
          onClick={() => setActiveFilter((p) => (p === 'Saídas' ? 'Todos' : 'Saídas'))}
          className={`cursor-pointer transition hover:shadow-md ${
            activeFilter === 'Saídas'
              ? 'border-red-500 ring-2 ring-red-500/20'
              : 'border-red-200/80'
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-red-700">
              <span>Saídas</span>
              <ArrowDownCircle className="h-4 w-4 text-red-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-red-600 mt-2">
              {formatBRL(summary.outcome)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Pagamentos feitos</p>
          </CardContent>
        </Card>

        <Card
          onClick={() =>
            setActiveFilter((p) => (p === 'Despesas Fixas' ? 'Todos' : 'Despesas Fixas'))
          }
          className={`cursor-pointer transition hover:shadow-md ${
            activeFilter === 'Despesas Fixas'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-amber-200/80'
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
              <span>Despesas Fixas</span>
              <span className="h-4 w-4 rounded-full border-2 border-amber-500 inline-block" />
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2">
              {formatBRL(summary.fixed)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">Pendentes do período</p>
          </CardContent>
        </Card>

        <Card
          className={`col-span-2 md:col-span-1 border-2 ${
            summary.finalBalance >= 0
              ? 'border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20'
              : 'border-red-400 bg-red-50/40 dark:bg-red-950/20'
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Saldo Final</span>
              <span className={summary.finalBalance >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                $
              </span>
            </div>
            <p
              className={`text-xl sm:text-2xl font-bold font-mono mt-2 ${
                summary.finalBalance >= 0 ? 'text-emerald-600' : 'text-red-600'
              }`}
            >
              {formatBRL(summary.finalBalance)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono">
              Líquido: {formatBRL(summary.profit)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* C. Barra de Filtros Gerenciais (pílulas horizontais) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
        <Button
          size="sm"
          variant={activeFilter === 'Todos' ? 'default' : 'outline'}
          onClick={() => setActiveFilter('Todos')}
          className="rounded-full h-8 text-xs shrink-0"
        >
          Todos
        </Button>

        {(
          [
            { key: 'Receita', label: 'Receitas' },
            { key: 'Custo', label: 'Custos' },
            { key: 'Despesa', label: 'Despesas' },
            { key: 'Investimento', label: 'Investimentos' },
          ] as { key: ManagerialCategory; label: string }[]
        ).map((pill) => {
          const st = getCategoryStyles(pill.key);
          const isActive = activeFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => toggleCategoryPill(pill.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 h-8 text-xs font-semibold shrink-0 transition cursor-pointer ${
                isActive
                  ? 'ring-2 ring-offset-1 ring-slate-400 ' + st.badge
                  : st.badge + ' opacity-90 hover:opacity-100'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${st.dot}`} />
              <span>{pill.label}:</span>
              <span className="font-mono">{formatBRL(summary.byCategory[pill.key])}</span>
            </button>
          );
        })}
      </div>

      {/* D. Card da Tabela Principal */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg font-bold">
                {activeFilter === 'Despesas Fixas' ? 'Despesas Fixas' : 'Transações'}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Período: {periodLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              {/* Seletor Mensal | Trimestral | Anual */}
              <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                {(['mensal', 'trimestral', 'anual'] as PeriodMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPeriodMode(mode)}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition cursor-pointer ${
                      periodMode === mode
                        ? 'bg-background shadow-xs text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {periodMode === 'mensal' && (
                <Select
                  value={String(selectedMonth)}
                  onValueChange={(v) => setSelectedMonth(Number(v))}
                >
                  <SelectTrigger className="h-8 w-[135px] text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.map((mn, i) => (
                      <SelectItem key={mn} value={String(i + 1)}>
                        {mn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {periodMode === 'trimestral' && (
                <Select
                  value={String(selectedQuarter)}
                  onValueChange={(v) => setSelectedQuarter(Number(v))}
                >
                  <SelectTrigger className="h-8 w-[180px] text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4].map((q) => (
                      <SelectItem key={q} value={String(q)}>
                        {QUARTER_LABELS[q].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select
                value={String(selectedYear)}
                onValueChange={(v) => setSelectedYear(Number(v))}
              >
                <SelectTrigger className="h-8 w-[90px] text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_YEARS.map((yr) => (
                    <SelectItem key={yr} value={String(yr)}>
                      {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs text-emerald-700 border-emerald-300"
                onClick={() => exportTransactionsToExcel(filteredTransactions, periodLabel)}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Exportar Excel
              </Button>

              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                title="Imprimir"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {/* Barra de Exclusão em Massa */}
          {activeFilter !== 'Despesas Fixas' && selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm no-print">
              <span className="font-semibold text-red-700 dark:text-red-300">
                {selectedIds.size} selecionada(s)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Desmarcar todas
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-8 text-xs"
                  onClick={() => {
                    const items = filteredTransactions.filter((t) => selectedIds.has(t.id));
                    setDeleteReason('');
                    setDeleteTarget({ kind: 'transactions', items });
                  }}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Excluir selecionadas ({selectedIds.size})
                </Button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
              Carregando dados financeiros...
            </div>
          ) : activeFilter === 'Despesas Fixas' ? (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Despesa</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right no-print">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {periodFixedExpenses.length > 0 ? (
                    periodFixedExpenses.map((fx) => (
                      <TableRow key={fx.id}>
                        <TableCell className="font-medium">{fx.description}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {String(fx.due_date).padStart(2, '0')}/{String(fx.month).padStart(2, '0')}/{fx.year}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              fx.status === 'Pago'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-500 text-white'
                            }
                          >
                            {fx.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold">
                          {formatBRL(fx.value)}
                        </TableCell>
                        <TableCell className="text-right no-print">
                          <div className="flex items-center justify-end gap-1">
                            {fx.status === 'Pendente' && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs text-emerald-700 border-emerald-300"
                                onClick={() => setPayingFixed(fx)}
                              >
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                Dar Baixa
                              </Button>
                            )}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingFixed(fx);
                                setIsFixedFormOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => {
                                setDeleteReason('');
                                setDeleteTarget({ kind: 'fixed', item: fx });
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        Nenhuma despesa fixa cadastrada neste período.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 no-print">
                      <Checkbox
                        checked={allFilteredSelected}
                        onCheckedChange={(c) => toggleSelectAll(Boolean(c))}
                      />
                    </TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right no-print">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.length > 0 ? (
                    filteredTransactions.map((tx) => {
                      const cat = normalizeTransactionCategory(tx.category, tx.type);
                      const st = getCategoryStyles(cat);
                      const isEntrada = tx.type === 'Entrada';
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="no-print">
                            <Checkbox
                              checked={selectedIds.has(tx.id)}
                              onCheckedChange={(c) => toggleSelectOne(tx.id, Boolean(c))}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {formatDateBR(tx.date)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-start gap-2">
                              {isEntrada ? (
                                <ArrowUpCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                              ) : (
                                <ArrowDownCircle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-sm uppercase">
                                    {tx.description}
                                  </span>
                                  <Badge variant="outline" className={`text-[10px] py-0 h-5 ${st.badge}`}>
                                    {cat}
                                  </Badge>
                                </div>
                                {tx.name && (
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    {tx.name}
                                  </p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold whitespace-nowrap">
                            {formatBRL(tx.value)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={
                                isEntrada
                                  ? 'bg-emerald-500 hover:bg-emerald-500 text-white'
                                  : 'bg-red-500 hover:bg-red-500 text-white'
                              }
                            >
                              {tx.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right no-print">
                            <div className="flex items-center justify-end gap-0.5">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                title="Visualizar"
                                onClick={() => setViewingTx(tx)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                title="Editar"
                                onClick={() => {
                                  setEditingTx(tx);
                                  setIsTxFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                title="Excluir"
                                onClick={() => {
                                  setDeleteReason('');
                                  setDeleteTarget({ kind: 'transactions', items: [tx] });
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        Nenhuma transação encontrada para este período/filtro.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modais */}
      <TransactionFormDialog
        open={isTxFormOpen}
        onOpenChange={setIsTxFormOpen}
        editing={editingTx}
        customers={customers}
        useCloud={useCloud}
        onSave={handleSaveTransaction}
      />

      <FixedExpenseFormDialog
        open={isFixedFormOpen}
        onOpenChange={setIsFixedFormOpen}
        editing={editingFixed}
        defaultMonth={selectedMonth}
        defaultYear={selectedYear}
        onSave={handleSaveFixed}
      />

      <PayFixedExpenseDialog
        expense={payingFixed}
        onOpenChange={(o) => !o && setPayingFixed(null)}
        useCloud={useCloud}
        onConfirm={handlePayFixed}
      />

      <StatementImporterDialog
        open={isImporterOpen}
        onOpenChange={setIsImporterOpen}
        existingTransactions={transactions}
        fixedExpenses={fixedExpenses}
        collaborators={collaborators}
        useCloud={useCloud}
        onImported={loadData}
      />

      <InfographicDialog
        open={isInfographicOpen}
        onOpenChange={setIsInfographicOpen}
        summary={summary}
        periodLabel={periodLabel}
      />

      {/* Modal Visualizar Transação */}
      <Dialog open={Boolean(viewingTx)} onOpenChange={(o) => !o && setViewingTx(null)}>
        <DialogContent className="max-w-md">
          {viewingTx && (
            <>
              <DialogHeader>
                <DialogTitle>{viewingTx.description}</DialogTitle>
                <DialogDescription>
                  {formatDateBR(viewingTx.date)} • {viewingTx.payment_method}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm py-2">
                <div className="grid grid-cols-2 gap-2 rounded-lg border p-3 bg-muted/20">
                  <div>
                    <p className="text-xs text-muted-foreground">Valor</p>
                    <p className="font-mono font-bold text-lg">{formatBRL(viewingTx.value)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Tipo / Categoria</p>
                    <p className="font-semibold">
                      {viewingTx.type} • {normalizeTransactionCategory(viewingTx.category, viewingTx.type)}
                    </p>
                  </div>
                </div>
                {viewingTx.name && (
                  <div>
                    <p className="text-xs text-muted-foreground">Origem / Favorecido</p>
                    <p className="font-medium">{viewingTx.name}</p>
                  </div>
                )}
                {viewingReceiptUrl && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => window.open(viewingReceiptUrl, '_blank', 'noopener,noreferrer')}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Abrir Comprovante / Extrato
                  </Button>
                )}
              </div>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setViewingTx(null)}>
                  Fechar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Exclusão Segura (Soft-Delete com motivo obrigatório) */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão Segura</DialogTitle>
            <DialogDescription>
              {deleteTarget?.kind === 'transactions'
                ? `${deleteTarget.items.length} transação(ões) será(ão) movida(s) para a Lixeira com auditoria.`
                : `A despesa fixa "${deleteTarget?.item.description}" será movida para a Lixeira.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="delete-reason">Motivo da exclusão (obrigatório)</Label>
            <Input
              id="delete-reason"
              placeholder="Ex.: Lançamento duplicado, erro de digitação..."
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={!deleteReason.trim() || deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Mover para Lixeira
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Pendências de Recebimento (Pedidos com saldo em aberto) */}
      <Dialog open={isPendingsOpen} onOpenChange={setIsPendingsOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pendências de Recebimento</DialogTitle>
            <DialogDescription>
              Pedidos da Uai Uniformes com saldo restante a receber.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {pendingOrders.length > 0 ? (
              pendingOrders.map(({ order, paid, remaining }) => (
                <div
                  key={order.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <div>
                    <p className="font-semibold text-sm">
                      {order.id} — {order.customerName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Total: {formatBRL(order.value)} • Pago: {formatBRL(paid)}
                    </p>
                  </div>
                  <Badge variant="destructive" className="font-mono w-fit">
                    Falta {formatBRL(remaining)}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-6">
                Nenhum pedido com saldo pendente.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Anexos de Extratos do Período */}
      <Dialog open={isStatementsOpen} onOpenChange={setIsStatementsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Anexos de Extrato ({periodLabel})</DialogTitle>
            <DialogDescription>
              Arquivos originais importados neste período.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {statementAttachments.map((url, idx) => (
              <Button
                key={url}
                variant="outline"
                className="w-full justify-between"
                onClick={() => void handleOpenExternalUrl(url)}
              >
                <span className="flex items-center gap-2 truncate">
                  <Paperclip className="h-4 w-4 shrink-0" />
                  Extrato #{idx + 1}
                </span>
                <ExternalLink className="h-4 w-4 shrink-0" />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Lixeira (Restauração) */}
      <Dialog open={isTrashOpen} onOpenChange={setIsTrashOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Lixeira Financeira (Auditoria)</DialogTitle>
            <DialogDescription>
              Registros excluídos por soft-delete. Você pode restaurar a qualquer momento.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {deletedTransactions.length === 0 && deletedFixed.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-6">
                A lixeira está vazia.
              </p>
            )}
            {deletedTransactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-2 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{stripAuditTags(tx.description)}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {formatDateBR(tx.date)} • {formatBRL(tx.value)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await restoreTransaction(tx, useCloud);
                    toast({ title: 'Transação restaurada!' });
                    await loadData();
                  }}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Restaurar
                </Button>
              </div>
            ))}
            {deletedFixed.map((fx) => (
              <div key={fx.id} className="flex items-center justify-between gap-2 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{stripAuditTags(fx.description)}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Despesa Fixa {fx.month}/{fx.year} • {formatBRL(fx.value)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await restoreFixedExpense(fx, useCloud);
                    toast({ title: 'Despesa fixa restaurada!' });
                    await loadData();
                  }}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Restaurar
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

