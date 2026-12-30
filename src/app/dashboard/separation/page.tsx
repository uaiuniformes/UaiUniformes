
'use client';

import * as React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Eye, Check, Printer, ArrowLeft, Home, AlertTriangle, FileText, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useOrders } from '@/lib/data-store';
import { getDrivePreviewUrl, isExternalDocUrl } from '@/lib/order-links';
import { ResolvedImage } from '@/components/orders/resolved-image';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { sendOrderStatusNotification } from '@/components/orders/order-actions';
import type { Order, OrderStage } from '@/lib/types';
import { orderSituations, modelsWithoutChecklist } from '@/components/orders/order-constants';
import { differenceInDays, format } from 'date-fns';
import { Input } from '@/components/ui/input';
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
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';
import { SeparationChecklistDialog } from '@/components/orders/separation-checklist-dialog';
import { OrderDetailsDialog } from '@/components/orders/order-details-dialog';
import { useLoader } from '@/hooks/use-loader';
import { LoaderLink } from '@/components/dashboard/loader-link';

const allStages: readonly OrderStage[] = orderSituations;

const sublimationAbbreviations: { [key: string]: string } = {
  'Sublimação Total Costas': 'Subl T. Costas',
  'Sublimação Total Frente': 'Subl T. Frente',
  'Sublimação Parcial A3': 'Subl A3',
  'Sublimação Parcial A4': 'Subl A4',
  'Sublimação Camisa Total': 'Subl Total',
  'Sublimação Total Mangas': 'Subl Mangas',
};

const STAGE_DEADLINE = 5; // 5 dias para Separação

interface OrderRowProps {
  order: Order;
  onStageChange: (orderId: string, newStage: OrderStage, isOverdue: boolean) => void;
  onPrintOrder: (orderId: string) => void;
}

function OrderRow({ order, onStageChange, onPrintOrder }: OrderRowProps) {
  const router = useRouter();

  const [daysInProduction, setDaysInProduction] = React.useState<number | null>(null);
  const [daysInStage, setDaysInStage] = React.useState<number | null>(null);
  const [deliveryDate, setDeliveryDate] = React.useState<string>('');
  const [isStageOverdue, setIsStageOverdue] = React.useState(false);

  React.useEffect(() => {
    if (order.deliveryDate) {
        setDeliveryDate(new Date(order.deliveryDate).toLocaleDateString('pt-BR'));
    }
    if (order.orderDate) {
      const today = new Date();
      const orderDate = new Date(order.orderDate);
      setDaysInProduction(differenceInDays(today, orderDate));
    }
     if (order.stageHistory && order.stageHistory.length > 0) {
      const currentStageEntry = order.stageHistory[order.stageHistory.length - 1];
      if (currentStageEntry) {
        const days = differenceInDays(new Date(), new Date(currentStageEntry.startDate));
        setDaysInStage(days);
        setIsStageOverdue(days > STAGE_DEADLINE);
      }
    }
  }, [order]);

  const getRowColor = () => {
    if (order.isPriority) return 'bg-blue-800 text-white';
    if (daysInProduction === null) return '';
    if (daysInProduction > 45) return 'bg-red-600 text-white';
    if (daysInProduction >= 30) return 'bg-red-300 text-black';
    if (daysInProduction >= 15) return 'bg-yellow-300 text-black';
    return '';
  };

  const nextStage: OrderStage = 'Costura';
      
  const needsChecklist = !modelsWithoutChecklist.includes(order.model);
  
  const abbreviatedTypes = order.type.map(t => sublimationAbbreviations[t] || t);

  return (
    <TableRow key={order.id} className={cn(getRowColor(), 'hover:text-black hover:font-bold')}>
      <TableCell className="p-2 font-medium w-[80px]">
        {order.id.replace('ORD', '')}
      </TableCell>
      <TableCell className="p-2">{order.customerName}</TableCell>
      <TableCell className="p-2">{order.customerResponsible}</TableCell>
      <TableCell className="p-2">
        <Badge variant="secondary">{abbreviatedTypes.join(', ')}</Badge>
      </TableCell>
      <TableCell className="p-2">{deliveryDate}</TableCell>
      <TableCell className="p-2 text-center">{daysInProduction}</TableCell>
      <TableCell className="p-2 text-center">{daysInStage}</TableCell>
      <TableCell className="p-2">
        <Dialog>
          <DialogTrigger asChild>
            {isExternalDocUrl(order.imageUrls?.[0]) ? (
              <button
                type="button"
                className="w-10 h-10 rounded-md border bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100 cursor-pointer"
                title="Ver ficha / layout (Link Externo)"
              >
                <FileText className="h-5 w-5" />
              </button>
            ) : (
              <ResolvedImage
                src={order.imageUrls?.[0] || `https://placehold.co/40x40.png`}
                alt={order.model}
                className="w-10 h-10 object-cover rounded-md cursor-pointer border"
              />
            )}
          </DialogTrigger>
          <DialogContent className="w-[95vw] max-w-4xl p-4 flex flex-col gap-3">
             <DialogTitle className="text-base">Layout do Pedido {order.customerName} - {order.model}</DialogTitle>
             <Carousel className="w-full">
              <CarouselContent>
                {(order.imageUrls && order.imageUrls.length > 0 ? order.imageUrls : [`https://placehold.co/800x400.png`]).map((url, index) => {
                  if (isExternalDocUrl(url)) {
                    return (
                      <CarouselItem key={index}>
                        <div className="flex flex-col gap-2 h-[72vh]">
                          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                            <span className="truncate">Link / Arquivo {index + 1}</span>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Abrir em nova aba
                            </a>
                          </div>
                          <iframe
                            src={getDrivePreviewUrl(url)}
                            title={`${order.model} - Link ${index + 1}`}
                            className="w-full flex-1 rounded-md border bg-background"
                            allow="autoplay"
                          />
                        </div>
                      </CarouselItem>
                    );
                  }
                  return (
                    <CarouselItem key={index} className="flex items-center justify-center">
                      <ResolvedImage
                        src={url}
                        alt={`Referência ${index + 1}`}
                        className="rounded-md max-h-[72vh] w-auto object-contain"
                      />
                    </CarouselItem>
                  );
                })}
              </CarouselContent>
              {order.imageUrls && order.imageUrls.length > 1 && (
                <>
                  <CarouselPrevious className="left-2" />
                  <CarouselNext className="right-2" />
                </>
              )}
            </Carousel>
          </DialogContent>
        </Dialog>
      </TableCell>
      <TableCell className="p-2">
        <Badge variant="outline" className={cn(getRowColor() && "text-black bg-white/70")}>
            {order.seamstress || 'Não definida'}
        </Badge>
      </TableCell>
      <TableCell className="p-2">
        <div className="flex items-center gap-2">
           {isStageOverdue && (
            <Dialog>
                <DialogTrigger asChild>
                    <Button variant='outline' size="icon" className="border-purple-500 text-purple-500 hover:bg-purple-50 animate-pulse">
                        <AlertTriangle className="h-4 w-4" />
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2"><AlertTriangle className="text-purple-500" /> Alerta de Prazo Excedido</DialogTitle>
                         <DialogDescription>Pedido: {order.id.replace('ORD', '')} - {order.customerName}</DialogDescription>
                    </DialogHeader>
                    <p className="py-4 text-sm">
                       Este material passou o prazo de <strong>{STAGE_DEADLINE} dias</strong> estabelecido para a etapa de <strong>Separação</strong>. Por favor, regularize-o para não ocorrer atraso na entrega final do pedido.
                    </p>
                </DialogContent>
            </Dialog>
          )}
          {nextStage && (
             needsChecklist ? (
                <SeparationChecklistDialog
                    order={order}
                    onConfirm={() => onStageChange(order.id, nextStage, isStageOverdue)}
                >
                    <Button variant={getRowColor() ? 'inverted' : 'outline'} size="icon">
                        <Check className="h-4 w-4" />
                    </Button>
                </SeparationChecklistDialog>
             ) : (
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button variant={getRowColor() ? 'inverted' : 'outline'} size="icon">
                        <Check className="h-4 w-4" />
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                        <AlertDialogTitle>Confirmar Ação</AlertDialogTitle>
                        <AlertDialogDescription>
                            Deseja mover o pedido de {order.customerName} - {order.customerResponsible} para a etapa "{nextStage}"?
                        </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => onStageChange(order.id, nextStage!, isStageOverdue)}
                        >
                            Confirmar
                        </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
             )
          )}
          <OrderDetailsDialog
            orderId={order.id}
            isProductionStage={true}
            trigger={
                <Button variant={getRowColor() ? 'inverted' : 'outline'} size="icon">
                    <Eye className="h-4 w-4" />
                </Button>
            }
          />
          <Button
            variant={getRowColor() ? 'inverted' : 'outline'}
            size="icon"
            onClick={() => onPrintOrder(order.id)}
          >
            <Printer className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

function SeparationPageContent() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = React.useState('');
  const { orders, advanceOrderStage } = useOrders();
  const router = useRouter();
  const { showLoader, hideLoader } = useLoader();

  const handleBackClick = () => {
    showLoader();
    router.back();
  }

  const baseOrders = React.useMemo(() => {
    return orders
      .filter((order) => order.stage === 'Separação')
      .sort(
        (a, b) =>
          new Date(a.deliveryDate).getTime() - new Date(b.deliveryDate).getTime()
      );
  }, [orders]);

  const [filteredOrders, setFilteredOrders] =
    React.useState<Order[]>(baseOrders);

  React.useEffect(() => {
    setFilteredOrders(baseOrders);
  }, [baseOrders]);

  React.useEffect(() => {
    const lowercasedTerm = searchTerm.toLowerCase();
    if (!lowercasedTerm) {
      setFilteredOrders(baseOrders);
      return;
    }

    const results = baseOrders.filter((order) => {
      const deliveryDate = new Date(order.deliveryDate).toLocaleDateString('pt-BR');
      return (
        order.id.toLowerCase().includes(lowercasedTerm) ||
        order.customerName.toLowerCase().includes(lowercasedTerm) ||
        order.customerResponsible.toLowerCase().includes(lowercasedTerm) ||
        order.model.toLowerCase().includes(lowercasedTerm) ||
        order.type.join(', ').toLowerCase().includes(lowercasedTerm) ||
        deliveryDate.includes(lowercasedTerm)
      );
    });
    setFilteredOrders(results);
  }, [searchTerm, baseOrders]);
  
  const handlePrintOrder = (orderId: string) => {
    showLoader();
    const url = `/dashboard/orders/${orderId.replace('ORD', '')}?print=true`;
    router.push(url);
  };

  const handleStageChange = async (orderId: string, newStage: OrderStage, isOverdue: boolean) => {
    showLoader();
    try {
        await new Promise(resolve => setTimeout(resolve, 500));
        const order = advanceOrderStage(orderId, newStage);
    
        if (order) {
            toast({
            title: 'Etapa do Pedido Atualizada!',
            description: `Pedido de ${order.customerName} movido para "${newStage}".`,
            });
            
            const notificationResult = await sendOrderStatusNotification(order, isOverdue);
            if (notificationResult.customerMessage) {
            toast({
                title: 'Notificação para Cliente',
                description: notificationResult.customerMessage,
                variant: notificationResult.success ? 'default' : 'destructive',
            });
            }
            if (notificationResult.internalMessage) {
                toast({
                title: 'Notificação Interna',
                description: notificationResult.internalMessage,
                variant: notificationResult.success ? 'default' : 'destructive',
                });
            }
        }
    } finally {
        hideLoader();
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
            <div className="flex flex-col">
                 <Button onClick={handleBackClick} variant="outline" size="icon" className="h-8 w-8 mb-1">
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <LoaderLink href="/dashboard">
                    <Button variant="outline" size="icon" className="h-8 w-8">
                        <Home className="h-4 w-4" />
                    </Button>
                </LoaderLink>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight font-headline">
                Separação
              </h1>
              <p className="text-muted-foreground">
                Pedidos na etapa de separação.
              </p>
            </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar pedidos..."
            className="pl-8 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="h-10 px-2 w-[80px]">Pedido</TableHead>
                <TableHead className="h-10 px-2">Empresa</TableHead>
                <TableHead className="h-10 px-2">Cliente</TableHead>
                <TableHead className="h-10 px-2">Estampa</TableHead>
                <TableHead className="h-10 px-2">Data Entrega</TableHead>
                <TableHead className="h-10 px-2">Dias Prod.</TableHead>
                <TableHead className="h-10 px-2">Dias Etapa</TableHead>
                <TableHead className="h-10 px-2">Layout</TableHead>
                <TableHead className="h-10 px-2">Costureira</TableHead>
                <TableHead className="h-10 px-2">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <OrderRow
                    key={order.id}
                    order={order}
                    onStageChange={handleStageChange}
                    onPrintOrder={handlePrintOrder}
                  />
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={10} className="p-2 text-center h-24">
                    Nenhum pedido encontrado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SeparationPage() {
  return (
    <React.Suspense fallback={<div>Carregando...</div>}>
      <SeparationPageContent />
    </React.Suspense>
  );
}
    
