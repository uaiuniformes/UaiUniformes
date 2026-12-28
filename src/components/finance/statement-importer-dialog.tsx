'use client';

import * as React from 'react';
import * as XLSX from 'xlsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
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
  FileSpreadsheet,
  Upload,
  Loader2,
  AlertTriangle,
  Search,
  RefreshCw,
  Plus,
} from 'lucide-react';
import type {
  FinanceTransaction,
  FixedExpense,
  ManagerialCategory,
} from '@/lib/finance/types';
import {
  classifyBankStatementRow,
  formatBRL,
  formatDateBR,
  getCategoryStyles,
  normalizeDateYMD,
} from '@/lib/finance/utils';
import {
  uploadFinanceFile,
  upsertFixedExpense,
  upsertTransaction,
} from '@/lib/finance/service';

interface ParsedRow {
  rowId: string;
  date: string; // YYYY-MM-DD
  description: string;
  name: string;
  value: number;
  type: 'Entrada' | 'Saída';
  category: ManagerialCategory;
  payment_method: string;
  selected: boolean;
  isDuplicate: boolean;
  existingTransactionId: string | null;
  linkedFixedExpenseId: string | null;
}

type PreviewFilter =
  | 'Todos'
  | 'Selecionadas'
  | 'Receitas'
  | 'Custos'
  | 'Despesas'
  | 'Investimentos'
  | 'Fixas'
  | 'Duplicadas';

interface StatementImporterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingTransactions: FinanceTransaction[];
  fixedExpenses: FixedExpense[];
  collaborators: string[];
  useCloud: boolean;
  onImported: () => Promise<void>;
}

function parseBRLAmount(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  const s = String(raw || '').trim();
  if (!s) return 0;
  // Remove R$, espaços
  let clean = s.replace(/[R$\s]/gi, '');
  if (clean.includes(',') && clean.includes('.')) {
    if (clean.lastIndexOf(',') > clean.lastIndexOf('.')) {
      clean = clean.replace(/\./g, '').replace(',', '.');
    } else {
      clean = clean.replace(/,/g, '');
    }
  } else if (clean.includes(',')) {
    clean = clean.replace(',', '.');
  }
  const num = Number(clean);
  return Number.isFinite(num) ? num : 0;
}

function parseExcelDate(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'number' && raw > 20000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  return normalizeDateYMD(String(raw));
}

function parseOfxOrXml(text: string): Array<{
  date: string;
  description: string;
  name: string;
  value: number;
  type: 'Entrada' | 'Saída';
}> {
  const results: Array<{
    date: string;
    description: string;
    name: string;
    value: number;
    type: 'Entrada' | 'Saída';
  }> = [];

  const blocks = text.split(/<STMTTRN>/i).slice(1);
  for (const blk of blocks) {
    const dtMatch = blk.match(/<DTPOSTED>(\d{8})/i);
    const amtMatch = blk.match(/<TRNAMT>([-\d.,]+)/i);
    const memoMatch = blk.match(/<MEMO>([^<\r\n]+)/i);
    const nameMatch = blk.match(/<NAME>([^<\r\n]+)/i);
    if (!dtMatch || !amtMatch) continue;

    const rawDt = dtMatch[1];
    const date = `${rawDt.slice(0, 4)}-${rawDt.slice(4, 6)}-${rawDt.slice(6, 8)}`;
    const amt = parseBRLAmount(amtMatch[1]);
    if (amt === 0) continue;

    results.push({
      date,
      description: (memoMatch?.[1] || nameMatch?.[1] || 'Lançamento bancário').trim(),
      name: (nameMatch?.[1] || memoMatch?.[1] || '').trim(),
      value: Math.abs(amt),
      type: amt >= 0 ? 'Entrada' : 'Saída',
    });
  }
  return results;
}

export function StatementImporterDialog({
  open,
  onOpenChange,
  existingTransactions,
  fixedExpenses,
  collaborators,
  useCloud,
  onImported,
}: StatementImporterDialogProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [rows, setRows] = React.useState<ParsedRow[]>([]);
  const [replaceDuplicates, setReplaceDuplicates] = React.useState(false);
  const [previewFilter, setPreviewFilter] = React.useState<PreviewFilter>('Todos');
  const [search, setSearch] = React.useState('');
  const [importing, setImporting] = React.useState(false);
  const [parseError, setParseError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setFile(null);
      setRows([]);
      setReplaceDuplicates(false);
      setPreviewFilter('Todos');
      setSearch('');
      setParseError(null);
    }
  }, [open]);

  const handleFileChange = async (selectedFile: File | null) => {
    setFile(selectedFile);
    setRows([]);
    setParseError(null);
    setReplaceDuplicates(false);
    if (!selectedFile) return;

    try {
      const ext = selectedFile.name.split('.').pop()?.toLowerCase() || '';
      const rawItems: Array<{
        date: string;
        description: string;
        name: string;
        value: number;
        type: 'Entrada' | 'Saída';
      }> = [];

      if (ext === 'ofx' || ext === 'xml') {
        const text = await selectedFile.text();
        rawItems.push(...parseOfxOrXml(text));
      } else {
        const buffer = await selectedFile.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

        for (const r of json) {
          const keys = Object.keys(r);
          const findVal = (regex: RegExp) => {
            const k = keys.find((key) =>
              regex.test(
                key
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
              )
            );
            return k ? r[k] : '';
          };

          const date = parseExcelDate(findVal(/data|dt|date|lancamento/));
          const desc = String(findVal(/hist|desc|memo|detalhe|evento/) || '').trim();
          const info = String(findVal(/compl|nome|favorecido|orig|dest|beneficiario|doc/) || '').trim();
          const rawVal = findVal(/valor|amount|vlr|quantia/);
          const nat = String(findVal(/nat|tipo|dc|d\/c|operacao|credito|debito/) || '')
            .trim()
            .toLowerCase();

          let amount = parseBRLAmount(rawVal);
          if (!date || amount === 0) continue;

          let type: 'Entrada' | 'Saída' = amount >= 0 ? 'Entrada' : 'Saída';
          if (nat.startsWith('d') || nat.includes('saida') || nat.includes('debito')) {
            type = 'Saída';
          } else if (nat.startsWith('c') || nat.includes('entrada') || nat.includes('credito')) {
            type = 'Entrada';
          }

          rawItems.push({
            date,
            description: desc || info || 'Lançamento importado',
            name: info || '',
            value: Math.abs(amount),
            type,
          });
        }
      }

      if (rawItems.length === 0) {
        setParseError('Nenhum lançamento válido encontrado no arquivo. Verifique se possui colunas de Data, Descrição e Valor.');
        return;
      }

      // Pool 1-para-1 para detecção precisa de duplicatas
      const pool = existingTransactions
        .filter((t) => t.type !== 'Apagado')
        .map((t) => ({
          id: t.id,
          key: `${normalizeDateYMD(t.date)}|${(Number(t.value) || 0).toFixed(2)}|${t.type}`,
          matched: false,
        }));

      const pendingFixed = fixedExpenses.filter((f) => f.status === 'Pendente');

      const parsed: ParsedRow[] = rawItems.map((item, idx) => {
        const tupleKey = `${item.date}|${item.value.toFixed(2)}|${item.type}`;
        const hit = pool.find((p) => !p.matched && p.key === tupleKey);
        if (hit) hit.matched = true;

        const category = classifyBankStatementRow(
          item.description,
          item.name,
          item.type,
          collaborators
        );

        // Sugere vínculo com despesa fixa pendente do mesmo mês/ano e descrição/valor próximo
        let linkedFixedExpenseId: string | null = null;
        if (item.type === 'Saída') {
          const itemYear = Number(item.date.slice(0, 4));
          const itemMonth = Number(item.date.slice(5, 7));
          const descNorm = item.description.toLowerCase();
          const fixedMatch = pendingFixed.find(
            (fx) =>
              fx.year === itemYear &&
              fx.month === itemMonth &&
              (descNorm.includes(fx.description.toLowerCase()) ||
                Math.abs(fx.value - item.value) < 0.05)
          );
          if (fixedMatch) linkedFixedExpenseId = fixedMatch.id;
        }

        return {
          rowId: `row-${idx}-${Date.now()}`,
          date: item.date,
          description: item.description,
          name: item.name,
          value: item.value,
          type: item.type,
          category,
          payment_method: 'Pix / Banco',
          selected: !hit, // Duplicados vêm desmarcados por padrão
          isDuplicate: Boolean(hit),
          existingTransactionId: hit?.id || null,
          linkedFixedExpenseId,
        };
      });

      setRows(parsed);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Erro ao ler o arquivo.');
    }
  };

  const duplicateCount = rows.filter((r) => r.isDuplicate).length;
  const selectedRows = rows.filter((r) => r.selected);

  const summaryEntradas = selectedRows
    .filter((r) => r.type === 'Entrada')
    .reduce((s, r) => s + r.value, 0);
  const summarySaidas = selectedRows
    .filter((r) => r.type === 'Saída')
    .reduce((s, r) => s + r.value, 0);
  const avoidedDuplicates = rows.filter((r) => r.isDuplicate && !r.selected).length;

  const handleOnlyMissing = () => {
    setReplaceDuplicates(false);
    setRows((prev) => prev.map((r) => ({ ...r, selected: !r.isDuplicate })));
  };

  const handleMissingAndReplace = () => {
    setReplaceDuplicates(true);
    setRows((prev) => prev.map((r) => ({ ...r, selected: true })));
  };

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (previewFilter === 'Selecionadas' && !r.selected) return false;
      if (previewFilter === 'Receitas' && r.category !== 'Receita') return false;
      if (previewFilter === 'Custos' && r.category !== 'Custo') return false;
      if (previewFilter === 'Despesas' && r.category !== 'Despesa') return false;
      if (previewFilter === 'Investimentos' && r.category !== 'Investimento') return false;
      if (previewFilter === 'Fixas' && !r.linkedFixedExpenseId) return false;
      if (previewFilter === 'Duplicadas' && !r.isDuplicate) return false;
      if (!q) return true;
      return (
        r.description.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.date.includes(q)
      );
    });
  }, [rows, previewFilter, search]);

  const handleConfirmImport = async () => {
    if (selectedRows.length === 0) return;
    setImporting(true);
    try {
      let statementUrl: string | null = null;
      if (file) {
        statementUrl = await uploadFinanceFile(file, 'extratos', useCloud);
      }

      for (const row of selectedRows) {
        const shouldUpdate = row.isDuplicate && replaceDuplicates && row.existingTransactionId;
        await upsertTransaction(
          {
            ...(shouldUpdate ? { id: row.existingTransactionId! } : {}),
            date: row.date,
            description: row.description,
            name: row.name,
            value: row.value,
            type: row.type,
            category: row.category,
            payment_method: row.payment_method,
            receipt_url: statementUrl,
          },
          useCloud
        );

        if (row.linkedFixedExpenseId) {
          const fx = fixedExpenses.find((f) => f.id === row.linkedFixedExpenseId);
          if (fx && fx.status === 'Pendente') {
            await upsertFixedExpense(
              {
                ...fx,
                value: row.value,
                status: 'Pago',
                payment_method: row.payment_method,
                receipt_url: statementUrl ?? fx.receipt_url,
              },
              useCloud
            );
          }
        }
      }

      await onImported();
      onOpenChange(false);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            Importador Inteligente de Extratos Bancários
          </DialogTitle>
          <DialogDescription>
            Envie arquivos <strong>.xlsx, .xls, .csv, .ofx ou .xml</strong> com detecção automática de duplicatas, classificação gerencial e vínculo com despesas fixas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Upload */}
          <div className="rounded-xl border-2 border-dashed p-5 text-center bg-muted/20">
            <input
              id="statement-file-input"
              type="file"
              accept=".xlsx,.xls,.csv,.ofx,.xml"
              className="hidden"
              onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
            />
            <label htmlFor="statement-file-input" className="cursor-pointer flex flex-col items-center gap-2">
              <Upload className="h-7 w-7 text-emerald-600" />
              <span className="font-semibold text-sm">
                {file ? file.name : 'Clique para selecionar o extrato bancário'}
              </span>
              <span className="text-xs text-muted-foreground">
                Formatos aceitos: Excel (.xlsx, .xls), CSV, OFX e XML
              </span>
            </label>
          </div>

          {parseError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {rows.length > 0 && (
            <>
              {/* Banner Duplicatas */}
              {duplicateCount > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                    <div>
                      <strong>{duplicateCount} lançamento(s) já cadastrado(s)</strong> encontrado(s) (mesma data, valor e tipo). Escolha como deseja importar:
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant={!replaceDuplicates ? 'default' : 'outline'}
                      onClick={handleOnlyMissing}
                    >
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Adicionar Apenas Faltantes
                    </Button>
                    <Button
                      size="sm"
                      variant={replaceDuplicates ? 'default' : 'outline'}
                      onClick={handleMissingAndReplace}
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Faltantes + Substituir Iguais
                    </Button>
                  </div>
                </div>
              )}

              {/* Resumo */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="rounded-lg border p-3 bg-emerald-50/50 border-emerald-200">
                  <p className="text-xs text-muted-foreground">Entradas Selecionadas</p>
                  <p className="font-bold text-emerald-700 font-mono">{formatBRL(summaryEntradas)}</p>
                </div>
                <div className="rounded-lg border p-3 bg-red-50/50 border-red-200">
                  <p className="text-xs text-muted-foreground">Saídas Selecionadas</p>
                  <p className="font-bold text-red-700 font-mono">{formatBRL(summarySaidas)}</p>
                </div>
                <div className="rounded-lg border p-3 bg-sky-50/50 border-sky-200">
                  <p className="text-xs text-muted-foreground">Saldo Líquido</p>
                  <p className="font-bold text-sky-700 font-mono">
                    {formatBRL(summaryEntradas - summarySaidas)}
                  </p>
                </div>
                <div className="rounded-lg border p-3 bg-amber-50/50 border-amber-200">
                  <p className="text-xs text-muted-foreground">Duplicadas Evitadas</p>
                  <p className="font-bold text-amber-700 font-mono">{avoidedDuplicates}</p>
                </div>
              </div>

              {/* Filtros e Busca */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      'Todos',
                      'Selecionadas',
                      'Receitas',
                      'Custos',
                      'Despesas',
                      'Investimentos',
                      'Fixas',
                      'Duplicadas',
                    ] as PreviewFilter[]
                  ).map((f) => (
                    <Button
                      key={f}
                      size="sm"
                      variant={previewFilter === f ? 'default' : 'outline'}
                      className="h-7 text-xs px-2.5"
                      onClick={() => setPreviewFilter(f)}
                    >
                      {f}
                    </Button>
                  ))}
                </div>
                <div className="relative w-full lg:w-64">
                  <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar na prévia..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </div>

              {/* Tabela de Prévia */}
              <div className="rounded-lg border overflow-x-auto max-h-[340px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={
                            filteredRows.length > 0 && filteredRows.every((r) => r.selected)
                          }
                          onCheckedChange={(checked) => {
                            const ids = new Set(filteredRows.map((r) => r.rowId));
                            setRows((prev) =>
                              prev.map((r) =>
                                ids.has(r.rowId) ? { ...r, selected: Boolean(checked) } : r
                              )
                            );
                          }}
                        />
                      </TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead>Vínculo Fixa</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.map((row) => {
                      const st = getCategoryStyles(row.category);
                      return (
                        <TableRow key={row.rowId} className={row.isDuplicate && !row.selected ? 'opacity-60' : ''}>
                          <TableCell>
                            <Checkbox
                              checked={row.selected}
                              onCheckedChange={(checked) =>
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.rowId === row.rowId
                                      ? { ...r, selected: Boolean(checked) }
                                      : r
                                  )
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {formatDateBR(row.date)}
                          </TableCell>
                          <TableCell className="min-w-[200px]">
                            <div className="font-medium text-xs">{row.description}</div>
                            {row.name && (
                              <div className="text-[11px] text-muted-foreground">{row.name}</div>
                            )}
                            {row.isDuplicate && (
                              <Badge
                                variant="outline"
                                className={`mt-1 text-[10px] ${
                                  replaceDuplicates && row.selected
                                    ? 'bg-sky-50 text-sky-700 border-sky-300'
                                    : 'bg-amber-50 text-amber-700 border-amber-300'
                                }`}
                              >
                                {replaceDuplicates && row.selected
                                  ? 'Substituir / Atualizar'
                                  : 'Já cadastrado no sistema'}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={row.category}
                              onValueChange={(val) =>
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.rowId === row.rowId
                                      ? { ...r, category: val as ManagerialCategory }
                                      : r
                                  )
                                )
                              }
                            >
                              <SelectTrigger className={`h-7 w-[125px] text-xs border ${st.badge}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {row.type === 'Entrada' ? (
                                  <SelectItem value="Receita">Receita</SelectItem>
                                ) : (
                                  <>
                                    <SelectItem value="Custo">Custo</SelectItem>
                                    <SelectItem value="Despesa">Despesa</SelectItem>
                                    <SelectItem value="Investimento">Investimento</SelectItem>
                                  </>
                                )}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            {row.type === 'Saída' ? (
                              <Select
                                value={row.linkedFixedExpenseId || 'none'}
                                onValueChange={(val) =>
                                  setRows((prev) =>
                                    prev.map((r) =>
                                      r.rowId === row.rowId
                                        ? { ...r, linkedFixedExpenseId: val === 'none' ? null : val }
                                        : r
                                    )
                                  )
                                }
                              >
                                <SelectTrigger className="h-7 w-[150px] text-xs">
                                  <SelectValue placeholder="Nenhuma" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Nenhuma</SelectItem>
                                  {fixedExpenses
                                    .filter((f) => f.status === 'Pendente')
                                    .map((f) => (
                                      <SelectItem key={f.id} value={f.id}>
                                        {f.description} ({f.month}/{f.year})
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className={`text-right font-mono font-bold text-xs whitespace-nowrap ${row.type === 'Entrada' ? 'text-emerald-600' : 'text-red-600'}`}>
                            {row.type === 'Entrada' ? '+' : '-'} {formatBRL(row.value)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="pt-2 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => void handleConfirmImport()}
            disabled={selectedRows.length === 0 || importing}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirmar Importação ({selectedRows.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

