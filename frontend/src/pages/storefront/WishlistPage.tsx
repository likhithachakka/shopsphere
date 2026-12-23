import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/hooks/useShop';
import { apiRequest } from '@/services/api';
import { Button } from '@/components/ui/button';
import { EmptyState, StarRating } from '@/components/common/Shared';
import { formatCurrency } from '@/utils/cn';

export function WishlistPage() {
  const { isAuthenticated, setCartDrawerOpen } = useAuth();
  const { data: items, isLoading } = useWishlist();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const remove = useMutation({
    mutationFn: async (productId: string) =>
      apiRequest(`/wishlist/items/${productId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      toast.success('Removed from wishlist');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const moveToCart = useMutation({
    mutationFn: async (productId: string) =>
      apiRequest(`/wishlist/items/${productId}/move-to-cart`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      qc.invalidateQueries({ queryKey: ['cart'] });
      setCartDrawerOpen(true);
      toast.success('Moved to your bag');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!isAuthenticated) {
    return (
      <div className="container py-16">
        <EmptyState
          icon={<Heart className="h-5 w-5" />}
          title="Sign in to view your wishlist"
          description="Save your favorite pieces and move them to your bag whenever you are ready."
          action={<Button onClick={() => navigate('/login')}>Sign In</Button>}
        />
      </div>
    );
  }

  return (
    <div className="container py-10 sm:py-12">
      <div className="mb-8">
        <h1 className="font-editorial text-4xl font-semibold">Saved Wishlist</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {items?.length ?? 0} saved item{items?.length === 1 ? '' : 's'}
        </p>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading wishlist...</div>
      ) : !items || items.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-5 w-5" />}
          title="Your wishlist is empty"
          description="Tap the heart icon on any product to curate your personal collection."
          action={<Button asChild><Link to="/shop">Explore Products</Link></Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.id} className="subtle-card overflow-hidden flex flex-col">
              <Link to={`/products/${item.slug}`} className="aspect-square bg-secondary overflow-hidden">
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-full w-full object-cover hover:scale-105 transition-transform duration-500"
                  />
                )}
              </Link>
              <div className="p-4 flex flex-1 flex-col gap-2">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{item.brand}</p>
                <Link to={`/products/${item.slug}`} className="text-sm font-medium hover:text-accent line-clamp-1">
                  {item.name}
                </Link>
                <StarRating rating={item.averageRating} size="xs" />
                <p className="text-sm font-semibold tabular-nums">{formatCurrency(item.price)}</p>
                <div className="mt-auto pt-3 flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={!item.inStock || moveToCart.isPending}
                    onClick={() => moveToCart.mutate(item.productId)}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    {item.inStock ? 'Move to Bag' : 'Out of Stock'}
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    aria-label="Remove from wishlist"
                    onClick={() => remove.mutate(item.productId)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
