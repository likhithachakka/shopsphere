import React from 'react';
import { Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/utils/cn';
import type { OrderStatus, PaymentStatus } from '@/types';

export function StarRating({
  rating,
  size = 'sm',
  showCount,
  count,
}: {
  rating: number;
  size?: 'xs' | 'sm' | 'md';
  showCount?: boolean;
  count?: number;
}) {
  const dim = size === 'xs' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <div className="inline-flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              dim,
              star <= Math.round(rating)
                ? 'fill-amber-600 text-amber-600'
                : 'fill-transparent text-muted-foreground/40',
            )}
          />
        ))}
      </div>
      {showCount && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {rating > 0 ? rating.toFixed(1) : 'New'}
          {count !== undefined && count > 0 ? ` (${count})` : ''}
        </span>
      )}
    </div>
  );
}

const ORDER_STATUS_STYLES: Record<OrderStatus, 'warning' | 'secondary' | 'success' | 'destructive' | 'outline'> = {
  PENDING: 'warning',
  CONFIRMED: 'secondary',
  PROCESSING: 'secondary',
  SHIPPED: 'outline',
  DELIVERED: 'success',
  CANCELLED: 'destructive',
  REFUNDED: 'destructive',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={ORDER_STATUS_STYLES[status] || 'secondary'}>{status}</Badge>;
}

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, 'warning' | 'secondary' | 'success' | 'destructive'> = {
  PENDING: 'warning',
  PROCESSING: 'secondary',
  SUCCEEDED: 'success',
  FAILED: 'destructive',
  REFUNDED: 'secondary',
  CANCELLED: 'destructive',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge variant={PAYMENT_STATUS_STYLES[status] || 'secondary'}>{status}</Badge>;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
