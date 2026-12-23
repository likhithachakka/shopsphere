import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiRequest, buildQuery } from '@/services/api';
import type { Order, OrderStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/common/Shared';
import { formatCurrencyExact, formatDate } from '@/utils/cn';

const STATUSES: OrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export function AdminOrdersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  const { data: ordersRes } = useQuery({
    queryKey: ['admin-orders', search, statusFilter],
    queryFn: async () =>
      apiRequest<Order[]>(
        `/orders/admin/all${buildQuery({ q: search || undefined, status: statusFilter || undefined, limit: 50 })}`,
      ),
  });

  const updateOrder = useMutation({
    mutationFn: ({
      id,
      status,
      trackingNumber,
    }: {
      id: string;
      status: OrderStatus;
      trackingNumber?: string;
    }) =>
      apiRequest(`/orders/admin/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          ...(trackingNumber !== undefined ? { trackingNumber: trackingNumber || null } : {}),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      qc.invalidateQueries({ queryKey: ['admin-analytics'] });
      toast.success('Order updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl font-semibold">Orders</h1>
          <p className="text-sm text-muted-foreground">
            Track fulfillment, attach tracking numbers, and update order statuses.
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Search order # or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-60"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="subtle-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="p-4">Order</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Items</th>
              <th className="p-4">Payment</th>
              <th className="p-4">Tracking #</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {ordersRes?.data.map((o) => {
              const draft = trackingDrafts[o.id] ?? o.trackingNumber ?? '';
              return (
                <tr key={o.id}>
                  <td className="p-4 font-medium whitespace-nowrap">
                    <div>{o.orderNumber}</div>
                    <div className="text-xs text-muted-foreground font-normal">{formatDate(o.createdAt)}</div>
                  </td>
                  <td className="p-4">
                    <div className="whitespace-nowrap">
                      {o.user ? `${o.user.firstName} ${o.user.lastName}` : '—'}
                    </div>
                    <div className="text-xs text-muted-foreground">{o.user?.email}</div>
                  </td>
                  <td className="p-4 text-xs text-muted-foreground max-w-[200px]">
                    {o.items.map((i) => `${i.productName} (×${i.quantity})`).join(', ')}
                  </td>
                  <td className="p-4"><PaymentStatusBadge status={o.paymentStatus} /></td>
                  <td className="p-4">
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={draft}
                        placeholder="e.g. 1Z999..."
                        onChange={(e) =>
                          setTrackingDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                        }
                        className="h-8 w-32 text-xs"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={updateOrder.isPending || draft === (o.trackingNumber ?? '')}
                        onClick={() =>
                          updateOrder.mutate({ id: o.id, status: o.status, trackingNumber: draft.trim() })
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <OrderStatusBadge status={o.status} />
                      <select
                        aria-label={`Change status for ${o.orderNumber}`}
                        value={o.status}
                        onChange={(e) =>
                          updateOrder.mutate({ id: o.id, status: e.target.value as OrderStatus })
                        }
                        className="h-8 rounded border border-input bg-card px-2 text-xs"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="p-4 text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatCurrencyExact(o.totalAmount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
