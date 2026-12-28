'use client';

import * as React from 'react';
import { Logo } from '@/components/logo';
import { UserNav } from '@/components/dashboard/user-nav';
import { AppSidebar } from '@/components/dashboard/app-sidebar';
import { HelpWidget } from '@/components/dashboard/help-widget';
import { useAuth } from '@/components/auth/auth-provider';
import { LoaderLink } from '@/components/dashboard/loader-link';
import { Menu } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface DashboardShellProps {
  children: React.ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const { syncStatus } = useAuth();

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  const statusMeta =
    syncStatus.state === 'synced'
      ? { label: 'Nuvem Sincronizada', dot: 'bg-emerald-500', ping: 'bg-emerald-400', box: 'bg-emerald-50 border-emerald-200/80 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300' }
      : syncStatus.state === 'syncing'
      ? { label: 'Sincronizando...', dot: 'bg-blue-500', ping: 'bg-blue-400', box: 'bg-blue-50 border-blue-200/80 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800/60 dark:text-blue-300' }
      : syncStatus.state === 'missing_tables'
      ? { label: 'SQL Pendente', dot: 'bg-amber-500', ping: 'bg-amber-400', box: 'bg-amber-50 border-amber-200/80 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-300' }
      : syncStatus.state === 'error' || syncStatus.state === 'forbidden'
      ? { label: 'Atenção Nuvem', dot: 'bg-red-500', ping: 'bg-red-400', box: 'bg-red-50 border-red-200/80 text-red-700 dark:bg-red-950/40 dark:border-red-800/60 dark:text-red-300' }
      : { label: 'Modo Local', dot: 'bg-slate-400', ping: 'bg-slate-300', box: 'bg-slate-100 border-slate-200 text-slate-600 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300' };

  return (
    <div className="flex min-h-screen w-full flex-col bg-slate-50/60 dark:bg-zinc-950">
      {/* Sidebar Lateral com todos os acessos do sistema */}
      <AppSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Header Superior Limpo (Sem a barra de ferramentas confusa) */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border/80 bg-white/95 px-4 md:px-6 shadow-xs backdrop-blur-sm dark:bg-zinc-900/90 no-print">
        {/* Logo da UAI clicável para abrir/fechar o menu lateral */}
        <div className="flex items-center gap-3">
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="group relative flex items-center gap-2.5 px-2 py-1.5 rounded-xl border border-transparent hover:border-border hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 transition-all duration-200 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-red-500/20"
                  aria-label="Abrir ou fechar o menu lateral"
                >
                  <Logo className="h-8 transition-transform group-hover:scale-105" />
                  
                  {/* Indicador visual de menu lateral ao lado da logo */}
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 group-hover:bg-red-50 group-hover:text-red-600 transition-colors">
                    <Menu className="h-4 w-4" />
                    <span className="text-xs font-semibold hidden sm:inline">Menu</span>
                  </div>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="start">
                <p className="text-xs">Clique na logo para abrir ou fechar o menu lateral</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Lado Direito: Status da Fábrica e Usuário */}
        <div className="flex items-center gap-3">
          {/* Status badge: Sincronização Supabase */}
          <LoaderLink href="/dashboard/settings?tab=supabase">
            <div className={`hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full border text-xs font-medium cursor-pointer hover:opacity-90 transition ${statusMeta.box}`}>
              <span className="relative flex h-2 w-2">
                {(syncStatus.state === 'synced' || syncStatus.state === 'syncing') && (
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${statusMeta.ping}`}></span>
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${statusMeta.dot}`}></span>
              </span>
              {statusMeta.label}
            </div>
          </LoaderLink>

          <UserNav />
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-6 md:p-6 lg:p-8">
        {children}
      </main>

      <div className="no-print">
        <HelpWidget />
      </div>
    </div>
  );
}
