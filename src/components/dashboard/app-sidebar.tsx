'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { LoaderLink } from './loader-link';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/logo';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  LayoutDashboard,
  Layers,
  PlusCircle,
  Users,
  Warehouse,
  DollarSign,
  FileSpreadsheet,
  Scissors,
  Palette,
  Boxes,
  Shirt,
  CheckCircle2,
  AlertTriangle,
  PackageCheck,
  Truck,
  TrendingUp,
  FileBarChart,
  FileText,
  BarChart3,
  UserCheck,
  XCircle,
  Trash2,
  Settings,
  X,
  LogOut,
} from 'lucide-react';

interface AppSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  exact?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: 'Visão Geral',
    items: [
      {
        title: 'Painel Principal',
        href: '/dashboard',
        icon: LayoutDashboard,
        exact: true,
      },
    ],
  },
  {
    title: 'Operação & Pedidos',
    items: [
      {
        title: 'Produção Geral',
        href: '/dashboard/orders',
        icon: Layers,
      },
      {
        title: 'Novo Pedido',
        href: '/dashboard/orders/new',
        icon: PlusCircle,
        badge: 'Novo',
      },
      {
        title: 'Clientes',
        href: '/dashboard/customers',
        icon: Users,
      },
      {
        title: 'Estoque & Materiais',
        href: '/dashboard/inventory',
        icon: Warehouse,
      },
      {
        title: 'Financeiro (Caixa)',
        href: '/dashboard/financial/cash-flow',
        icon: DollarSign,
      },
      {
        title: 'Orçamentos',
        href: '/dashboard/quotes',
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    title: 'Fases da Fábrica',
    items: [
      {
        title: '1. Corte',
        href: '/dashboard/cutting',
        icon: Scissors,
      },
      {
        title: '2. Estampa / Silk',
        href: '/dashboard/printing',
        icon: Palette,
      },
      {
        title: '3. Separação',
        href: '/dashboard/separation',
        icon: Boxes,
      },
      {
        title: '4. Costura',
        href: '/dashboard/sewing',
        icon: Shirt,
      },
      {
        title: '5. Arremate',
        href: '/dashboard/finishing',
        icon: CheckCircle2,
      },
      {
        title: '6. Correção',
        href: '/dashboard/correction',
        icon: AlertTriangle,
      },
      {
        title: '7. Finalizados',
        href: '/dashboard/finished',
        icon: PackageCheck,
      },
      {
        title: '8. Entregues',
        href: '/dashboard/delivered',
        icon: Truck,
      },
    ],
  },
  {
    title: 'Relatórios Gerenciais',
    items: [
      {
        title: 'Vendas & Produção',
        href: '/dashboard/reports/production',
        icon: TrendingUp,
      },
      {
        title: 'Relatório de Corte',
        href: '/dashboard/reports/cutting',
        icon: FileBarChart,
      },
      {
        title: 'Relatório de Costura',
        href: '/dashboard/reports/sewing',
        icon: FileText,
      },
      {
        title: 'Relatório de Caixa',
        href: '/dashboard/reports/cash-flow',
        icon: BarChart3,
      },
    ],
  },
  {
    title: 'Sistema & Cadastros',
    items: [
      {
        title: 'Funcionários / Equipe',
        href: '/dashboard/employees',
        icon: UserCheck,
      },
      {
        title: 'Pedidos Cancelados',
        href: '/dashboard/canceled',
        icon: XCircle,
      },
      {
        title: 'Lixeira (Deletados)',
        href: '/dashboard/deleted',
        icon: Trash2,
      },
      {
        title: 'Configurações',
        href: '/dashboard/settings',
        icon: Settings,
      },
    ],
  },
];

export function AppSidebar({ isOpen, onClose }: AppSidebarProps) {
  const pathname = usePathname();

  // Fecha no Escape
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isActive = (href: string, exact?: boolean) => {
    if (exact) {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Backdrop com desfoque elegante */}
      <div
        className={cn(
          'fixed inset-0 z-50 bg-black/40 backdrop-blur-xs transition-opacity duration-300 no-print',
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Painel Lateral da Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-76 sm:w-80 flex-col bg-white dark:bg-zinc-950 border-r border-border shadow-2xl transition-transform duration-300 ease-in-out no-print',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Menu Lateral de Navegação"
      >
        {/* Cabeçalho da Sidebar */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-border/80 bg-slate-50/70 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <Logo className="h-8" />
            <div className="flex flex-col">
              <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Menu de Navegação
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full"
            title="Fechar menu"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Fechar</span>
          </Button>
        </div>

        {/* Lista de Navegação com Scroll */}
        <ScrollArea className="flex-1 py-3 px-3">
          <div className="space-y-5 pb-6">
            {navSections.map((section) => (
              <div key={section.title} className="space-y-1">
                <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 mb-1.5">
                  {section.title}
                </p>

                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const active = isActive(item.href, item.exact);
                    const Icon = item.icon;

                    return (
                      <LoaderLink
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={cn(
                          'group flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150',
                          active
                            ? 'bg-red-50 text-red-700 font-semibold shadow-xs dark:bg-red-950/40 dark:text-red-300'
                            : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800/60'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              active ? 'text-red-600 dark:text-red-400' : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-zinc-200'
                            )}
                          />
                          <span className="truncate">{item.title}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {item.badge && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] px-1.5 py-0 bg-red-100 text-red-700 border-none dark:bg-red-900/40 dark:text-red-300 font-semibold"
                            >
                              {item.badge}
                            </Badge>
                          )}
                          {active && (
                            <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
                          )}
                        </div>
                      </LoaderLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Rodapé da Sidebar */}
        <div className="border-t border-border/80 p-3 bg-slate-50/60 dark:bg-zinc-900/40">
          <LoaderLink
            href="/"
            onClick={onClose}
            className="flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors border border-red-200/60 dark:border-red-900/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair do Sistema</span>
          </LoaderLink>
        </div>
      </aside>
    </>
  );
}
