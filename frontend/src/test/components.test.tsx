import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatCurrency, formatCurrencyExact, getDiscountPercent } from '@/utils/cn';
import {
  EmptyState,
  OrderStatusBadge,
  PaymentStatusBadge,
  StarRating,
} from '@/components/common/Shared';
import { Button } from '@/components/ui/button';
import { ShoppingBag } from 'lucide-react';

describe('Frontend Formatting Utilities', () => {
  it('formats whole and fractional USD currency cleanly', () => {
    expect(formatCurrency(349)).toBe('$349');
    expect(formatCurrency(19.5)).toBe('$19.50');
    expect(formatCurrencyExact(349)).toBe('$349.00');
  });

  it('calculates discount percentage safely', () => {
    expect(getDiscountPercent(349, 399)).toBe(13);
    expect(getDiscountPercent(200, null)).toBeNull();
    expect(getDiscountPercent(200, 150)).toBeNull();
  });
});

describe('Shared UI Components', () => {
  it('renders StarRating with accessible label and review count', () => {
    render(<StarRating rating={4.5} showCount count={12} />);
    expect(screen.getByLabelText('4.5 out of 5 stars')).toBeInTheDocument();
    expect(screen.getByText('4.5 (12)')).toBeInTheDocument();
  });

  it('renders OrderStatusBadge and PaymentStatusBadge labels', () => {
    render(
      <>
        <OrderStatusBadge status="DELIVERED" />
        <PaymentStatusBadge status="SUCCEEDED" />
      </>,
    );
    expect(screen.getByText('DELIVERED')).toBeInTheDocument();
    expect(screen.getByText('SUCCEEDED')).toBeInTheDocument();
  });

  it('renders EmptyState title, description, and action button', () => {
    render(
      <EmptyState
        icon={<ShoppingBag />}
        title="Bag is empty"
        description="Explore our curated catalog."
        action={<Button>Shop Now</Button>}
      />,
    );
    expect(screen.getByText('Bag is empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shop Now' })).toBeInTheDocument();
  });
});
