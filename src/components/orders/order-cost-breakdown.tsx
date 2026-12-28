'use client';

import React, { useState } from 'react';
import type { OrderCostDetails } from '@/lib/types';
import { getProfitMarginBadge } from '@/lib/cost-calculator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LoaderLink } from '@/components/dashboard/loader-link';
import { 
  DollarSign, 
  TrendingUp, 
  Scissors, 
  Shirt, 
  Sparkles, 
  Tag, 
  ShieldAlert, 
  SlidersHorizontal,
  Calculator,
  RotateCcw,
  Ruler,
  Truck
} from 'lucide-react';

export interface CostChangePayload {
  customStampCostPerPiece?: number | null;
  dtfMeters?: number | null;
  dtfFreight?: number | null;
}

interface OrderCostBreakdownProps {
  costDetails?: OrderCostDetails;
  totalValue: number;
  quantity: number;
  className?: string;
  isEditable?: boolean;
  onCostChange?: (changes: CostChangePayload) => void;
}

export function OrderCostBreakdown({
  costDetails,
  totalValue,
  quantity,
  className,
  isEditable,
  onCostChange,
}: OrderCostBreakdownProps) {
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'silk' | 'dtf'>('silk');

  // Silk inputs
  const [silkCustomValue, setSilkCustomValue] = useState<string>(
    costDetails?.customStampCostPerPiece !== undefined && costDetails?.customStampCostPerPiece !== null
      ? String(costDetails.customStampCostPerPiece)
      : '8'
  );

  // DTF inputs
  const [dtfMeters, setDtfMeters] = useState<string>(
    costDetails?.dtfDetails?.meters !== undefined ? String(costDetails.dtfDetails.meters) : '1.5'
  );
  const [dtfFreight, setDtfFreight] = useState<string>(
    costDetails?.dtfDetails?.freight !== undefined ? String(costDetails.dtfDetails.freight) : '20'
  );

  if (!costDetails) return null;

  const qty = Math.max(1, quantity || 1);
  const badgeInfo = getProfitMarginBadge(costDetails.profitMarginPercent);
  const isHealthy = costDetails.profitMarginPercent >= 15;

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  // Cálculos do DTF em tempo real no modal
  const parsedMeters = parseFloat(dtfMeters.replace(',', '.')) || 0;
  const parsedFreight = parseFloat(dtfFreight.replace(',', '.')) || 0;
  const dtfMeterPrice = 50.0; // R$ 50,00 o metro x 58cm
  const totalDtfCost = (parsedMeters * dtfMeterPrice) + parsedFreight;
  const unitDtfCost = qty > 0 ? totalDtfCost / qty : 0;

  const handleApplySilk = (valueToApply?: number) => {
    const val = valueToApply !== undefined ? valueToApply : parseFloat(silkCustomValue.replace(',', '.'));
    if (!isNaN(val) && onCostChange) {
      onCostChange({
        customStampCostPerPiece: val,
        dtfMeters: null,
        dtfFreight: null,
      });
      setIsStampModalOpen(false);
    }
  };

  const handleApplyDtf = () => {
    if (onCostChange) {
      onCostChange({
        customStampCostPerPiece: null,
        dtfMeters: parsedMeters,
        dtfFreight: parsedFreight,
      });
      setIsStampModalOpen(false);
    }
  };

  const handleResetToDefault = () => {
    if (onCostChange) {
      onCostChange({
        customStampCostPerPiece: null,
        dtfMeters: null,
        dtfFreight: null,
      });
      setSilkCustomValue('8');
      setIsStampModalOpen(false);
    }
  };

  const hasCustomStamp = costDetails.customStampCostPerPiece !== undefined && costDetails.customStampCostPerPiece !== null;
  const hasDtfCalculated = !!costDetails.dtfDetails;

  return (
    <>
      <Card className={`border shadow-sm bg-gradient-to-br from-slate-50 via-white to-gray-50 ${className || ''}`}>
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base font-bold">Custos & Rentabilidade do Pedido</CardTitle>
                <p className="text-xs text-muted-foreground">Exclusivo para gestão e produção geral</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LoaderLink href="/dashboard/settings?tab=cost-rates" title="Editar tabela de custos de tecidos, mão de obra e materiais">
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5 px-2.5 border-dashed hover:border-solid hover:bg-primary/5 hover:text-primary">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Editar Custos Base</span>
                </Button>
              </LoaderLink>
              <Badge className={`px-2.5 py-1 text-xs font-semibold border ${badgeInfo.colorClass}`}>
                {badgeInfo.label}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-4 sm:px-6 pb-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
            <div className="p-3 rounded-lg border bg-white shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Valor de Venda
              </span>
              <span className="text-base sm:text-lg font-bold text-gray-900 block mt-0.5">
                {formatBRL(totalValue)}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {formatBRL(totalValue / qty)} / peça
              </span>
            </div>

            <div className="p-3 rounded-lg border bg-white shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Custo de Produção
              </span>
              <span className="text-base sm:text-lg font-bold text-gray-700 block mt-0.5">
                {formatBRL(costDetails.totalCost)}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {formatBRL(costDetails.unitCost)} / peça
              </span>
            </div>

            <div className="p-3 rounded-lg border bg-white shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Lucro Líquido Real
              </span>
              <span className={`text-base sm:text-lg font-bold block mt-0.5 ${costDetails.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {formatBRL(costDetails.netProfit)}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {formatBRL(costDetails.netProfit / qty)} / peça
              </span>
            </div>

            <div className="p-3 rounded-lg border bg-white shadow-xs">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Margem de Lucro
              </span>
              <span className={`text-base sm:text-lg font-bold block mt-0.5 ${costDetails.profitMarginPercent >= 30 ? 'text-emerald-600' : costDetails.profitMarginPercent >= 15 ? 'text-amber-600' : 'text-rose-600'}`}>
                {costDetails.profitMarginPercent.toFixed(1)}%
              </span>
              <span className="text-[10px] text-muted-foreground">
                Sobre o faturamento
              </span>
            </div>
          </div>

          <Separator />

          {/* Detalhamento dos Custos Diretos e Indiretos */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
              Composição Detalhada dos Custos
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-md bg-white border">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Shirt className="h-3.5 w-3.5 text-blue-600" />
                  Tecido / Malha
                </span>
                <span className="font-semibold text-gray-800 font-mono">
                  {formatBRL(costDetails.fabricCost)}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-md bg-white border">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Scissors className="h-3.5 w-3.5 text-amber-600" />
                  Mão de Obra (Costureira/Corte)
                </span>
                <span className="font-semibold text-gray-800 font-mono">
                  {formatBRL(costDetails.laborCost)}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-md bg-white border relative group">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                  Estamparia / DTF
                  {hasDtfCalculated && (
                    <span className="text-[9px] font-semibold bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded">
                      DTF Calc
                    </span>
                  )}
                  {hasCustomStamp && !hasDtfCalculated && (
                    <span className="text-[9px] font-semibold bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded">
                      Negociado
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-gray-800 font-mono">
                    {formatBRL(costDetails.stampCost)}
                  </span>
                  {isEditable && onCostChange && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-purple-600 hover:text-purple-800 hover:bg-purple-50"
                      title="Ajustar Silk ou Calcular DTF"
                      onClick={() => setIsStampModalOpen(true)}
                    >
                      <Calculator className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-2 rounded-md bg-white border">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Tag className="h-3.5 w-3.5 text-indigo-600" />
                  Embalagem & Aviamentos
                </span>
                <span className="font-semibold text-gray-800 font-mono">
                  {formatBRL(costDetails.accessoriesCost)}
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-md bg-white border sm:col-span-2 md:col-span-2">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <DollarSign className="h-3.5 w-3.5 text-green-600" />
                  Deduções (Impostos {costDetails.taxRatePercent}% + Taxas Financeiras {costDetails.paymentFeePercent}%)
                </span>
                <span className="font-semibold text-gray-800 font-mono">
                  {formatBRL(totalValue * ((costDetails.taxRatePercent + costDetails.paymentFeePercent) / 100))}
                </span>
              </div>
            </div>
          </div>

          {/* Diagnóstico da Rentabilidade */}
          <div className={`p-2.5 rounded-md text-xs flex items-center gap-2 border ${isHealthy ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800' : 'bg-amber-50/70 border-amber-200 text-amber-900'}`}>
            {!isHealthy ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <TrendingUp className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>
              {costDetails.profitMarginPercent >= 30
                ? 'Excelente margem de contribuição. O pedido cobrirá os custos de produção e contribuirá fortemente para o lucro líquido da empresa.'
                : costDetails.profitMarginPercent >= 15
                ? 'Margem equilibrada dentro da média padrão da confecção.'
                : 'Atenção com retrabalhos ou perdas de tecido: a margem deste pedido está apertada.'}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Modal de Ajuste de Estampa / Calculadora DTF */}
      <Dialog open={isStampModalOpen} onOpenChange={setIsStampModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-5 w-5 text-purple-600" />
              Ajuste de Estamparia & Calculadora DTF
            </DialogTitle>
            <DialogDescription className="text-xs">
              Defina o valor negociado do Silk Screen ou calcule o custo exato do DTF por metro e frete para as <strong>{qty} peças</strong> deste pedido.
            </DialogDescription>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)} className="w-full">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="silk" className="text-xs">
                🎨 Silk Screen (R$ 8,00)
              </TabsTrigger>
              <TabsTrigger value="dtf" className="text-xs">
                📐 Calculadora DTF
              </TabsTrigger>
            </TabsList>

            {/* ABA SILK SCREEN */}
            <TabsContent value="silk" className="space-y-4 pt-2">
              <div className="p-3 bg-purple-50/60 border border-purple-200 rounded-lg text-xs space-y-1">
                <p className="font-semibold text-purple-900">Regra Padrão Uai Uniformes:</p>
                <p className="text-purple-700">
                  O Silk Screen é fixado em <strong>R$ 8,00 por peça</strong> (independente de ser frente, frente e costas ou mangas). Se você negociou outro valor neste pedido, digite abaixo:
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="silk-unit-cost" className="text-xs font-medium">
                  Valor Negociado por Peça (R$)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="silk-unit-cost"
                    type="number"
                    step="0.50"
                    min="0"
                    value={silkCustomValue}
                    onChange={(e) => setSilkCustomValue(e.target.value)}
                    placeholder="8.00"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSilkCustomValue('8');
                      handleApplySilk(8.0);
                    }}
                    title="Definir para R$ 8,00 padrão"
                    className="shrink-0 text-xs"
                  >
                    Usar R$ 8,00
                  </Button>
                </div>
              </div>

              <div className="p-2.5 bg-muted/40 rounded border text-xs flex justify-between items-center">
                <span className="text-muted-foreground">Custo Total de Silk no Pedido:</span>
                <span className="font-bold text-sm font-mono text-purple-900">
                  {formatBRL((parseFloat(silkCustomValue.replace(',', '.')) || 0) * qty)}
                </span>
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetToDefault}
                  className="text-xs text-muted-foreground"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Restaurar Padrão
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleApplySilk()}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  Aplicar no Pedido
                </Button>
              </DialogFooter>
            </TabsContent>

            {/* ABA CALCULADORA DTF */}
            <TabsContent value="dtf" className="space-y-3.5 pt-2">
              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-blue-900">
                  <Ruler className="h-3.5 w-3.5 text-blue-600" />
                  Rolo DTF: 58cm de largura a R$ 50,00 o metro
                </div>
                <p className="text-blue-700 text-[11px]">
                  Fórmula: <code>((Metragem × R$ 50,00) + Frete) ÷ {qty} peças</code>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dtf-meters" className="text-xs font-medium">
                    Metragem Gasta (metros)
                  </Label>
                  <Input
                    id="dtf-meters"
                    type="number"
                    step="0.1"
                    min="0"
                    value={dtfMeters}
                    onChange={(e) => setDtfMeters(e.target.value)}
                    placeholder="Ex: 1.5"
                  />
                  <span className="text-[10px] text-muted-foreground block">
                    {parsedMeters}m × R$ 50 = {formatBRL(parsedMeters * dtfMeterPrice)}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dtf-freight" className="text-xs font-medium flex items-center gap-1">
                    <Truck className="h-3 w-3 text-muted-foreground" />
                    Frete do DTF (R$)
                  </Label>
                  <Input
                    id="dtf-freight"
                    type="number"
                    step="1"
                    min="0"
                    value={dtfFreight}
                    onChange={(e) => setDtfFreight(e.target.value)}
                    placeholder="Ex: 20.00"
                  />
                  <span className="text-[10px] text-muted-foreground block">
                    Frete total do envio
                  </span>
                </div>
              </div>

              {/* Resultado do rateio do DTF */}
              <div className="p-3 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Custo Total de DTF + Frete:</span>
                  <span className="font-semibold font-mono">{formatBRL(totalDtfCost)}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-purple-950">
                    Custo por Peça ({qty} un):
                  </span>
                  <span className="text-base font-bold font-mono text-purple-700">
                    {formatBRL(unitDtfCost)} / un
                  </span>
                </div>
              </div>

              <DialogFooter className="gap-2 sm:gap-0 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetToDefault}
                  className="text-xs text-muted-foreground"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  Restaurar Padrão
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleApplyDtf}
                  disabled={parsedMeters <= 0}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  Aplicar DTF Calculado
                </Button>
              </DialogFooter>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
