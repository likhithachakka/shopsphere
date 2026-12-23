import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { useCategories, useProducts } from '@/hooks/useShop';
import { ProductCard } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/badge';
import { apiRequest } from '@/services/api';

export function HomePage() {
  const { data: categories, isLoading: catsLoading } = useCategories();
  const { data: featuredRes, isLoading: featLoading } = useProducts({ featured: true, limit: 4 });
  const { data: trendingRes, isLoading: trendLoading } = useProducts({ trending: true, limit: 4 });
  const { data: arrivalsRes, isLoading: arrLoading } = useProducts({
    newArrival: true,
    sort: 'newest',
    limit: 4,
  });

  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribing(true);
    try {
      const res = await apiRequest('/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      toast.success(res.message || 'Subscribed to ShopSphere updates!');
      setEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-border bg-[#EFEAE2]">
        <div className="relative min-h-[520px] lg:min-h-[600px] w-full">
          <img
            src="/images/hero-banner.jpg"
            alt="Curated minimalist audio, ceramic lighting, watch, and leather goods on travertine stone"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F4EFE7]/95 via-[#F4EFE7]/75 to-transparent lg:via-[#F4EFE7]/45" />
          <div className="container relative z-10 flex min-h-[520px] lg:min-h-[600px] flex-col justify-center py-16">
            <div className="max-w-xl animate-fade-in">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent mb-4">
                Autumn — Winter Edit 2026
              </p>
              <h1 className="font-editorial text-5xl sm:text-6xl lg:text-7xl font-semibold leading-[1.04] text-foreground">
                Objects designed for calm, considered living.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-md">
                Discover acoustic instruments, sculptural lighting, organic knitwear, and everyday hardware engineered to endure.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link to="/shop">
                    Shop Collection <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="bg-background/80 backdrop-blur-sm">
                  <Link to="/shop?newArrival=true">New Arrivals</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="border-b border-border bg-card">
        <div className="container grid grid-cols-1 gap-6 py-7 sm:grid-cols-3">
          <div className="flex items-center gap-3.5">
            <Truck className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="text-sm font-semibold">Complimentary Shipping</p>
              <p className="text-xs text-muted-foreground">On all orders over $150</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <ShieldCheck className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="text-sm font-semibold">Protected Payments</p>
              <p className="text-xs text-muted-foreground">Verified Stripe checkout & 2-year warranty</p>
            </div>
          </div>
          <div className="flex items-center gap-3.5">
            <Sparkles className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="text-sm font-semibold">Curated Quality</p>
              <p className="text-xs text-muted-foreground">30-day effortless returns & verified reviews</p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container py-16 sm:py-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Browse by department
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold">
              Shop Categories
            </h2>
          </div>
          <Link
            to="/shop"
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:text-accent transition-colors"
          >
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-5">
          {catsLoading
            ? Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/5] w-full rounded-lg" />
              ))
            : categories?.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${cat.slug}`}
                  className="group relative overflow-hidden rounded-lg border border-border/70 bg-secondary aspect-[4/5]"
                >
                  {cat.imageUrl && (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h3 className="text-base font-semibold">{cat.name}</h3>
                    <p className="text-xs text-white/80">{cat.productCount} products</p>
                  </div>
                </Link>
              ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="container py-10">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Editor's selection
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold">
              Featured Pieces
            </h2>
          </div>
          <Link
            to="/shop?featured=true"
            className="text-sm font-medium hover:text-accent inline-flex items-center gap-1"
          >
            Explore <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square w-full" />
              ))
            : featuredRes?.data.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* Promotional Split Banner */}
      <section className="container my-16">
        <div className="overflow-hidden rounded-xl border border-border bg-[#1E2421] text-[#FBF9F6] grid grid-cols-1 lg:grid-cols-2">
          <div className="flex flex-col justify-center p-10 sm:p-14">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#D89A7E]">
              Member Offer
            </p>
            <h2 className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold leading-tight">
              Take 10% off your first curated order.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#C9C2B6] max-w-md leading-relaxed">
              Apply code <strong className="text-white tracking-wider">WELCOME10</strong> at checkout on orders over $50. Or save 20% above $250 with <strong className="text-white tracking-wider">SPRING20</strong>.
            </p>
            <div className="mt-7">
              <Button asChild variant="secondary" size="lg">
                <Link to="/shop">
                  Start Discovering <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="relative min-h-[280px] lg:min-h-[380px]">
            <img
              src="/images/mechanical-keyboard.jpg"
              alt="Mono 65% aluminum mechanical keyboard"
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Trending Now */}
      <section className="container py-10">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Most loved this week
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold">
              Trending Now
            </h2>
          </div>
          <Link
            to="/shop?trending=true"
            className="text-sm font-medium hover:text-accent inline-flex items-center gap-1"
          >
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {trendLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square w-full" />
              ))
            : trendingRes?.data.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* New Arrivals */}
      <section className="container py-12">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Fresh in stock
            </p>
            <h2 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold">
              New Arrivals
            </h2>
          </div>
          <Link
            to="/shop?newArrival=true"
            className="text-sm font-medium hover:text-accent inline-flex items-center gap-1"
          >
            Shop new <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {arrLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square w-full" />
              ))
            : arrivalsRes?.data.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      </section>

      {/* Newsletter */}
      <section className="container pt-12">
        <div className="rounded-xl border border-border bg-card px-6 py-14 sm:px-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            The ShopSphere Dispatch
          </p>
          <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-semibold">
            Quiet releases, early access.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Receive occasional notes when new studio collaborations and restocks arrive. No spam, ever.
          </p>
          <form
            onSubmit={handleSubscribe}
            className="mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for newsletter"
            />
            <Button type="submit" disabled={subscribing}>
              {subscribing ? 'Joining...' : 'Subscribe'}
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
