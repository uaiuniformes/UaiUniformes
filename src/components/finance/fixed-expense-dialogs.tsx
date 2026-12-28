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
import { CheckCircle2, Loader2 } from 'lucide-react';
import {
  AVAILABLE_YEARS,
  MONTH_NAMES,
  PAYMENT_METHODS,
  type FixedExpense,
} from '@/lib/finance/types';
import {
  formatDateBR,
  getBrasiliaNow,
  maskDateInput,
  parseDateBRToYMD,
} from '@/lib/finance/utils';
import { uploadFinanceFile } from '@/lib/finance/service';

interface FixedExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: FixedExpense | null;
  defaultMonth: number;
  defaultYear: number;
  onSave: (payload: Omit<FixedExpense, 'id'> & { id?: string }) => Promise<void>;
}

export function FixedExpenseFormDialog({
  open,
  onOpenChange,
  editing,
  defaultMonth,
  defaultYear,
  onSave,
}: FixedExpenseFormDialogProps) {
  const [description, setDescription] = React.useState('');
  const [value, setValue] = React.useState('');
  const [month, setMonth] = React.useState(defaultMonth);
  const [year, setYear] = React.useState(defaultYear);
  const [dueDate, setDueDate] = React.useState('10');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setDescription(editing.description);
      setValue(String(editing.value));
      setMonth(editing.month);
      setYear(editing.year);
      setDueDate(String(editing.due_date));
    } else {
      setDescription('');
      setValue('');
      setMonth(defaultMonth);
      setYear(defaultYear);
      setDueDate('10');
    }
  }, [open, editing, defaultMonth, defaultYear]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(value.replace(',', '.'));
    if (!description.trim() || !numericVal || numericVal <= 0) return;
    setSaving(true);
    try {
      await onSave({
        id: editing?.id,
        description: description.trim(),
        value: numericVal,
        status: editing?.status || 'Pendente',
        month,
        year,
        due_date: Math.min(31, Math.max(1, Number(dueDate) || 1)),
        payment_method: editing?.payment_method ?? null,
        receipt_url: editing?.receipt_url ?? null,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? 'Editar Despesa Fixa' : 'Nova Despesa Fixa'}</DialogTitle>
          <DialogDescription>
            Contas previstas entram como dedução pendente no saldo até a baixa efetiva.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid gap-1.5">
            <Label>Descrição</Label>
            <Input
              placeholder="Ex.: Aluguel, Energia, Internet, Contador..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Valor (R$)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Dia Vencimento</Label>
              <Input
                type="number"
                min="1"
                max="31"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Mês</Label>
              <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((mn, i) => (
                    <SelectItem key={mn} value={String(i + 1)}>{mn}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Ano</Label>
              <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AVAILABLE_YEARS.map((yr) => (
                    <SelectItem key={yr} value={String(yr)}>{yr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? 'Salvar' : 'Cadastrar Despesa Fixa'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface PayFixedExpenseDialogProps {
  expense: FixedExpense | null;
  onOpenChange: (open: boolean) => void;
  useCloud: boolean;
  onConfirm: (params: {
    expense: FixedExpense;
    paidValue: number;
    paidDate: string;
    paymentMethod: string;
    receiptUrl: string | null;
  }) => Promise<void>;
}

export function PayFixedExpenseDialog({
  expense,
  onOpenChange,
  useCloud,
  onConfirm,
}: PayFixedExpenseDialogProps) {
  const [paidValue, setPaidValue] = React.useState('');
  const [paidDateBR, setPaidDateBR] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState('PIX');
  const [file, setFile] = React.useState<File | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!expense) return;
    setPaidValue(String(expense.value));
    setPaidDateBR(formatDateBR(getBrasiliaNow().ymd));
    setPaymentMethod(expense.payment_method || 'PIX');
    setFile(null);
  }, [expense]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expense) return;
    const val = parseFloat(paidValue.replace(',', '.'));
    const ymd = parseDateBRToYMD(paidDateBR);
    if (!val || val <= 0 || !ymd) return;
    setSaving(true);
    try {
      let receiptUrl: string | null = expense.receipt_url;
      if (file) {
        const up = await uploadFinanceFile(file, 'comprovantes', useCloud);
        if (up) receiptUrl = up;
      }
      await onConfirm({
        expense,
        paidValue: val,
        paidDate: ymd,
        paymentMethod,
        receiptUrl,
      });
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(expense)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Dar Baixa em Despesa Fixa
          </DialogTitle>
          <DialogDescription>
            {expense?.description} — ao confirmar, a despesa será marcada como <strong>Paga</strong> e uma saída será criada automaticamente no fluxo de caixa.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Valor Pago (R$)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={paidValue}
                onChange={(e) => setPaidValue(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Data do Pagamento</Label>
              <Input
                placeholder="DD/MM/YYYY"
                value={paidDateBR}
                onChange={(e) => setPaidDateBR(maskDateInput(e.target.value))}
                maxLength={10}
                required
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Forma de Pagamento</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((pm) => (
                  <SelectItem key={pm} value={pm}>{pm}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>Comprovante (opcional)</Label>
            <Input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Pagamento
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

