import type { Order } from '@/lib/types';

export function getDriveFileId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(/drive\.google\.com\/(?:open\?id=|file\/d\/)([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export function isExternalDocUrl(url?: string | null): boolean {
  if (!url) return false;
  return Boolean(getDriveFileId(url)) || /\.pdf(\?|$)/i.test(url);
}

export function getDrivePreviewUrl(url: string): string {
  const fileId = getDriveFileId(url);
  return fileId ? `https://drive.google.com/file/d/${fileId}/preview` : url;
}

export function generateLotId(orderId?: string): string {
  const clean = orderId ? orderId.replace(/^ORD/i, '').replace(/[^a-zA-Z0-9]/g, '') : '';
  return clean ? `LOTE-${clean}` : `LOTE-${Date.now().toString(36).toUpperCase()}`;
}

export function getLinkedOrders(order: Order | null | undefined, allOrders: Order[]): Order[] {
  if (!order?.lotId) return [];
  return allOrders
    .filter((o) => o.lotId === order.lotId && o.stage !== 'Deletado')
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function getLotSummary(orders: Order[]) {
  return orders.reduce(
    (acc, o) => {
      acc.count += 1;
      acc.totalQuantity += Number(o.quantity) || 0;
      acc.totalValue += Number(o.value) || 0;
      acc.totalPaid += (Number(o.amountPaid) || 0) + (Number(o.remainingAmountPaid) || 0);
      return acc;
    },
    { count: 0, totalQuantity: 0, totalValue: 0, totalPaid: 0 }
  );
}

