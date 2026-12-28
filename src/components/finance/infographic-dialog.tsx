'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Printer, TrendingUp, ShieldCheck, Landmark, Percent } from 'lucide-react';
import type { ManagerialCategory, PeriodSummary } from '@/lib/finance/types';
import { formatBRL } from '@/lib/finance/utils';

interface InfographicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: PeriodSummary;
  periodLabel: string;
}

type OutCategory = Extract<ManagerialCategory, 'Custo' | 'Despesa' | 'Investimento'>;

const OUT_META: Record<
  OutCategory,
  { label: string; color: string; bg: string; bar: string; border: string; desc: string }
> = {
  Custo: {
    label: 'Custos',
    color: '#f97316',
    bg: 'bg-orange-50/70 dark:bg-orange-950/20',
    bar: 'bg-orange-500',
    border: 'border-orange-200 dark:border-orange-800',
    desc: 'Equipe, pró-labore, salários diretos, produção e materiais.',
  },
  Despesa: {
    label: 'Despesas',
    color: '#eab308',
    bg: 'bg-amber-50/70 dark:bg-amber-950/20',
    bar: 'bg-amber-500',
    border: 'border-amber-200 dark:border-amber-800',
    desc: 'Estrutura, aluguel, energia, internet, tarifas, impostos, insumos e gastos gerais.',
  },
  Investimento: {
    label: 'Investimentos',
    color: '#06b6d4',
    bg: 'bg-cyan-50/70 dark:bg-cyan-950/20',
    bar: 'bg-cyan-500',
    border: 'border-cyan-200 dark:border-cyan-800',
    desc: 'Aplicações financeiras, reformas, equipamentos, móveis e patrimônio.',
  },
};

export function InfographicDialog({
  open,
  onOpenChange,
  summary,
  periodLabel,
}: InfographicDialogProps) {
  const [activeCat, setActiveCat] = React.useState<OutCategory | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const receitas = summary.byCategory.Receita || 0;
  const custos = summary.byCategory.Custo || 0;
  const despesas = summary.byCategory.Despesa || 0;
  const investimentos = summary.byCategory.Investimento || 0;
  const totalSaidas = custos + despesas + investimentos;

  // Indicadores operacionais
  const margemLiquida = receitas > 0 ? ((receitas - totalSaidas) / receitas) * 100 : 0;
  const cobertura = totalSaidas > 0 ? receitas / totalSaidas : receitas > 0 ? 99 : 0;
  const reinvestimento = receitas > 0 ? (investimentos / receitas) * 100 : 0;
  const comprometimento = receitas > 0 ? ((custos + despesas) / receitas) * 100 : 0;

  const margemStatus =
    margemLiquida >= 20
      ? { label: 'Alta rentabilidade', cls: 'text-emerald-600' }
      : margemLiquida >= 0
      ? { label: 'Saldo positivo', cls: 'text-sky-600' }
      : { label: 'Atenção: déficit', cls: 'text-red-600' };

  const coberturaStatus =
    cobertura >= 1.2
      ? { label: 'Margem confortável', cls: 'text-emerald-600' }
      : cobertura >= 1
      ? { label: 'Contas em dia', cls: 'text-amber-600' }
      : { label: 'Saídas > Receitas', cls: 'text-red-600' };

  // Donut SVG interativo (raio 70, circunferência = 2 * pi * 70)
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const segments: { key: OutCategory; value: number; pct: number; dash: number; offset: number }[] = [];
  let runningOffset = 0;

  (['Custo', 'Despesa', 'Investimento'] as OutCategory[]).forEach((key) => {
    const val = summary.byCategory[key] || 0;
    const pct = totalSaidas > 0 ? val / totalSaidas : 0;
    const dash = pct * circumference;
    segments.push({ key, value: val, pct: pct * 100, dash, offset: runningOffset });
    runningOffset += dash;
  });

  const handlePrint = () => {
    document.body.classList.add('printing-infographic');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-infographic');
      }, 300);
    }, 100);
  };

  const renderContent = (forPrint = false) => (
    <div className={forPrint ? 'space-y-4 text-slate-900' : 'space-y-5'}>
      {forPrint && (
        <div className="flex items-center justify-between border-b pb-2">
          <div>
            <h1 className="text-xl font-bold">Uai Uniformes — Infográfico Gerencial Financeiro</h1>
            <p className="text-xs text-slate-600">Período: {periodLabel}</p>
          </div>
          <p className="text-xs text-slate-500">
            Saldo Final: <strong>{formatBRL(summary.finalBalance)}</strong>
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Donut SVG */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative h-56 w-56">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="26"
              />
              {totalSaidas > 0 &&
                segments.map((seg) => {
                  const isDimmed = !forPrint && activeCat && activeCat !== seg.key;
                  const meta = OUT_META[seg.key];
                  return (
                    <circle
                      key={seg.key}
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke={meta.color}
                      strokeWidth={activeCat === seg.key && !forPrint ? 32 : 26}
                      strokeDasharray={`${seg.dash} ${circumference}`}
                      strokeDashoffset={-seg.offset}
                      className="transition-all duration-200 cursor-pointer"
                      style={{ opacity: isDimmed ? 0.35 : 1 }}
                      onMouseEnter={() => !forPrint && setActiveCat(seg.key)}
                      onMouseLeave={() => !forPrint && setActiveCat(null)}
                      onClick={() => !forPrint && setActiveCat((prev) => (prev === seg.key ? null : seg.key))}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
              {activeCat && !forPrint ? (
                <>
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
                    {OUT_META[activeCat].label}
                  </span>
                  <span className="text-lg font-bold leading-tight mt-0.5">
                    {formatBRL(summary.byCategory[activeCat])}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {totalSaidas > 0
                      ? `${((summary.byCategory[activeCat] / totalSaidas) * 100).toFixed(1)}% das saídas`
                      : '0%'}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
                    Total de Saídas
                  </span>
                  <span className="text-lg font-bold leading-tight mt-0.5">
                    {formatBRL(totalSaidas)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {totalSaidas > 0 ? 'Passe o mouse no arco' : 'Sem saídas'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Painel de Categorias */}
        <div className="lg:col-span-7 space-y-3">
          {/* Card Destaque: Receitas */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-800 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                Receitas (100% da arrecadação)
              </p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                {formatBRL(receitas)}
              </p>
            </div>
            <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Entradas</Badge>
          </div>

          {/* 3 Cards Largos em Coluna Única */}
          <div className="grid grid-cols-1 gap-2.5">
            {segments.map((seg) => {
              const meta = OUT_META[seg.key];
              const isSelected = activeCat === seg.key && !forPrint;
              return (
                <div
                  key={seg.key}
                  onMouseEnter={() => !forPrint && setActiveCat(seg.key)}
                  onMouseLeave={() => !forPrint && setActiveCat(null)}
                  onClick={() => !forPrint && setActiveCat((prev) => (prev === seg.key ? null : seg.key))}
                  className={`rounded-lg border p-3 transition-all cursor-pointer ${meta.bg} ${meta.border} ${
                    isSelected ? 'ring-2 ring-offset-1 ring-slate-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                      <span className="font-semibold text-sm">{meta.label}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-sm">{formatBRL(seg.value)}</span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {seg.pct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-black/10 rounded-full overflow-hidden mt-2">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.bar}`}
                      style={{ width: `${Math.min(100, seg.pct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1.5">{meta.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Indicadores Operacionais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t">
        <div className="rounded-lg border p-3 bg-muted/20">
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
            <TrendingUp className="h-3.5 w-3.5" /> Margem Líquida
          </p>
          <p className="text-xl font-bold mt-1 font-mono">{margemLiquida.toFixed(1)}%</p>
          <p className={`text-[11px] font-medium ${margemStatus.cls}`}>{margemStatus.label}</p>
        </div>

        <div className="rounded-lg border p-3 bg-muted/20">
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" /> Cobertura
          </p>
          <p className="text-xl font-bold mt-1 font-mono">
            {totalSaidas > 0 ? `${cobertura.toFixed(2)}x` : '—'}
          </p>
          <p className={`text-[11px] font-medium ${coberturaStatus.cls}`}>{coberturaStatus.label}</p>
        </div>

        <div className="rounded-lg border p-3 bg-muted/20">
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
            <Landmark className="h-3.5 w-3.5" /> Reinvestimento
          </p>
          <p className="text-xl font-bold mt-1 font-mono">{reinvestimento.toFixed(1)}%</p>
          <p className="text-[11px] text-muted-foreground">% da receita</p>
        </div>

        <div className="rounded-lg border p-3 bg-muted/20">
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
            <Percent className="h-3.5 w-3.5" /> Comprometimento
          </p>
          <p className="text-xl font-bold mt-1 font-mono">{comprometimento.toFixed(1)}%</p>
          <p className="text-[11px] text-muted-foreground">Equipe + Estrutura</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle>Infográfico Gerencial de Desempenho</DialogTitle>
                <DialogDescription>Período: {periodLabel}</DialogDescription>
              </div>
              <Button variant="outline" size="sm" onClick={handlePrint} className="w-fit">
                <Printer className="mr-2 h-4 w-4" />
                Imprimir A4 Paisagem
              </Button>
            </div>
          </DialogHeader>
          {renderContent(false)}
        </DialogContent>
      </Dialog>

      {/* Portal fora do Dialog para impressão A4 Paisagem sem bug de modal em branco */}
      {mounted &&
        open &&
        createPortal(
          <div className="infographic-print-sheet print-only">
            {renderContent(true)}
          </div>,
          document.body
        )}
    </>
  );
}

