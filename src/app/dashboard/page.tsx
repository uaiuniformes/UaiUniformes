'use client';

import {
  Package,
  Scissors,
  Palette,
  Archive,
  Wrench,
  UserPlus,
  PlusCircle,
  Sheet,
  ListTodo,
  ThumbsUp,
  PackageCheck,
  DollarSign,
} from 'lucide-react';
import * as React from 'react';
import { StatsCard } from '@/components/dashboard/stats-card';
import { ProductionChart } from '@/components/dashboard/production-chart';
import { useOrders } from '@/lib/data-store';
import { internalResponsibles, cutters } from '@/components/orders/order-constants';
import type { OrderStage, Responsible } from '@/lib/types';
import { ProductionTypeChart } from '@/components/dashboard/production-type-chart';
import { Button } from '@/components/ui/button';
import { CuttingChart } from '@/components/dashboard/cutting-chart';
import { LoaderLink } from '@/components/dashboard/loader-link';

export default function DashboardPage() {
  const { orders } = useOrders();

  const inProduction = orders.filter(o => !['Finalizado', 'Entregue', 'Cancelado', 'Deletado'].includes(o.stage)).length;
  const cuttingCount = orders.filter(o => o.stage === 'Corte').length;
  const printingCount = orders.filter(o => o.stage === 'Estampagem').length;
  const separationCount = orders.filter(o => o.stage === 'Separação' || o.artSeparation === 'À Separar').length;
  const sewingCount = orders.filter(o => o.stage === 'Costura').length;
  const finishingCount = orders.filter(o => o.stage === 'Arremate').length;
  const correctionCount = orders.filter(o => o.stage === 'Reposição de Corte' || o.stage === 'Correção').length;
  const finishedCount = orders.filter(o => o.stage === 'Finalizado').length;
  const deliveredCount = orders.filter(o => o.stage === 'Entregue').length;

  const monthlyProductionData = React.useMemo(() => {
    const activeOrders = orders.filter(o => !['Entregue', 'Cancelado', 'Deletado'].includes(o.stage));
    const counts = activeOrders.reduce((acc, order) => {
      acc[order.responsible] = (acc[order.responsible] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const colors: Record<string, string> = {
      Eduardo: 'hsl(var(--chart-1))',
      Luciano: 'hsl(var(--chart-2))',
      Poliana: 'hsl(var(--chart-3))',
      Gabriel: 'hsl(var(--chart-4))',
      Larilson: 'hsl(var(--chart-5))',
      Vendedor: 'hsl(var(--muted-foreground))',
      Terceiros: 'hsl(var(--accent-foreground))',
    };
    const shortNames: Record<string, string> = {
      Eduardo: 'Edu',
      Luciano: 'Lu',
      Poliana: 'Poli',
      Gabriel: 'Gabi',
      Larilson: 'Lari',
      Vendedor: 'Vend',
      Terceiros: 'Terc',
    };
    return internalResponsibles.map((resp: Responsible) => ({
      name: shortNames[resp] || resp,
      Pedidos: counts[resp] || 0,
      fill: colors[resp] || 'hsl(var(--chart-1))',
    }));
  }, [orders]);

  const productionTypeData = React.useMemo(() => {
    const stageCounts = orders.reduce((acc, order) => {
      if (!['Entregue', 'Cancelado', 'Deletado'].includes(order.stage)) {
        acc[order.stage] = (acc[order.stage] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    const stageColors: Record<string, string> = {
      Corte: '#6B7280',
      'Reposição de Corte': '#F59E0B',
      Estampagem: '#F97316',
      Separação: '#EAB308',
      Costura: '#A855F7',
      Arremate: '#A1A1AA',
      Correção: '#EF4444',
      Finalizado: '#14B8A6',
    };
    const stageOrder: OrderStage[] = [
      'Corte',
      'Reposição de Corte',
      'Estampagem',
      'Separação',
      'Costura',
      'Arremate',
      'Correção',
      'Finalizado',
    ];
    return stageOrder
      .filter(stage => stageCounts[stage] > 0)
      .map(stage => ({
        name: stage,
        value: stageCounts[stage],
        fill: stageColors[stage] || '#CCCCCC',
      }));
  }, [orders]);

  const cuttingChartData = React.useMemo(() => {
    const counts = orders.reduce((acc, order) => {
      if (order.cutter) {
        acc[order.cutter] = (acc[order.cutter] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    const cutterColors: Record<string, string> = {
      Magda: 'hsl(var(--chart-1))',
      'Cortador Terceirizado': 'hsl(var(--chart-2))',
      'A Laser': 'hsl(var(--chart-3))',
      'Ilma Maria': 'hsl(var(--chart-4))',
    };
    return cutters.map(cutter => ({
      name: cutter,
      value: counts[cutter] || 0,
      fill: cutterColors[cutter] || 'hsl(var(--muted))',
    }));
  }, [orders]);

  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
            Painel de Produção
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitoramento em tempo real do fluxo fabril da Uai Uniformes
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <LoaderLink href="/dashboard/customers/new">
            <Button variant="outline" className="border-border hover:bg-muted/80">
              <UserPlus className="mr-2 h-4 w-4" />
              Novo Cliente
            </Button>
          </LoaderLink>
          <LoaderLink href="/dashboard/orders/new">
            <Button className="bg-gradient-to-r from-red-700 via-red-600 to-red-500 hover:from-red-800 hover:to-red-600 text-white shadow-md">
              <PlusCircle className="mr-2 h-4 w-4" />
              Novo Pedido
            </Button>
          </LoaderLink>
          <LoaderLink href="/dashboard/financial/cash-flow">
            <Button size="icon" className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm" title="Fluxo de Caixa">
              <DollarSign className="h-4 w-4" />
            </Button>
          </LoaderLink>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3 sm:gap-4 py-2">
        <StatsCard
          title="Produção Geral"
          value={inProduction}
          icon={ListTodo}
          gradient="from-red-700 via-red-600 to-rose-500"
          href="/dashboard/orders"
        />
        <StatsCard
          title="Corte"
          value={cuttingCount}
          icon={Scissors}
          gradient="from-slate-700 via-zinc-600 to-slate-500"
          href="/dashboard/cutting"
        />
        <StatsCard
          title="Estampa"
          value={printingCount}
          icon={Palette}
          gradient="from-amber-600 via-orange-500 to-amber-400"
          href="/dashboard/printing"
        />
        <StatsCard
          title="Separação"
          value={separationCount}
          icon={Package}
          gradient="from-blue-600 via-sky-500 to-cyan-400"
          href="/dashboard/separation"
        />
        <StatsCard
          title="Costura"
          value={sewingCount}
          icon={Wrench}
          gradient="from-indigo-600 via-purple-500 to-violet-400"
          href="/dashboard/sewing"
        />
        <StatsCard
          title="Arremate"
          value={finishingCount}
          icon={Archive}
          gradient="from-teal-600 via-emerald-500 to-teal-400"
          href="/dashboard/finishing"
        />
        <StatsCard
          title="Correção"
          value={correctionCount}
          icon={Sheet}
          gradient="from-rose-600 via-red-500 to-orange-500"
          href="/dashboard/correction"
        />
        <StatsCard
          title="Finalizados"
          value={finishedCount}
          icon={ThumbsUp}
          gradient="from-emerald-600 via-green-500 to-emerald-400"
          href="/dashboard/finished"
        />
        <StatsCard
          title="Entregues"
          value={deliveredCount}
          icon={PackageCheck}
          gradient="from-blue-700 via-indigo-600 to-sky-500"
          href="/dashboard/delivered"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6 pb-6">
        <ProductionChart data={monthlyProductionData} />
        <CuttingChart data={cuttingChartData} />
        <ProductionTypeChart data={productionTypeData} />
      </div>
    </>
  );
}
