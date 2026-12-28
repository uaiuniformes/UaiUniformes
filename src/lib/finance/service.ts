'use client';

import * as XLSX from 'xlsx';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ERP_MEDIA_BUCKET, isSupabaseMediaRef } from '@/lib/supabase/storage';
import {
  buildAuditDeleteTag,
  extractOrigTypeFromAudit,
  formatDateBR,
  normalizeDateYMD,
  normalizeTransactionCategory,
  stripAuditTags,
} from './utils';
import type { FinanceTransaction, FixedExpense, FixedExpenseStatus, TransactionType } from './types';

const LOCAL_TX_KEY = 'uai_finance_transactions_v1';
const LOCAL_FX_KEY = 'uai_finance_fixed_expenses_v1';

const PAGE_SIZE = 1000;

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[Finance Local] Falha ao salvar ${key}:`, err);
  }
}

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 90);
}

/**
 * Faz upload de comprovante ou extrato para o Storage (bucket privado `erp-media`).
 * Em modo local, converte para Data URL leve (ou retorna nome).
 */
export async function uploadFinanceFile(
  file: File,
  folder: 'comprovantes' | 'extratos',
  useCloud: boolean
): Promise<string | null> {
  if (useCloud && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      const safeName = sanitizeFileName(file.name);
      const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
      const { error } = await supabase.storage.from(ERP_MEDIA_BUCKET).upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });
      if (!error) {
        return `supabase://${ERP_MEDIA_BUCKET}/${path}`;
      }
      console.warn('[Finance Storage] Falha no upload Supabase:', error.message);
    }
  }

  // Fallback local: guarda data URL se arquivo pequeno (< 800KB)
  if (file.size <= 800 * 1024) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }
  return null;
}

/**
 * Busca PAGINADA obrigatória em `transactions` (.range(from, from + 999))
 * para nunca sofrer corte de 1.000 linhas do PostgREST/Supabase.
 */
export async function fetchAllTransactions(useCloud: boolean): Promise<{
  data: FinanceTransaction[];
  error: string | null;
}> {
  if (!useCloud || !isSupabaseConfigured()) {
    return { data: readLocal<FinanceTransaction[]>(LOCAL_TX_KEY, []), error: null };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal<FinanceTransaction[]>(LOCAL_TX_KEY, []), error: null };
  }

  const all: FinanceTransaction[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('date', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return {
        data: readLocal<FinanceTransaction[]>(LOCAL_TX_KEY, []),
        error: error.message,
      };
    }

    const batch = (data || []) as FinanceTransaction[];
    all.push(
      ...batch.map((t) => ({
        ...t,
        date: normalizeDateYMD(t.date),
        value: Number(t.value) || 0,
      }))
    );

    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  writeLocal(LOCAL_TX_KEY, all);
  return { data: all, error: null };
}

export async function fetchAllFixedExpenses(useCloud: boolean): Promise<{
  data: FixedExpense[];
  error: string | null;
}> {
  if (!useCloud || !isSupabaseConfigured()) {
    return { data: readLocal<FixedExpense[]>(LOCAL_FX_KEY, []), error: null };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal<FixedExpense[]>(LOCAL_FX_KEY, []), error: null };
  }

  const all: FixedExpense[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('fixed_expenses')
      .select('*')
      .order('year', { ascending: false })
      .order('month', { ascending: false })
      .order('due_date', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return {
        data: readLocal<FixedExpense[]>(LOCAL_FX_KEY, []),
        error: error.message,
      };
    }

    const batch = (data || []) as FixedExpense[];
    all.push(...batch.map((f) => ({ ...f, value: Number(f.value) || 0 })));
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  writeLocal(LOCAL_FX_KEY, all);
  return { data: all, error: null };
}

export async function upsertTransaction(
  payload: Omit<FinanceTransaction, 'id'> & { id?: string },
  useCloud: boolean
): Promise<{ data: FinanceTransaction | null; error: string | null }> {
  const normalized: Omit<FinanceTransaction, 'id'> & { id?: string } = {
    ...payload,
    date: normalizeDateYMD(payload.date),
    value: Math.abs(Number(payload.value) || 0),
    category: normalizeTransactionCategory(payload.category, payload.type),
  };

  if (useCloud && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      const dbPayload = {
        ...(normalized.id ? { id: normalized.id } : {}),
        date: normalized.date,
        description: normalized.description,
        name: normalized.name,
        value: normalized.value,
        type: normalized.type,
        category: normalized.category,
        payment_method: normalized.payment_method,
        receipt_url: normalized.receipt_url ?? null,
      };
      const query = normalized.id
        ? supabase.from('transactions').update(dbPayload).eq('id', normalized.id).select().single()
        : supabase.from('transactions').insert(dbPayload).select().single();

      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: data as FinanceTransaction, error: null };
    }
  }

  // Fallback local
  const list = readLocal<FinanceTransaction[]>(LOCAL_TX_KEY, []);
  const row: FinanceTransaction = {
    id: normalized.id || crypto.randomUUID(),
    date: normalized.date,
    description: normalized.description,
    name: normalized.name,
    value: normalized.value,
    type: normalized.type,
    category: normalized.category,
    payment_method: normalized.payment_method,
    receipt_url: normalized.receipt_url ?? null,
    created_at: new Date().toISOString(),
  };
  const idx = list.findIndex((t) => t.id === row.id);
  if (idx !== -1) list[idx] = row;
  else list.unshift(row);
  writeLocal(LOCAL_TX_KEY, list);
  return { data: row, error: null };
}

export async function softDeleteTransactions(
  items: FinanceTransaction[],
  reason: string,
  userEmail: string,
  useCloud: boolean
): Promise<{ ok: boolean; error: string | null }> {
  for (const item of items) {
    const auditDesc =
      stripAuditTags(item.description) +
      buildAuditDeleteTag({ origType: item.type, reason, userEmail });
    const res = await upsertTransaction(
      {
        ...item,
        type: 'Apagado',
        description: auditDesc,
      },
      useCloud
    );
    if (res.error) return { ok: false, error: res.error };
  }
  return { ok: true, error: null };
}

export async function restoreTransaction(
  item: FinanceTransaction,
  useCloud: boolean
): Promise<{ ok: boolean; error: string | null }> {
  const origType = (extractOrigTypeFromAudit(item.description) || 'Saída') as TransactionType;
  const restoredType: TransactionType = origType === 'Entrada' ? 'Entrada' : 'Saída';
  const res = await upsertTransaction(
    {
      ...item,
      type: restoredType,
      description: stripAuditTags(item.description),
    },
    useCloud
  );
  return { ok: !res.error, error: res.error };
}

export async function upsertFixedExpense(
  payload: Omit<FixedExpense, 'id'> & { id?: string },
  useCloud: boolean
): Promise<{ data: FixedExpense | null; error: string | null }> {
  const normalized = {
    ...payload,
    value: Math.abs(Number(payload.value) || 0),
    month: Number(payload.month),
    year: Number(payload.year),
    due_date: Math.min(31, Math.max(1, Number(payload.due_date) || 1)),
  };

  if (useCloud && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      const dbPayload = {
        ...(normalized.id ? { id: normalized.id } : {}),
        description: normalized.description,
        value: normalized.value,
        status: normalized.status,
        month: normalized.month,
        year: normalized.year,
        due_date: normalized.due_date,
        payment_method: normalized.payment_method ?? null,
        receipt_url: normalized.receipt_url ?? null,
      };
      const query = normalized.id
        ? supabase.from('fixed_expenses').update(dbPayload).eq('id', normalized.id).select().single()
        : supabase.from('fixed_expenses').insert(dbPayload).select().single();

      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: data as FixedExpense, error: null };
    }
  }

  const list = readLocal<FixedExpense[]>(LOCAL_FX_KEY, []);
  const row: FixedExpense = {
    id: normalized.id || crypto.randomUUID(),
    description: normalized.description,
    value: normalized.value,
    status: normalized.status,
    month: normalized.month,
    year: normalized.year,
    due_date: normalized.due_date,
    payment_method: normalized.payment_method ?? null,
    receipt_url: normalized.receipt_url ?? null,
  };
  const idx = list.findIndex((f) => f.id === row.id);
  if (idx !== -1) list[idx] = row;
  else list.unshift(row);
  writeLocal(LOCAL_FX_KEY, list);
  return { data: row, error: null };
}

export async function softDeleteFixedExpense(
  item: FixedExpense,
  reason: string,
  userEmail: string,
  useCloud: boolean
): Promise<{ ok: boolean; error: string | null }> {
  const auditDesc =
    stripAuditTags(item.description) +
    buildAuditDeleteTag({ origType: item.status, reason, userEmail });
  const res = await upsertFixedExpense(
    {
      ...item,
      status: 'Apagado',
      description: auditDesc,
    },
    useCloud
  );
  return { ok: !res.error, error: res.error };
}

export async function restoreFixedExpense(
  item: FixedExpense,
  useCloud: boolean
): Promise<{ ok: boolean; error: string | null }> {
  const orig = (extractOrigTypeFromAudit(item.description) || 'Pendente') as FixedExpenseStatus;
  const restoredStatus: FixedExpenseStatus = orig === 'Pago' ? 'Pago' : 'Pendente';
  const res = await upsertFixedExpense(
    {
      ...item,
      status: restoredStatus,
      description: stripAuditTags(item.description),
    },
    useCloud
  );
  return { ok: !res.error, error: res.error };
}

/**
 * Dá baixa em uma Despesa Fixa: atualiza para 'Pago' E cria automaticamente
 * a transação de 'Saída' correspondente no fluxo de caixa.
 */
export async function payFixedExpense(params: {
  expense: FixedExpense;
  paidValue: number;
  paidDate: string;
  paymentMethod: string;
  receiptUrl: string | null;
  useCloud: boolean;
}): Promise<{ ok: boolean; error: string | null }> {
  const { expense, paidValue, paidDate, paymentMethod, receiptUrl, useCloud } = params;

  const upd = await upsertFixedExpense(
    {
      ...expense,
      value: paidValue,
      status: 'Pago',
      payment_method: paymentMethod,
      receipt_url: receiptUrl ?? expense.receipt_url,
    },
    useCloud
  );
  if (upd.error) return { ok: false, error: upd.error };

  const tx = await upsertTransaction(
    {
      date: normalizeDateYMD(paidDate),
      description: `${expense.description} (Despesa Fixa)`,
      name: 'Despesa Fixa',
      value: paidValue,
      type: 'Saída',
      category: 'Despesa',
      payment_method: paymentMethod,
      receipt_url: receiptUrl ?? expense.receipt_url,
    },
    useCloud
  );
  if (tx.error) return { ok: false, error: tx.error };

  return { ok: true, error: null };
}

/**
 * Exporta as transações exibidas para planilha Excel (.xlsx) usando SheetJS.
 */
export function exportTransactionsToExcel(
  transactions: FinanceTransaction[],
  periodLabel: string
) {
  const rows = transactions.map((t) => ({
    Data: formatDateBR(t.date),
    Descrição: stripAuditTags(t.description),
    'Cliente / Favorecido': t.name,
    Categoria: normalizeTransactionCategory(t.category, t.type),
    Tipo: t.type,
    'Forma de Pagamento': t.payment_method,
    Valor: Number(t.value) || 0,
    Comprovante: t.receipt_url ? (isSupabaseMediaRef(t.receipt_url) ? 'Salvo na nuvem' : t.receipt_url) : '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Transações');

  const safeLabel = periodLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Financeiro_UaiUniformes_${safeLabel}.xlsx`);
}

