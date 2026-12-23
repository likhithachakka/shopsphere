import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useBrands, useCategories, useProducts } from '@/hooks/useShop';
import { ProductCard } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/Shared';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const brand = searchParams.get('brand') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';
  const featured = searchParams.get('featured') || '';
  const trending = searchParams.get('trending') || '';
  const newArrival = searchParams.get('newArrival') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Number(searchParams.get('page') || 1);

  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  const { data: categories } = useCategories();
  const { data: brands } = useBrands();
  const { data: productsRes, isLoading } = useProducts({
    q: q || undefined,
    category: category || undefined,
    brand: brand || undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    minRating: minRating ? Number(minRating) : undefined,
    featured: featured === 'true' ? true : undefined,
    trending: trending === 'true' ? true : undefined,
    newArrival: newArrival === 'true' ? true : undefined,
    sort,
    page,
    limit: 12,
  });

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearAll = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const activeFilterCount = [
    q,
    category,
    brand,
    minPrice,
    maxPrice,
    minRating,
    featured,
    trending,
    newArrival,
  ].filter(Boolean).length;

  const products = productsRes?.data ?? [];
  const meta = productsRes?.meta;

  return (
    <div className="container py-10 sm:py-12">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-border pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Catalog
          </p>
          <h1 className="mt-1 font-editorial text-4xl font-semibold">
            {category
              ? categories?.find((c) => c.slug === category)?.name || 'Category'
              : featured === 'true'
                ? 'Featured Collection'
                : trending === 'true'
                  ? 'Trending Now'
                  : newArrival === 'true'
                    ? 'New Arrivals'
                    : 'All Products'}
          </h1>
          {meta && (
            <p className="mt-1 text-sm text-muted-foreground">
              Showing {products.length} of {meta.total} curated products
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('q', searchInput.trim() || null);
            }}
            className="relative flex items-center"
          >
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products..."
              className="pl-9 w-56 sm:w-64"
            />
          </form>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort products"
            className="h-10 rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="newest">Newest</option>
            <option value="popular">Most Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <Button
            variant="outline"
            className="lg:hidden"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
          </Button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
        {/* Sidebar Filters */}
        <aside className={`${filtersOpen ? 'block' : 'hidden'} lg:block space-y-7`}>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
            >
              <X className="h-3.5 w-3.5" /> Clear all filters ({activeFilterCount})
            </button>
          )}

          {/* Category */}
          <div>
            <Label className="block mb-3">Category</Label>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => updateParam('category', null)}
                className={`block w-full text-left rounded-md px-2.5 py-1.5 text-sm transition ${
                  !category ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                All Departments
              </button>
              {categories?.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => updateParam('category', cat.slug)}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-sm transition ${
                    category === cat.slug
                      ? 'bg-secondary font-medium text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="text-xs opacity-70">{cat.productCount}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div>
            <Label className="block mb-3">Price Range ($)</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min={0}
                placeholder="Min"
                value={minPrice}
                onChange={(e) => updateParam('minPrice', e.target.value || null)}
              />
              <Input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => updateParam('maxPrice', e.target.value || null)}
              />
            </div>
          </div>

          {/* Brand */}
          {brands && brands.length > 0 && (
            <div>
              <Label className="block mb-3">Brand</Label>
              <select
                value={brand}
                onChange={(e) => updateParam('brand', e.target.value || null)}
                className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Minimum Rating */}
          <div>
            <Label className="block mb-3">Minimum Rating</Label>
            <div className="space-y-1.5">
              {['4', '3', ''].map((r) => (
                <button
                  key={r || 'any'}
                  type="button"
                  onClick={() => updateParam('minRating', r || null)}
                  className={`block w-full text-left rounded-md px-2.5 py-1.5 text-sm ${
                    minRating === r ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {r ? `${r} stars & up` : 'Any rating'}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div>
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-square w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No products matched your filters"
              description="Try adjusting your search keywords, category, or price range to explore more items."
              action={
                <Button variant="outline" onClick={clearAll}>
                  Reset All Filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {meta && meta.totalPages > 1 && (
                <div className="mt-12 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', String(page - 1))}
                  >
                    Previous
                  </Button>
                  <span className="px-4 text-sm text-muted-foreground tabular-nums">
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= meta.totalPages}
                    onClick={() => updateParam('page', String(page + 1))}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
