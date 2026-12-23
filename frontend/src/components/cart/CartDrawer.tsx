import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart, useRemoveCartItem, useUpdateCartItem } from '@/hooks/useShop';
import { Button } from '@/components/ui/button';
import { formatCurrencyExact } from '@/utils/cn';

export function CartDrawer() {
  const { cartDrawerOpen, setCartDrawerOpen, isAuthenticated } = useAuth();
  const { data: cart, isLoading } = useCart();
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const navigate = useNavigate();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={() => setCartDrawerOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-card shadow-2xl border-l border-border">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            <h2 className="text-base font-semibold">Your Bag</h2>
            {cart && cart.itemCount > 0 && (
              <span className="text-xs text-muted-foreground">({cart.itemCount})</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Close shopping bag"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!isAuthenticated ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-10 w-10 text-muted-foreground/50" />
              <p className="text-sm font-medium">Sign in to view your saved bag</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your items stay synced securely across devices.
              </p>
              <Button
                className="mt-5"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/login');
                }}
              >
                Sign In
              </Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-lg bg-secondary/70" />
              ))}
            </div>
          ) : !cart || cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm font-medium">Your bag is empty</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Discover curated essentials crafted to last.
              </p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/shop');
                }}
              >
                Explore Catalog
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {cart.amountToFreeShipping > 0 ? (
                <div className="rounded-md bg-secondary/70 px-3.5 py-2.5 text-xs text-foreground">
                  Add <span className="font-semibold">{formatCurrencyExact(cart.amountToFreeShipping)}</span> more for complimentary standard shipping.
                </div>
              ) : (
                <div className="rounded-md bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                  Complimentary standard shipping unlocked.
                </div>
              )}

              {cart.items.map((item) => (
                <div key={item.id} className="flex gap-4 border-b border-border/70 pb-5">
                  <Link
                    to={`/products/${item.productSlug}`}
                    onClick={() => setCartDrawerOpen(false)}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-secondary border border-border/60"
                  >
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/products/${item.productSlug}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="text-sm font-medium hover:text-accent line-clamp-1"
                        >
                          {item.productName}
                        </Link>
                        {item.variantName && (
                          <p className="text-xs text-muted-foreground">{item.variantName}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem.mutate(item.id)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center rounded-md border border-border">
                        <button
                          type="button"
                          disabled={item.quantity <= 1 || updateItem.isPending}
                          onClick={() =>
                            updateItem.mutate({ itemId: item.id, quantity: item.quantity - 1 })
                          }
                          className="px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-40"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.availableStock || updateItem.isPending}
                          onClick={() =>
                            updateItem.mutate({ itemId: item.id, quantity: item.quantity + 1 })
                          }
                          className="px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCurrencyExact(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {isAuthenticated && cart && cart.items.length > 0 && (
          <div className="border-t border-border bg-background/60 px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrencyExact(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Estimated Shipping</span>
                <span className="tabular-nums">
                  {cart.shippingCost === 0 ? 'Free' : formatCurrencyExact(cart.shippingCost)}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/cart');
                }}
              >
                View Cart
              </Button>
              <Button
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/checkout');
                }}
              >
                Checkout <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
