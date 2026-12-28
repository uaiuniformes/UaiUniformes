'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  DollarSign,
  Scissors,
  Shirt,
  Palette,
  Package,
  Percent,
  RotateCcw,
  Save,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  Info,
  Sparkles,
} from 'lucide-react';
import { dataStore, type CostRates } from '@/lib/data-store';
import { DEFAULT_COST_RATES } from '@/lib/cost-calculator';
import { useToast } from '@/hooks/use-toast';

export function CostRatesSettings() {
  const { toast } = useToast();
  const [rates, setRates] = useState<CostRates>(() => dataStore.getCostRates());
  const [searchTerm, setSearchTerm] = useState('');
  const [hasChanges, setHasChanges] = useState(false);

  // Modal para adicionar novo item
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addCategory, setAddCategory] = useState<'fabric' | 'labor' | 'stamp'>('fabric');
  const [newItemName, setNewItemName] = useState('');
  const [newItemCost, setNewItemCost] = useState('');

  useEffect(() => {
    setRates(dataStore.getCostRates());
  }, []);

  const handleFabricCostChange = (material: string, val: number) => {
    setRates((prev) => ({
      ...prev,
      fabricByMaterial: {
        ...prev.fabricByMaterial,
        [material]: Math.max(0, val),
      },
    }));
    setHasChanges(true);
  };

  const handleLaborCostChange = (model: string, val: number) => {
    setRates((prev) => ({
      ...prev,
      laborByModel: {
        ...prev.laborByModel,
        [model]: Math.max(0, val),
      },
    }));
    setHasChanges(true);
  };

  const handleStampCostChange = (type: string, val: number) => {
    setRates((prev) => ({
      ...prev,
      stampByType: {
        ...prev.stampByType,
        [type]: Math.max(0, val),
      },
    }));
    setHasChanges(true);
  };

  const handleAccessoryCostChange = (model: string, val: number) => {
    setRates((prev) => ({
      ...prev,
      accessoriesByModel: {
        ...prev.accessoriesByModel,
        [model]: Math.max(0, val),
      },
    }));
    setHasChanges(true);
  };

  const handleTaxChange = (val: number) => {
    setRates((prev) => ({ ...prev, defaultTaxPercent: Math.max(0, val) }));
    setHasChanges(true);
  };

  const handleFeeChange = (val: number) => {
    setRates((prev) => ({ ...prev, defaultPaymentFeePercent: Math.max(0, val) }));
    setHasChanges(true);
  };

  const handleGeneralAccessoryChange = (val: number) => {
    setRates((prev) => ({ ...prev, defaultGeneralAccessory: Math.max(0, val) }));
    setHasChanges(true);
  };

  const handleSave = () => {
    dataStore.saveCostRates(rates);
    setHasChanges(false);
    toast({
      title: 'Tabela de Custos Salva!',
      description: 'Todos os pedidos em aberto e futuros agora utilizam estes novos custos base para cálculo de CMV/CPV.',
    });
  };

  const handleReset = () => {
    const defaultVals = dataStore.resetCostRates();
    setRates(defaultVals);
    setHasChanges(false);
    toast({
      title: 'Valores Padrão Restaurados',
      description: 'A tabela de custos foi redefinida para as referências originais de confecção.',
    });
  };

  const handleAddNewItem = () => {
    const trimmed = newItemName.trim();
    const cost = parseFloat(newItemCost.replace(',', '.')) || 0;
    if (!trimmed) return;

    if (addCategory === 'fabric') {
      setRates((prev) => ({
        ...prev,
        fabricByMaterial: { ...prev.fabricByMaterial, [trimmed]: cost },
      }));
    } else if (addCategory === 'labor') {
      setRates((prev) => ({
        ...prev,
        laborByModel: { ...prev.laborByModel, [trimmed]: cost },
      }));
    } else if (addCategory === 'stamp') {
      setRates((prev) => ({
        ...prev,
        stampByType: { ...prev.stampByType, [trimmed]: cost },
      }));
    }

    setHasChanges(true);
    setIsAddModalOpen(false);
    setNewItemName('');
    setNewItemCost('');
    toast({
      title: 'Item adicionado à tabela!',
      description: `"${trimmed}" adicionado com custo de R$ ${cost.toFixed(2)}.`,
    });
  };

  const handleDeleteItem = (category: 'fabric' | 'labor' | 'stamp', key: string) => {
    setRates((prev) => {
      const copy = { ...prev };
      if (category === 'fabric') {
        const fabrics = { ...copy.fabricByMaterial };
        delete fabrics[key];
        copy.fabricByMaterial = fabrics;
      } else if (category === 'labor') {
        const labor = { ...copy.laborByModel };
        delete labor[key];
        copy.laborByModel = labor;
      } else if (category === 'stamp') {
        const stamps = { ...copy.stampByType };
        delete stamps[key];
        copy.stampByType = stamps;
      }
      return copy;
    });
    setHasChanges(true);
  };

  // Filtragem de tecidos
  const filteredFabrics = Object.entries(rates.fabricByMaterial || {}).filter(([mat]) =>
    mat.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <Card className="border-red-200/80 bg-gradient-to-r from-red-50/50 via-white to-slate-50 dark:from-red-950/20 dark:to-zinc-900">
        <CardContent className="p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-red-600 text-white shadow-xs">
                <DollarSign className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold tracking-tight">Custos Base da Mercadoria Vendida (CPV / CMV)</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Defina aqui os custos unitários de <strong>tecidos</strong>, <strong>mão de obra</strong>, <strong>estampas</strong>, <strong>aviamentos</strong> e <strong>impostos</strong>. O sistema utiliza estes valores automaticamente para calcular o lucro líquido real e a margem de cada pedido.
            </p>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar Padrões
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Restaurar Valores Padrão?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação redefinirá todos os custos de tecido, mão de obra, estamparia e taxas para as médias originais de fábrica. Quaisquer valores personalizados serão substituídos.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleReset} className="bg-red-600 hover:bg-red-700">
                    Restaurar Padrões
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Button
              onClick={handleSave}
              className={`gap-2 text-xs font-semibold ${
                hasChanges ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse' : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              <Save className="w-4 h-4" />
              {hasChanges ? 'Salvar Alterações *' : 'Tabela Salva'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs com as 4 categorias de custos */}
      <Tabs defaultValue="fabrics" className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full h-auto p-1 bg-muted/60">
          <TabsTrigger value="fabrics" className="gap-1.5 py-2 text-xs font-semibold">
            <Shirt className="w-3.5 h-3.5 text-primary" />
            Tecidos / Malhas
          </TabsTrigger>
          <TabsTrigger value="labor" className="gap-1.5 py-2 text-xs font-semibold">
            <Scissors className="w-3.5 h-3.5 text-primary" />
            Mão de Obra
          </TabsTrigger>
          <TabsTrigger value="stamps" className="gap-1.5 py-2 text-xs font-semibold">
            <Palette className="w-3.5 h-3.5 text-primary" />
            Estamparia / DTF
          </TabsTrigger>
          <TabsTrigger value="taxes" className="gap-1.5 py-2 text-xs font-semibold">
            <Percent className="w-3.5 h-3.5 text-primary" />
            Aviamentos & Taxas
          </TabsTrigger>
        </TabsList>

        {/* 1. TECIDOS & MALHAS */}
        <TabsContent value="fabrics" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Shirt className="w-4 h-4 text-primary" />
                  Custo Médio de Tecido por Peça (R$)
                </CardTitle>
                <CardDescription className="text-xs">
                  Custo médio de matéria-prima gasto por peça confeccionada (baseado em consumo médio e preço por kg/metro).
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-44">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Filtrar tecido..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => {
                    setAddCategory('fabric');
                    setIsAddModalOpen(true);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo Tecido
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredFabrics.map(([material, cost]) => (
                  <div
                    key={material}
                    className="flex items-center justify-between p-2.5 rounded-lg border bg-card hover:bg-muted/30 transition-colors gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold block truncate text-foreground" title={material}>
                        {material}
                      </span>
                      <span className="text-[10px] text-muted-foreground">R$ / peça</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="relative w-24">
                        <span className="absolute left-2 top-1.5 text-xs text-muted-foreground font-mono">R$</span>
                        <Input
                          type="number"
                          step="0.10"
                          min="0"
                          value={cost}
                          onChange={(e) => handleFabricCostChange(material, parseFloat(e.target.value) || 0)}
                          className="h-8 pl-8 pr-1.5 text-right font-mono text-xs font-semibold"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteItem('fabric', material)}
                        title="Remover tecido"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. MÃO DE OBRA DIRETA */}
        <TabsContent value="labor" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Scissors className="w-4 h-4 text-primary" />
                  Mão de Obra Direta por Modelo (R$ / Peça)
                </CardTitle>
                <CardDescription className="text-xs">
                  Soma do custo unitário de produção: <strong>Corte</strong> + <strong>Costura / Facção</strong> + <strong>Arremate / Limpeza</strong>.
                </CardDescription>
              </div>

              <Button
                size="sm"
                className="h-8 text-xs gap-1.5 self-start sm:self-auto"
                onClick={() => {
                  setAddCategory('labor');
                  setIsAddModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Novo Modelo
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(rates.laborByModel || {}).map(([model, cost]) => (
                  <div
                    key={model}
                    className="flex items-center justify-between p-2.5 rounded-lg border bg-card hover:bg-muted/30 transition-colors gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold block truncate text-foreground" title={model}>
                        {model}
                      </span>
                      <span className="text-[10px] text-muted-foreground">Corte + Costura + Acabamento</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="relative w-24">
                        <span className="absolute left-2 top-1.5 text-xs text-muted-foreground font-mono">R$</span>
                        <Input
                          type="number"
                          step="0.10"
                          min="0"
                          value={cost}
                          onChange={(e) => handleLaborCostChange(model, parseFloat(e.target.value) || 0)}
                          className="h-8 pl-8 pr-1.5 text-right font-mono text-xs font-semibold"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteItem('labor', model)}
                        title="Remover modelo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. ESTAMPARIA & TÉCNICAS */}
        <TabsContent value="stamps" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Palette className="w-4 h-4 text-primary" />
                  Custo de Estamparia & Personalização (R$ / Aplicação)
                </CardTitle>
                <CardDescription className="text-xs">
                  Valores base de serigrafia, DTF, bordados e sublimação.
                </CardDescription>
              </div>

              <Button
                size="sm"
                className="h-8 text-xs gap-1.5 self-start sm:self-auto"
                onClick={() => {
                  setAddCategory('stamp');
                  setIsAddModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Nova Técnica
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-lg space-y-1">
                  <span className="font-bold text-purple-900 block flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    Regra do Silk Screen: R$ 8,00 / peça
                  </span>
                  <p className="text-purple-700 text-[11px]">
                    Considerado <strong>R$ 8,00 por peça</strong> independente do número de locais (só frente, frente e costas ou mangas). No formulário do pedido você pode editar o valor negociado livremente.
                  </p>
                </div>

                <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-1">
                  <span className="font-bold text-blue-900 block flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-blue-600" />
                    DTF Têxtil: R$ 50,00 o metro linear (58cm)
                  </span>
                  <p className="text-blue-700 text-[11px]">
                    Nos pedidos, a <strong>Calculadora de DTF</strong> calcula automaticamente: <code>((Metros × R$ 50) + Frete) ÷ Quantidade</code> para encontrar o valor exato por peça.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(rates.stampByType || {}).map(([type, cost]) => (
                  <div
                    key={type}
                    className="flex items-center justify-between p-2.5 rounded-lg border bg-card hover:bg-muted/30 transition-colors gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold block truncate text-foreground" title={type}>
                        {type}
                      </span>
                      <span className="text-[10px] text-muted-foreground">R$ / estampa</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="relative w-24">
                        <span className="absolute left-2 top-1.5 text-xs text-muted-foreground font-mono">R$</span>
                        <Input
                          type="number"
                          step="0.10"
                          min="0"
                          value={cost}
                          onChange={(e) => handleStampCostChange(type, parseFloat(e.target.value) || 0)}
                          className="h-8 pl-8 pr-1.5 text-right font-mono text-xs font-semibold"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteItem('stamp', type)}
                        title="Remover estampa"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. AVIAMENTOS, IMPOSTOS E TAXAS */}
        <TabsContent value="taxes" className="space-y-4 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Impostos e Taxas Financeiras */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Percent className="w-4 h-4 text-primary" />
                  Impostos & Taxas Financeiras (%)
                </CardTitle>
                <CardDescription className="text-xs">
                  Percentuais deduzidos sobre o faturamento bruto para compor a margem de contribuição.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div>
                    <Label className="text-xs font-bold">Imposto Médio (Simples Nacional)</Label>
                    <p className="text-[11px] text-muted-foreground">Alíquota efetiva média sobre a nota</p>
                  </div>
                  <div className="relative w-28">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={rates.defaultTaxPercent}
                      onChange={(e) => handleTaxChange(parseFloat(e.target.value) || 0)}
                      className="h-8 pr-7 text-right font-mono text-xs font-semibold"
                    />
                    <span className="absolute right-2 top-1.5 text-xs text-muted-foreground font-mono">%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div>
                    <Label className="text-xs font-bold">Taxa Financeira / Cartão</Label>
                    <p className="text-[11px] text-muted-foreground">Custo médio de máquina/PIX/antecipação</p>
                  </div>
                  <div className="relative w-28">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={rates.defaultPaymentFeePercent}
                      onChange={(e) => handleFeeChange(parseFloat(e.target.value) || 0)}
                      className="h-8 pr-7 text-right font-mono text-xs font-semibold"
                    />
                    <span className="absolute right-2 top-1.5 text-xs text-muted-foreground font-mono">%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div>
                    <Label className="text-xs font-bold">Aviamentos Gerais por Peça</Label>
                    <p className="text-[11px] text-muted-foreground">Linha, saquinho individual, etiqueta e tag</p>
                  </div>
                  <div className="relative w-28">
                    <span className="absolute left-2 top-1.5 text-xs text-muted-foreground font-mono">R$</span>
                    <Input
                      type="number"
                      step="0.10"
                      min="0"
                      value={rates.defaultGeneralAccessory}
                      onChange={(e) => handleGeneralAccessoryChange(parseFloat(e.target.value) || 0)}
                      className="h-8 pl-8 pr-2 text-right font-mono text-xs font-semibold"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Aviamentos Específicos por Modelo */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="w-4 h-4 text-primary" />
                  Aviamentos Específicos por Modelo (R$)
                </CardTitle>
                <CardDescription className="text-xs">
                  Custo adicional de golas retilíneas, punhos, zíperes ou botões em modelos diferenciados.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {Object.entries(rates.accessoriesByModel || {}).map(([model, cost]) => (
                  <div key={model} className="flex items-center justify-between p-2.5 rounded-lg border bg-card">
                    <div>
                      <span className="text-xs font-semibold block">{model}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {model === 'Polo' ? 'Gola retilínea + punhos + botões' : model === 'Jaqueta' ? 'Zíper + elásticos' : 'Aviamentos especiais'}
                      </span>
                    </div>
                    <div className="relative w-28">
                      <span className="absolute left-2 top-1.5 text-xs text-muted-foreground font-mono">R$</span>
                      <Input
                        type="number"
                        step="0.10"
                        min="0"
                        value={cost}
                        onChange={(e) => handleAccessoryCostChange(model, parseFloat(e.target.value) || 0)}
                        className="h-8 pl-8 pr-2 text-right font-mono text-xs font-semibold"
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal para adicionar novo item */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {addCategory === 'fabric' && 'Adicionar Novo Tecido / Malha'}
              {addCategory === 'labor' && 'Adicionar Novo Modelo de Mão de Obra'}
              {addCategory === 'stamp' && 'Adicionar Nova Técnica de Estampa'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Informe o nome e o custo estimado unitário em reais (R$).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="new-item-name">Nome do Item</Label>
              <Input
                id="new-item-name"
                placeholder="Ex: Microfibra, Bordado Laser, etc."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="new-item-cost">Custo Estimado (R$ por peça)</Label>
              <Input
                id="new-item-cost"
                type="number"
                step="0.10"
                min="0"
                placeholder="Ex: 12.50"
                value={newItemCost}
                onChange={(e) => setNewItemCost(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAddNewItem} disabled={!newItemName.trim()}>
              Adicionar à Tabela
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
