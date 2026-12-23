import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '@/types';
import { formatCurrency, getDiscountPercent } from '@/utils/cn';
import { useAuth } from '@/context/AuthContext';
import { useAddToCart, useToggleWishlist, useWishlist } from '@/hooks/useShop';
import { Badge } from '@/components/ui/badge';
import { StarRating } from '@/components/common/Shared';

export function ProductCard({ product }: { product: Product }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { data: wishlist } = useWishlist();
  const toggleWishlist = useToggleWishlist();
  const addToCart = useAddToCart();

  const isSaved = Boolean(wishlist?.some((w) => w.productId === product.id));
  const discount = getDiscountPercent(product.price, product.compareAtPrice);

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.info('Please sign in to save items to your wishlist');
      navigate('/login');
      return;
    }
    toggleWishlist.mutate({ productId: product.id, saved: isSaved });
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.info('Please sign in to add items to your bag');
      navigate('/login');
      return;
    }
    const defaultVariantId = product.variants[0]?.id ?? null;
    addToCart.mutate({ productId: product.id, variantId: defaultVariantId, quantity: 1 });
  };

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-secondary/50 border border-border/60">
        {product.primaryImage ? (
          <img
            src={product.primaryImage}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
            No image
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {discount && <Badge variant="accent">-{discount}%</Badge>}
          {!discount && product.isNewArrival && <Badge variant="default">New</Badge>}
          {!product.inStock && <Badge variant="destructive">Sold Out</Badge>}
        </div>

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-card"
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-accent text-accent' : ''}`} />
        </button>

        {product.inStock && (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={addToCart.isPending}
            className="absolute bottom-3 left-3 right-3 flex items-center justify-center gap-2 rounded-md bg-primary/95 px-3 py-2 text-xs font-medium text-primary-foreground opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 hover:bg-primary focus-visible:opacity-100"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Quick Add
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {product.brand}
          </span>
          {product.reviewCount > 0 && (
            <StarRating rating={product.averageRating} size="xs" showCount count={product.reviewCount} />
          )}
        </div>
        <h3 className="text-sm font-medium text-foreground group-hover:text-accent transition-colors line-clamp-1">
          {product.name}
        </h3>
        <div className="mt-auto flex items-baseline gap-2 pt-0.5 tabular-nums">
          <span className="text-sm font-semibold text-foreground">
            {formatCurrency(product.price)}
          </span>
          {product.compareAtPrice && (
            <span className="text-xs text-muted-foreground line-through">
              {formatCurrency(product.compareAtPrice)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
