import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useCart, useRemoveCartItem, useUpdateCartItem } from '@/hooks/useShop';
import { apiRequest } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/common/Shared';
import { formatCurrencyExact } from '@/utils/cn';
import type { Cart } from '@/types';

export function CartPage() {
  const { isAuthenticated } = useAuth();
  const { data: initialCart, isLoading } = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState('');
  const [previewCart, setPreviewCart] = useState<Cart | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const cart = previewCart && previewCart.itemCount === initialCart?.itemCount ? previewCart : initialCart;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setApplyingCoupon(true);
    try {
      const res = await apiRequest<Cart>('/cart/preview', {
        method: 'POST',
        body: JSON.stringify({ shippingMethod: 'STANDARD', couponCode: couponCode.trim() }),
      });
      setPreviewCart(res.data);
      if (res.data.couponError) {
        toast.error(res.data.couponError);
      } else if (res.data.appliedCoupon) {
        toast.success(`Coupon ${res.data.appliedCoupon.code} applied!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to validate coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Sign in to view your shopping bag"
          description="Your saved items and cart calculations persist securely in your account."
          action={<Button onClick={() => navigate('/login')}>Sign In</Button>}
        />
      </div>
    );
  }

  if (isLoading) {
    return <div className="container py-16 text-sm text-muted-foreground">Loading your bag...</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="Your shopping bag is empty"
          description="Explore our curated catalog of audio, home, apparel, accessories, and workspace essentials."
          action={<Button asChild><Link to="/shop">Browse Collection</Link></Button>}
        />
      </div>
    );
  }

  return (
    <div className="container py-10 sm:py-12">
      <h1 className="font-editorial text-4xl font-semibold mb-8">Shopping Bag</h1>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {cart.items.map((item) => (
            <div key={item.id} className="subtle-card p-5 flex gap-5">
              <Link
                to={`/products/${item.productSlug}`}
                className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-border/60 bg-secondary"
              >
                {item.imageUrl && (
                  <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                )}
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{item.brand}</p>
                    <Link to={`/products/${item.productSlug}`} className="text-base font-medium hover:text-accent">
                      {item.productName}
                    </Link>
                    {item.variantName && (
                      <p className="text-xs text-muted-foreground mt-0.5">{item.variantName}</p>
                    )}
                    {!item.isAvailable && (
                      <p className="text-xs text-destructive mt-1">
                        Only {item.availableStock} left in stock — please reduce quantity.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCart(null);
                      removeItem.mutate(item.id);
                    }}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-auto flex items-center justify-between pt-4">
                  <div className="flex items-center rounded-md border border-border">
                    <button
                      type="button"
                      disabled={item.quantity <= 1 || updateItem.isPending}
                      onClick={() => {
                        setPreviewCart(null);
                        updateItem.mutate({ itemId: item.id, quantity: item.quantity - 1 });
                      }}
                      className="px-2.5 py-1.5 hover:bg-secondary disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.availableStock || updateItem.isPending}
                      onClick={() => {
                        setPreviewCart(null);
                        updateItem.mutate({ itemId: item.id, quantity: item.quantity + 1 });
                      }}
                      className="px-2.5 py-1.5 hover:bg-secondary disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xs text-muted-foreground">{formatCurrencyExact(item.unitPrice)} each</p>
                    <p className="text-base font-semibold">{formatCurrencyExact(item.lineTotal)}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <aside className="subtle-card p-6 h-fit space-y-6">
          <h2 className="text-lg font-semibold">Order Summary</h2>

          <form onSubmit={handleApplyCoupon} className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Promo code"
                className="pl-9 uppercase"
              />
            </div>
            <Button type="submit" variant="outline" disabled={applyingCoupon}>
              Apply
            </Button>
          </form>

          <div className="space-y-3 border-t border-border pt-4 text-sm tabular-nums">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrencyExact(cart.subtotal)}</span>
            </div>
            {cart.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Discount ({cart.appliedCoupon?.code})</span>
                <span>-{formatCurrencyExact(cart.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>Shipping (Standard)</span>
              <span>{cart.shippingCost === 0 ? 'Free' : formatCurrencyExact(cart.shippingCost)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Estimated Tax (8%)</span>
              <span>{formatCurrencyExact(cart.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-foreground">
              <span>Total</span>
              <span>{formatCurrencyExact(cart.totalAmount)}</span>
            </div>
          </div>

          <Button
            size="lg"
            className="w-full"
            onClick={() =>
              navigate(
                cart.appliedCoupon
                  ? `/checkout?coupon=${encodeURIComponent(cart.appliedCoupon.code)}`
                  : '/checkout',
              )
            }
          >
            Proceed to Checkout <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            All totals are verified server-side prior to payment.
          </p>
        </aside>
      </div>
    </div>
  );
}
