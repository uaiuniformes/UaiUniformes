'use client';

import * as React from 'react';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Upload, Paperclip, X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type FinanceTransaction,
  type ManagerialCategory,
} from '@/lib/finance/types';
import {
  formatDateBR,
  getBrasiliaNow,
  maskDateInput,
  normalizeTransactionCategory,
  parseDateBRToYMD,
} from '@/lib/finance/utils';
import { uploadFinanceFile } from '@/lib/finance/service';
import type { Customer } from '@/lib/types';

type FormEntryMode = 'EntradaCliente' | 'EntradaOutros' | 'Saída';

interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: FinanceTransaction | null;
  customers: Customer[];
  useCloud: boolean;
  onSave: (payload: Omit<FinanceTransaction, 'id'> & { id?: string }) => Promise<void>;
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  editing,
  customers,
  useCloud,
  onSave,
}: TransactionFormDialogProps) {
  const [entryMode, setEntryMode] = React.useState<FormEntryMode>('EntradaCliente');
  const [category, setCategory] = React.useState<ManagerialCategory>('Receita');
  const [description, setDescription] = React.useState('');
  const [name, setName] = React.useState('');
  const [value, setValue] = React.useState('');
  const [dateBR, setDateBR] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<string>('PIX');
  const [receiptUrl, setReceiptUrl] = React.useState<string | null>(null);
  const [receiptFile, setReceiptFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Deduplica clientes por nome (evita duplicate key no Radix Select)
  const uniqueCustomers = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) {
      const label = (c.companyName || c.responsible || '').trim();
      if (!label) continue;
      if (!map.has(label.toLowerCase())) {
        map.set(label.toLowerCase(), label);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [customers]);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      const normCat = normalizeTransactionCategory(editing.category, editing.type);
      const isCliente =
        editing.type === 'Entrada' &&
        uniqueCustomers.some((c) => c.toLowerCase() === (editing.name || '').toLowerCase());
      setEntryMode(
        editing.type === 'Entrada' ? (isCliente ? 'EntradaCliente' : 'EntradaOutros') : 'Saída'
      );
      setCategory(normCat);
      setDescription(editing.description || '');
      setName(editing.name || '');
      setValue(String(Number(editing.value) || ''));
      setDateBR(formatDateBR(editing.date));
      setPaymentMethod(editing.payment_method || 'PIX');
      setReceiptUrl(editing.receipt_url || null);
      setReceiptFile(null);
    } else {
      const now = getBrasiliaNow();
      setEntryMode('EntradaCliente');
      setCategory('Receita');
      setDescription('');
      setName('');
      setValue('');
      setDateBR(formatDateBR(now.ymd));
      setPaymentMethod('PIX');
      setReceiptUrl(null);
      setReceiptFile(null);
    }
  }, [open, editing, uniqueCustomers]);

  const handleModeChange = (next: FormEntryMode) => {
    setEntryMode(next);
    if (next === 'Saída') {
      if (category === 'Receita') setCategory('Despesa');
    } else {
      setCategory('Receita');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(value.replace(',', '.'));
    const ymd = parseDateBRToYMD(dateBR);
    if (!description.trim() || !numericVal || numericVal <= 0 || !ymd) return;

    setSaving(true);
    try {
      let finalReceiptUrl = receiptUrl;
      if (receiptFile) {
        const uploaded = await uploadFinanceFile(receiptFile, 'comprovantes', useCloud);
        if (uploaded) finalReceiptUrl = uploaded;
      }

      const type = entryMode === 'Saída' ? 'Saída' : 'Entrada';
      const finalCategory: ManagerialCategory =
        type === 'Entrada' ? 'Receita' : category === 'Receita' ? 'Despesa' : category;

      await onSave({
        id: editing?.id,
        date: ymd,
        description: description.trim(),
        name: name.trim(),
        value: numericVal,
        type,
        category: finalCategory,
        payment_method: paymentMethod,
        receipt_url: finalReceiptUrl,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar Transação' : 'Nova Transação'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Atualize os dados do lançamento financeiro.'
              : 'Registre uma entrada ou saída realizada no fluxo de caixa.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Tipo</Label>
              <Select value={entryMode} onValueChange={(v) => handleModeChange(v as FormEntryMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EntradaCliente">Entrada (Cliente)</SelectItem>
                  <SelectItem value="EntradaOutros">Entrada (Outros)</SelectItem>
                  <SelectItem value="Saída">Saída</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Categoria Gerencial</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as ManagerialCategory)}
                disabled={entryMode !== 'Saída'}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {entryMode !== 'Saída' ? (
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
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="tx-description">Descrição</Label>
            <Input
              id="tx-description"
              placeholder="Ex.: Pagamento pedido #120, Energia, Tecido PV..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label>{entryMode === 'EntradaCliente' ? 'Cliente' : 'Origem / Destino'}</Label>
            {entryMode === 'EntradaCliente' && uniqueCustomers.length > 0 ? (
              <Select value={name} onValueChange={setName}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o cliente" />
                </SelectTrigger>
                <SelectContent>
                  {uniqueCustomers.map((customerLabel) => (
                    <SelectItem key={customerLabel} value={customerLabel}>
                      {customerLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Nome do cliente, fornecedor ou favorecido"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="tx-value">Valor (R$)</Label>
              <Input
                id="tx-value"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0,00"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="tx-date">Data (DD/MM/YYYY)</Label>
              <Input
                id="tx-date"
                placeholder="DD/MM/YYYY"
                value={dateBR}
                onChange={(e) => setDateBR(maskDateInput(e.target.value))}
                maxLength={10}
                required
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Forma de Pagamento</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((pm) => (
                  <SelectItem key={pm} value={pm}>
                    {pm}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="tx-receipt">Comprovante (opcional)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="tx-receipt"
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="cursor-pointer"
              />
              {(receiptFile || receiptUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setReceiptFile(null);
                    setReceiptUrl(null);
                  }}
                  title="Remover comprovante"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            {(receiptFile || receiptUrl) && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Paperclip className="h-3.5 w-3.5" />
                {receiptFile ? receiptFile.name : 'Comprovante já anexado'}
              </p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !description.trim() || !value || !parseDateBRToYMD(dateBR)}>
              {saving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {editing ? 'Salvar Alterações' : 'Registrar Transação'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

