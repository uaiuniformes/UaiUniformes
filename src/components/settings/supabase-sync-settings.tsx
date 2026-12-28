'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Cloud,
  CloudUpload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Database,
  LogIn,
} from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { dataStore } from '@/lib/data-store';
import { pushLocalSnapshotToSupabase } from '@/lib/supabase/sync';
import { SUPABASE_PROJECT_ID, SUPABASE_URL } from '@/lib/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { LoaderLink } from '@/components/dashboard/loader-link';

export function SupabaseSyncSettings() {
  const { toast } = useToast();
  const { user, isAdmin, isConfigured, syncStatus, refreshSync } = useAuth();
  const [isMigrating, setIsMigrating] = React.useState(false);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [copiedPath, setCopiedPath] = React.useState(false);

  const localCounts = React.useMemo(() => {
    if (typeof window === 'undefined') {
      return { customers: 0, orders: 0, quotes: 0, users: 0, cashFlow: 0, inventory: 0 };
    }
    return {
      customers: dataStore.getCustomers().length,
      orders: dataStore.getOrders().length,
      quotes: dataStore.getQuotes().length,
      users: dataStore.getUsers().length,
      cashFlow: dataStore.getCashFlowRecords().length,
      inventory: dataStore.getInventory().length,
    };
  }, [syncStatus.lastSyncedAt]);

  const handleMigrate = async () => {
    setIsMigrating(true);
    try {
      const result = await pushLocalSnapshotToSupabase({
        customers: dataStore.getCustomers(),
        orders: dataStore.getOrders(),
        quotes: dataStore.getQuotes(),
        users: dataStore.getUsers(),
        cashFlow: dataStore.getCashFlowRecords(),
        inventory: dataStore.getInventory(),
        settings: dataStore.getSettingsCategories(),
        costRates: dataStore.getCostRates(),
      });
      toast({
        title: result.ok ? 'Migração concluída!' : 'Atenção na migração',
        description: result.message,
        variant: result.ok ? 'default' : 'destructive',
      });
    } finally {
      setIsMigrating(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const ok = await refreshSync();
      toast({
        title: ok ? 'Dados atualizados!' : 'Não foi possível atualizar',
        description: ok
          ? 'Os dados do sistema foram recarregados da nuvem.'
          : 'Verifique seu login de administrador e se as tabelas erp_* já foram criadas.',
        variant: ok ? 'default' : 'destructive',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCopySqlPath = () => {
    navigator.clipboard?.writeText('supabase/migrations/20261228000000_erp_integration.sql');
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 2000);
    toast({
      title: 'Caminho copiado!',
      description: 'Abra o arquivo supabase/migrations/20261228000000_erp_integration.sql e cole no SQL Editor do Supabase.',
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="h-5 w-5 text-primary" />
                Conexão com Supabase (Site + Produção)
              </CardTitle>
              <CardDescription>
                Banco de dados em nuvem compartilhado com o site público da Uai Uniformes.
              </CardDescription>
            </div>
            <Badge
              variant={
                syncStatus.state === 'synced'
                  ? 'default'
                  : syncStatus.state === 'missing_tables'
                  ? 'secondary'
                  : 'outline'
              }
              className="w-fit"
            >
              {syncStatus.state === 'synced' && 'Sincronizado'}
              {syncStatus.state === 'syncing' && 'Sincronizando...'}
              {syncStatus.state === 'missing_tables' && 'SQL Pendente'}
              {syncStatus.state === 'unauthenticated' && 'Aguardando Login'}
              {syncStatus.state === 'forbidden' && 'Sem Permissão Admin'}
              {syncStatus.state === 'disconnected' && 'Não Configurado'}
              {syncStatus.state === 'error' && 'Erro de Conexão'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border p-3 bg-muted/20">
              <p className="text-xs text-muted-foreground">Projeto Supabase</p>
              <p className="font-mono font-semibold truncate">
                {SUPABASE_PROJECT_ID || 'Não definido'}
              </p>
              {SUPABASE_URL && (
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">{SUPABASE_URL}</p>
              )}
            </div>
            <div className="rounded-lg border p-3 bg-muted/20">
              <p className="text-xs text-muted-foreground">Conta Autenticada</p>
              <p className="font-semibold truncate">{user?.email || 'Nenhuma (modo local)'}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Permissão:{' '}
                {user ? (isAdmin ? 'Administrador (acesso completo)' : 'Usuário comum (sem acesso ERP)') : 'Offline'}
              </p>
            </div>
          </div>

          <Alert variant={syncStatus.state === 'error' || syncStatus.state === 'forbidden' ? 'destructive' : 'default'}>
            {syncStatus.state === 'synced' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
            <AlertTitle>Status da Sincronização</AlertTitle>
            <AlertDescription>
              {syncStatus.message}
              {syncStatus.lastSyncedAt && (
                <span className="block text-xs mt-1 opacity-80">
                  Última atualização: {new Date(syncStatus.lastSyncedAt).toLocaleString('pt-BR')}
                </span>
              )}
            </AlertDescription>
          </Alert>

          {!user && isConfigured && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed p-4 bg-muted/10">
              <div className="text-sm">
                <p className="font-medium">Entre com a conta admin do Supabase</p>
                <p className="text-xs text-muted-foreground">
                  Use a mesma conta do painel do site (ex: uaiuniformesbr@gmail.com) para liberar a nuvem.
                </p>
              </div>
              <LoaderLink href="/">
                <Button size="sm">
                  <LogIn className="mr-2 h-4 w-4" />
                  Fazer Login
                </Button>
              </LoaderLink>
            </div>
          )}

          {/* Comparativo Local vs Nuvem */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Resumo de Registros (Local × Nuvem)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { label: 'Pedidos', local: localCounts.orders, cloud: syncStatus.cloudCounts?.orders },
                { label: 'Clientes', local: localCounts.customers, cloud: syncStatus.cloudCounts?.customers },
                { label: 'Orçamentos ERP', local: localCounts.quotes, cloud: syncStatus.cloudCounts?.quotes },
                { label: 'Orçamentos Site', local: '—', cloud: syncStatus.cloudCounts?.siteOrcamentos },
                { label: 'Usuários', local: localCounts.users, cloud: syncStatus.cloudCounts?.users },
                { label: 'Estoque', local: localCounts.inventory, cloud: syncStatus.cloudCounts?.inventory },
                { label: 'Dias de Caixa', local: localCounts.cashFlow, cloud: syncStatus.cloudCounts?.cashFlow },
              ].map((row) => (
                <div key={row.label} className="rounded-md border p-2.5 bg-background">
                  <p className="text-muted-foreground">{row.label}</p>
                  <p className="font-semibold text-sm mt-0.5">
                    {row.local} <span className="text-muted-foreground font-normal">/</span>{' '}
                    <span className="text-primary">{row.cloud ?? '—'}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              onClick={handleMigrate}
              disabled={!isAdmin || isMigrating || isRefreshing}
            >
              <CloudUpload className="mr-2 h-4 w-4" />
              {isMigrating ? 'Enviando...' : 'Enviar dados locais para a nuvem'}
            </Button>
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={!isAdmin || isRefreshing || isMigrating}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Recarregar da nuvem
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Passo a passo para ativar no Supabase</CardTitle>
          <CardDescription>
            As tabelas do site público não são alteradas. Apenas criamos tabelas <code>erp_*</code> e o bucket <code>erp-media</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
            <li>
              Acesse o painel do projeto <strong className="text-foreground">{SUPABASE_PROJECT_ID || 'Supabase'}</strong> e abra o <strong className="text-foreground">SQL Editor</strong>.
            </li>
            <li>
              Abra o arquivo <code className="bg-muted px-1.5 py-0.5 rounded text-xs">supabase/migrations/20261228000000_erp_integration.sql</code>, cole o conteúdo e clique em <strong className="text-foreground">Run</strong>.
            </li>
            <li>
              Faça login neste sistema com a conta administradora (<code className="bg-muted px-1.5 py-0.5 rounded text-xs">uaiuniformesbr@gmail.com</code>).
            </li>
            <li>
              Clique em <strong className="text-foreground">&ldquo;Enviar dados locais para a nuvem&rdquo;</strong> acima para migrar seus pedidos, clientes, custos, estoque e caixa.
            </li>
          </ol>
          <Button variant="secondary" size="sm" onClick={handleCopySqlPath}>
            {copiedPath ? <Check className="mr-2 h-4 w-4 text-emerald-600" /> : <Copy className="mr-2 h-4 w-4" />}
            {copiedPath ? 'Caminho copiado' : 'Copiar caminho do arquivo SQL'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

