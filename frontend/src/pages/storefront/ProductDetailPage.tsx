import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useAddToCart, useProduct, useToggleWishlist, useWishlist } from '@/hooks/useShop';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/badge';
import { Input, Label, Textarea } from '@/components/ui/input';
import { StarRating } from '@/components/common/Shared';
import { ProductCard } from '@/components/product/ProductCard';
import { formatCurrencyExact, formatDate, getDiscountPercent } from '@/utils/cn';
import type { Review } from '@/types';

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: product, isLoading, error } = useProduct(slug);
  const { data: wishlist } = useWishlist();
  const toggleWishlist = useToggleWishlist();
  const addToCart = useAddToCart();

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Review form state
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id ?? null);
      setSelectedImage(product.images[0]?.url ?? null);
      setQuantity(1);
    }
  }, [product?.id]);

  const { data: reviewsRes } = useQuery({
    queryKey: ['reviews', product?.id],
    queryFn: async () =>
      (
        await apiRequest<{ items: Review[]; distribution: Record<number, number> }>(
          `/products/${product!.id}/reviews?limit=20`,
        )
      ).data,
    enabled: Boolean(product?.id),
  });

  const submitReview = useMutation({
    mutationFn: async () =>
      apiRequest(`/products/${product!.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, title: title.trim(), comment: comment.trim() }),
      }),
    onSuccess: () => {
      toast.success('Verified review published!');
      setTitle('');
      setComment('');
      setRating(5);
      qc.invalidateQueries({ queryKey: ['reviews', product?.id] });
      qc.invalidateQueries({ queryKey: ['product', slug] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteReview = useMutation({
    mutationFn: async (reviewId: string) =>
      apiRequest(`/reviews/${reviewId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Review removed');
      qc.invalidateQueries({ queryKey: ['reviews', product?.id] });
      qc.invalidateQueries({ queryKey: ['product', slug] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="container py-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <Skeleton className="aspect-square w-full rounded-lg" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container py-20 text-center">
        <h1 className="font-editorial text-3xl font-semibold">Product not found</h1>
        <p className="mt-2 text-muted-foreground">This item may have been removed or moved.</p>
        <Button asChild className="mt-6">
          <Link to="/shop">Return to Catalog</Link>
        </Button>
      </div>
    );
  }

  const activeVariant = product.variants.find((v) => v.id === selectedVariantId) ?? null;
  const activePrice = activeVariant?.priceOverride ?? product.price;
  const activeStock = activeVariant ? activeVariant.stock : product.totalStock;
  const discount = getDiscountPercent(activePrice, product.compareAtPrice);
  const isSaved = Boolean(wishlist?.some((w) => w.productId === product.id));

  const handleAdd = () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to add items to your bag');
      navigate('/login');
      return;
    }
    addToCart.mutate({ productId: product.id, variantId: activeVariant?.id ?? null, quantity });
  };

  const reviews = reviewsRes?.items ?? [];
  const distribution = reviewsRes?.distribution ?? { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  return (
    <div className="container py-8 sm:py-12">
      {/* Breadcrumb */}
      <nav className="mb-8 text-xs text-muted-foreground flex items-center gap-2">
        <Link to="/" className="hover:text-foreground">Home</Link>
        <span>/</span>
        <Link to={`/shop?category=${product.category.slug}`} className="hover:text-foreground">
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="text-foreground truncate">{product.name}</span>
      </nav>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-square overflow-hidden rounded-xl border border-border bg-secondary/40">
            {selectedImage && (
              <img
                src={selectedImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                    selectedImage === img.url ? 'border-primary' : 'border-transparent'
                  }`}
                >
                  <img src={img.url} alt={img.altText} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {product.brand}
            </span>
            {discount && <Badge variant="accent">Save {discount}%</Badge>}
            {activeStock > 0 && activeStock <= product.lowStockThreshold && (
              <Badge variant="warning">Only {activeStock} left</Badge>
            )}
          </div>

          <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-semibold leading-tight text-foreground">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-4">
            <StarRating
              rating={product.averageRating}
              size="md"
              showCount
              count={product.reviewCount}
            />
            <span className="text-xs text-muted-foreground">SKU: {activeVariant?.sku ?? product.sku}</span>
          </div>

          <div className="mt-5 flex items-baseline gap-3 tabular-nums">
            <span className="text-2xl font-semibold text-foreground">
              {formatCurrencyExact(activePrice)}
            </span>
            {product.compareAtPrice && (
              <span className="text-base text-muted-foreground line-through">
                {formatCurrencyExact(product.compareAtPrice)}
              </span>
            )}
          </div>

          <p className="mt-5 text-sm sm:text-base text-muted-foreground leading-relaxed">
            {product.shortDescription}
          </p>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mt-7">
              <Label className="block mb-3">Option</Label>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQuantity(1);
                    }}
                    className={`rounded-md border px-4 py-2 text-sm font-medium transition ${
                      selectedVariantId === v.id
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card hover:border-foreground/50'
                    } ${v.stock === 0 ? 'opacity-50 line-through' : ''}`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <div className="flex items-center justify-between rounded-md border border-input bg-card px-2 sm:w-32 h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-1.5 text-muted-foreground hover:text-foreground"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= activeStock}
                onClick={() => setQuantity((q) => Math.min(activeStock, q + 1))}
                className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              className="flex-1 h-12"
              disabled={activeStock === 0 || addToCart.isPending}
              onClick={handleAdd}
            >
              <ShoppingBag className="h-4 w-4" />
              {activeStock === 0 ? 'Out of Stock' : addToCart.isPending ? 'Adding...' : 'Add to Bag'}
            </Button>

            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 shrink-0"
              aria-label={isSaved ? 'Remove from wishlist' : 'Add to wishlist'}
              onClick={() => {
                if (!isAuthenticated) {
                  toast.info('Please sign in to save items');
                  navigate('/login');
                  return;
                }
                toggleWishlist.mutate({ productId: product.id, saved: isSaved });
              }}
            >
              <Heart className={`h-4 w-4 ${isSaved ? 'fill-accent text-accent' : ''}`} />
            </Button>
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            {activeStock > 0
              ? `In stock (${activeStock} available) · Ships within 24 hours`
              : 'Currently out of stock'}
          </p>

          {/* Description */}
          <div className="mt-9 border-t border-border pt-7 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider">Details</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{product.description}</p>
          </div>

          {/* Specifications */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div className="mt-7 border-t border-border pt-7">
              <h2 className="text-sm font-semibold uppercase tracking-wider mb-4">Specifications</h2>
              <dl className="divide-y divide-border/70 text-sm">
                {Object.entries(product.specifications).map(([key, val]) => (
                  <div key={key} className="flex justify-between py-2.5 gap-4">
                    <dt className="text-muted-foreground">{key}</dt>
                    <dd className="font-medium text-right">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews & Ratings */}
      <section className="mt-20 border-t border-border pt-14" id="reviews">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[340px_1fr]">
          <div className="space-y-6">
            <div>
              <h2 className="font-editorial text-3xl font-semibold">Customer Reviews</h2>
              <div className="mt-3 flex items-center gap-3">
                <span className="text-4xl font-semibold tabular-nums">
                  {product.averageRating > 0 ? product.averageRating.toFixed(1) : '—'}
                </span>
                <div>
                  <StarRating rating={product.averageRating} size="md" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Based on {product.reviewCount} review{product.reviewCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] ?? 0;
                const pct = product.reviewCount > 0 ? (count / product.reviewCount) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-medium">{star} ★</span>
                    <div className="h-2 flex-1 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full bg-amber-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-6 text-right text-muted-foreground tabular-nums">{count}</span>
                  </div>
                );
              })}
            </div>

            {/* Submit Verified Review */}
            <div className="subtle-card p-5 space-y-4">
              <h3 className="text-sm font-semibold">Write a Review</h3>
              <p className="text-xs text-muted-foreground">
                Verified-purchase reviews are available after completing an order containing this item.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!isAuthenticated) {
                    navigate('/login');
                    return;
                  }
                  submitReview.mutate();
                }}
                className="space-y-3"
              >
                <div>
                  <Label className="block mb-2">Rating</Label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setRating(s)}
                        aria-label={`Rate ${s} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            s <= rating ? 'fill-amber-600 text-amber-600' : 'text-muted-foreground/40'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label htmlFor="rev-title" className="block mb-1.5">
                    Headline
                  </Label>
                  <Input
                    id="rev-title"
                    required
                    minLength={2}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Sum up your experience"
                  />
                </div>
                <div>
                  <Label htmlFor="rev-comment" className="block mb-1.5">
                    Review
                  </Label>
                  <Textarea
                    id="rev-comment"
                    required
                    minLength={10}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What stood out about craftsmanship, fit, or sound?"
                  />
                </div>
                <Button type="submit" size="sm" className="w-full" disabled={submitReview.isPending}>
                  {submitReview.isPending ? 'Submitting...' : 'Submit Review'}
                </Button>
              </form>
            </div>
          </div>

          <div className="space-y-5">
            {reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8">
                No reviews yet. Once verified customers share feedback, it will appear here.
              </p>
            ) : (
              reviews.map((rev) => (
                <article key={rev.id} className="subtle-card p-6 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <StarRating rating={rev.rating} size="sm" />
                        <h4 className="text-sm font-semibold">{rev.title}</h4>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{rev.authorName}</span>
                        <span>·</span>
                        <span>{formatDate(rev.createdAt)}</span>
                        {rev.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="h-3 w-3" /> Verified Purchase
                          </span>
                        )}
                      </div>
                    </div>
                    {(user?.id === rev.userId || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => deleteReview.mutate(rev.id)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Delete review"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{rev.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="mt-20 border-t border-border pt-14">
          <h2 className="font-editorial text-3xl font-semibold mb-8">You May Also Appreciate</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
