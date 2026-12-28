'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Search,
  RefreshCw,
  Download,
  Eye,
  Trash2,
  ArrowRightCircle,
  Phone,
  Mail,
  Building2,
  Loader2,
  Globe,
  LogIn,
} from 'lucide-react';
import { useAuth } from '@/components/auth/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { dataStore } from '@/lib/data-store';
import {
  deleteSiteOrcamento,
  fetchSiteOrcamentos,
  prepareSiteArteForOrder,
  updateSiteOrcamentoStatus,
} from '@/lib/supabase/sync';
import { getSiteArteSignedUrl } from '@/lib/supabase/storage';
import type { SiteOrcamento } from '@/lib/supabase/types';
import { LoaderLink } from '@/components/dashboard/loader-link';

const STATUS_OPTIONS = [
  { value: 'parcial', label: 'Parcial (lead)' },
  { value: 'novo', label: 'Novo' },
  { value: 'em_analise', label: 'Em análise' },
  { value: 'respondido', label: 'Respondido' },
  { value: 'fechado', label: 'Fechado' },
];

const TABS = [
  { key: 'todos', label: 'Todos' },
  { key: 'parcial', label: 'Parciais' },
  { key: 'novo', label: 'Novos' },
  { key: 'em_analise', label: 'Em análise' },
  { key: 'respondido', label: 'Respondidos' },
  { key: 'fechado', label: 'Fechados' },
];

function statusBadgeClass(status: string) {
  switch (status) {
    case 'parcial':
      return 'bg-orange-500/10 text-orange-700 border-orange-500/30';
    case 'novo':
      return 'bg-blue-500/10 text-blue-700 border-blue-500/30';
    case 'em_analise':
      return 'bg-amber-500/10 text-amber-700 border-amber-500/30';
    case 'respondido':
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30';
    case 'fechado':
      return 'bg-slate-500/10 text-slate-700 border-slate-500/30';
    default:
      return '';
  }
}

export function SiteOrcamentosTab() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, isAdmin, isConfigured } = useAuth();

  const [orcamentos, setOrcamentos] = React.useState<SiteOrcamento[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState('todos');
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<SiteOrcamento | null>(null);
  const [convertingId, setConvertingId] = React.useState<string | null>(null);

  const loadOrcamentos = React.useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await fetchSiteOrcamentos();
    if (err) {
      setError(err);
    } else {
      setOrcamentos(data);
    }
    setLoading(false);
  }, [isAdmin]);

  React.useEffect(() => {
    void loadOrcamentos();
    const onRealtime = () => void loadOrcamentos();
    window.addEventListener('uai_site_orcamentos_change', onRealtime);
    return () => window.removeEventListener('uai_site_orcamentos_change', onRealtime);
  }, [loadOrcamentos]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return orcamentos.filter((o) => {
      if (activeTab !== 'todos' && o.status !== activeTab) return false;
      if (!q) return true;
      return (
        o.empresa?.toLowerCase().includes(q) ||
        o.responsavel?.toLowerCase().includes(q) ||
        o.whatsapp?.toLowerCase().includes(q) ||
        o.email?.toLowerCase().includes(q) ||
        o.modelo?.toLowerCase().includes(q) ||
        o.material?.toLowerCase().includes(q) ||
        o.categoria?.toLowerCase().includes(q)
      );
    });
  }, [orcamentos, activeTab, search]);

  const handleStatusChange = async (id: string, status: string) => {
    const { ok, error: err } = await updateSiteOrcamentoStatus(id, status);
    if (!ok) {
      toast({
        title: 'Erro ao atualizar status',
        description: err || 'Tente novamente.',
        variant: 'destructive',
      });
      return;
    }
    setOrcamentos((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    if (selected?.id === id) setSelected({ ...selected, status });
    toast({ title: 'Status atualizado no site!' });
  };

  const handleDownloadArte = async (path: string, nome: string) => {
    const url = await getSiteArteSignedUrl(path, 120);
    if (!url) {
      toast({
        title: 'Erro ao baixar arte',
        description: 'Não foi possível gerar link temporário para o arquivo.',
        variant: 'destructive',
      });
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.download = nome || 'arte';
    link.click();
  };

  const handleDelete = async (o: SiteOrcamento) => {
    const { ok, error: err } = await deleteSiteOrcamento(o);
    if (!ok) {
      toast({
        title: 'Erro ao excluir',
        description: err || 'Tente novamente.',
        variant: 'destructive',
      });
      return;
    }
    setOrcamentos((prev) => prev.filter((x) => x.id !== o.id));
    if (selected?.id === o.id) setSelected(null);
    toast({ title: 'Orçamento do site excluído.' });
  };

  const handleConvertToOrder = async (o: SiteOrcamento) => {
    setConvertingId(o.id);
    try {
      // 1. Procura ou cria o cliente automaticamente
      const existingCustomers = dataStore.getCustomers();
      const matchCustomer = existingCustomers.find(
        (c) =>
          (o.email && c.email?.toLowerCase() === o.email.toLowerCase()) ||
          (o.whatsapp && c.phone?.replace(/\D/g, '') === o.whatsapp.replace(/\D/g, '')) ||
          (o.empresa && c.companyName?.toLowerCase() === o.empresa.toLowerCase())
      );

      const customer =
        matchCustomer ||
        dataStore.saveCustomer({
          companyName: o.empresa || o.responsavel || 'Cliente do Site',
          responsible: o.responsavel || '',
          email: o.email || '',
          phone: o.whatsapp || '',
          role: 'Responsável',
        });

      const parsedQty = parseInt(String(o.quantidade || '').replace(/\D/g, ''), 10) || 1;
      const notesParts = [
        `Importado do site (Orçamento #${o.id.slice(0, 8)})`,
        o.categoria ? `Categoria: ${o.categoria}` : '',
        o.observacoes ? `Obs: ${o.observacoes}` : '',
      ].filter(Boolean);

      // 2. Cria o pedido no ERP
      const order = dataStore.saveOrder({
        customerId: customer.id,
        customerName: customer.companyName,
        customerResponsible: o.responsavel || customer.responsible,
        model: o.modelo || o.categoria || 'Tradicional',
        material: o.material ? [o.material as never] : ['Malha PV'],
        color: o.cor ? [o.cor] : ['Branco'],
        collarType: (o.gola || 'Careca') as never,
        sleeveType: (o.manga || 'Curta') as never,
        additional: (Array.isArray(o.adicionais) ? o.adicionais : []) as never,
        type: o.tipo_estampa ? [o.tipo_estampa as never] : ['Silk'],
        quantity: parsedQty,
        value: 0,
        stage: 'Corte',
        notes: notesParts.join(' | '),
      });

      // 3. Se houver arte anexada no site, copia para o bucket do pedido
      if (o.arquivo_path) {
        const mediaRef = await prepareSiteArteForOrder(o, order.id);
        if (mediaRef) {
          dataStore.saveOrder({
            ...order,
            imageUrls: [mediaRef],
          });
        }
      }

      // 4. Marca o orçamento no site como fechado
      await handleStatusChange(o.id, 'fechado');

      toast({
        title: 'Pedido criado com sucesso!',
        description: `Orçamento do site convertido no pedido ${order.id} (Cliente: ${customer.companyName}).`,
      });
      setSelected(null);
      router.push(`/dashboard/orders/${order.id}/edit`);
    } finally {
      setConvertingId(null);
    }
  };

  if (!isConfigured || !user || !isAdmin) {
    return (
      <Alert className="my-4">
        <Globe className="h-4 w-4" />
        <AlertTitle>Conecte sua conta admin do Supabase</AlertTitle>
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
          <span>
            {!isConfigured
              ? 'As variáveis NEXT_PUBLIC_SUPABASE_URL / ANON_KEY não estão configuradas.'
              : !user
              ? 'Para visualizar os orçamentos enviados pelo site público (inclusive parciais), faça login com sua conta administradora.'
              : `A conta ${user.email} não possui permissão de administrador (user_roles).`}
          </span>
          {!user && isConfigured && (
            <LoaderLink href="/">
              <Button size="sm">
                <LogIn className="mr-2 h-4 w-4" />
                Entrar no Supabase
              </Button>
            </LoaderLink>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => {
            const count =
              t.key === 'todos'
                ? orcamentos.length
                : orcamentos.filter((o) => o.status === t.key).length;
            return (
              <Button
                key={t.key}
                size="sm"
                variant={activeTab === t.key ? 'default' : 'outline'}
                onClick={() => setActiveTab(t.key)}
                className="h-8 text-xs"
              >
                {t.label}
                <Badge
                  variant={activeTab === t.key ? 'secondary' : 'outline'}
                  className="ml-1.5 h-4 px-1 text-[10px]"
                >
                  {count}
                </Badge>
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar empresa, contato, modelo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9"
            />
          </div>
          <Button variant="outline" size="icon" className="h-9 w-9" onClick={loadOrcamentos} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar orçamentos do site</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Empresa / Contato</TableHead>
              <TableHead>Produto</TableHead>
              <TableHead>Qtd.</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                  Carregando orçamentos do site...
                </TableCell>
              </TableRow>
            ) : filtered.length > 0 ? (
              filtered.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <div className="font-medium">{o.empresa || o.responsavel || 'Sem nome'}</div>
                    <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2">
                      <span>{o.responsavel}</span>
                      {o.whatsapp && <span>• {o.whatsapp}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">
                      {o.categoria} {o.modelo ? `– ${o.modelo}` : ''}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {[o.material, o.cor, o.tipo_estampa].filter(Boolean).join(' • ') || 'Em preenchimento'}
                    </div>
                  </TableCell>
                  <TableCell>{o.quantidade || '—'}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(o.created_at).toLocaleDateString('pt-BR')}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={o.status}
                      onValueChange={(val) => void handleStatusChange(o.id, val)}
                    >
                      <SelectTrigger className={`h-8 w-[135px] text-xs font-medium border ${statusBadgeClass(o.status)}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => void handleConvertToOrder(o)}
                        disabled={convertingId === o.id}
                        title="Converter em Cliente + Pedido no sistema"
                      >
                        {convertingId === o.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <ArrowRightCircle className="h-3.5 w-3.5 mr-1 text-primary" />
                            Virar Pedido
                          </>
                        )}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setSelected(o)}
                        title="Ver detalhes"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {o.arquivo_path && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => void handleDownloadArte(o.arquivo_path!, o.arquivo_nome || 'arte')}
                          title="Baixar arte"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Excluir orçamento do site?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Isso removerá permanentemente o orçamento de &ldquo;{o.empresa || o.responsavel}&rdquo; (e o arquivo de arte, se houver) no Supabase.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => void handleDelete(o)}
                              className="bg-destructive text-destructive-foreground"
                            >
                              Excluir
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  Nenhum orçamento encontrado neste filtro.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal de Detalhes */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  {selected.empresa || selected.responsavel}
                </DialogTitle>
                <DialogDescription>
                  Recebido em {new Date(selected.created_at).toLocaleString('pt-BR')}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm py-2">
                <div className="grid grid-cols-2 gap-2 rounded-lg border p-3 bg-muted/20">
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{selected.whatsapp || '—'}</span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{selected.email || '—'}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Categoria / Modelo</p>
                    <p className="font-medium">{selected.categoria} – {selected.modelo || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Material / Cor</p>
                    <p className="font-medium">{selected.material || '—'} – {selected.cor || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Gola / Manga</p>
                    <p className="font-medium">{selected.gola || '—'} / {selected.manga || '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Estampa / Qtd.</p>
                    <p className="font-medium">{selected.tipo_estampa || '—'} • {selected.quantidade || '—'}</p>
                  </div>
                </div>
                {Array.isArray(selected.adicionais) && selected.adicionais.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Adicionais</p>
                    <div className="flex flex-wrap gap-1">
                      {selected.adicionais.map((a) => (
                        <Badge key={a} variant="secondary">{a}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {selected.observacoes && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Observações</p>
                    <p className="rounded-md bg-muted/40 p-2.5 whitespace-pre-wrap text-xs">
                      {selected.observacoes}
                    </p>
                  </div>
                )}
                {selected.arquivo_path && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => void handleDownloadArte(selected.arquivo_path!, selected.arquivo_nome || 'arte')}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Baixar Arte ({selected.arquivo_nome || 'arquivo'})
                  </Button>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>Fechar</Button>
                <Button
                  onClick={() => void handleConvertToOrder(selected)}
                  disabled={convertingId === selected.id}
                >
                  <ArrowRightCircle className="mr-2 h-4 w-4" />
                  Converter em Pedido
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

