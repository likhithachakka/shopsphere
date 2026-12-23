import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart, useWishlist } from '@/hooks/useShop';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function StorefrontLayout() {
  const { user, isAuthenticated, isAdmin, logout, setCartDrawerOpen } = useAuth();
  const { data: cart } = useCart();
  const { data: wishlist } = useWishlist();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/shop?q=${encodeURIComponent(trimmed)}`);
      setSearchOpen(false);
      setMobileMenuOpen(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Announcement Bar */}
      <div className="bg-primary text-primary-foreground text-center text-[11px] font-medium tracking-wider uppercase py-2 px-4">
        Complimentary standard shipping on orders over $150 · Use code{' '}
        <span className="underline underline-offset-2 font-semibold">WELCOME10</span> for 10% off
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between gap-4">
          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden rounded-md p-2 text-foreground hover:bg-secondary"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Brand */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="font-editorial text-2xl font-semibold tracking-tight text-foreground">
              ShopSphere
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <Link to="/shop" className="hover:text-foreground transition-colors">
              Shop All
            </Link>
            <Link to="/shop?category=audio" className="hover:text-foreground transition-colors">
              Audio
            </Link>
            <Link to="/shop?category=home-living" className="hover:text-foreground transition-colors">
              Home
            </Link>
            <Link to="/shop?category=apparel" className="hover:text-foreground transition-colors">
              Apparel
            </Link>
            <Link to="/shop?category=accessories" className="hover:text-foreground transition-colors">
              Accessories
            </Link>
            <Link to="/shop?category=workspace" className="hover:text-foreground transition-colors">
              Workspace
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="rounded-md p-2 text-foreground hover:bg-secondary transition-colors"
              aria-label="Search products"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            <Link
              to="/wishlist"
              className="relative rounded-md p-2 text-foreground hover:bg-secondary transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="h-[18px] w-[18px]" />
              {wishlist && wishlist.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="relative rounded-md p-2 text-foreground hover:bg-secondary transition-colors"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="h-[18px] w-[18px]" />
              {cart && cart.itemCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {cart.itemCount}
                </span>
              )}
            </button>

            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="ml-1 flex items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-secondary transition-colors"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{user.firstName}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <div className="px-2.5 py-2">
                    <p className="text-sm font-medium">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/account" className="cursor-pointer">
                      <User className="mr-2 h-4 w-4" /> My Account
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/account/orders" className="cursor-pointer">
                      <Package className="mr-2 h-4 w-4" /> Order History
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link to="/admin" className="cursor-pointer text-accent font-medium">
                          <ShieldCheck className="mr-2 h-4 w-4" /> Admin Console
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-destructive focus:text-destructive"
                    onClick={async () => {
                      await logout();
                      navigate('/');
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" variant="default" className="ml-1 hidden sm:inline-flex">
                <Link to="/login">Sign In</Link>
              </Button>
            )}
          </div>
        </div>

        {/* Expanding Search Bar */}
        {searchOpen && (
          <div className="border-t border-border bg-card py-3">
            <form onSubmit={handleSearch} className="container flex items-center gap-3">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input
                autoFocus
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headphones, ceramics, keyboards, watches..."
                className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
              />
              <Button type="submit" size="sm">
                Search
              </Button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border bg-card px-6 py-4 space-y-3">
            {[
              { label: 'Shop All', to: '/shop' },
              { label: 'Audio', to: '/shop?category=audio' },
              { label: 'Home & Living', to: '/shop?category=home-living' },
              { label: 'Apparel', to: '/shop?category=apparel' },
              { label: 'Accessories', to: '/shop?category=accessories' },
              { label: 'Workspace', to: '/shop?category=workspace' },
              { label: 'Wishlist', to: '/wishlist' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm font-medium text-foreground hover:text-accent"
              >
                {item.label}
              </Link>
            ))}
            {!isAuthenticated && (
              <Button asChild className="w-full mt-2">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  Sign In / Register
                </Link>
              </Button>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-[#F3EFE8] mt-20">
        <div className="container py-14 grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3 md:col-span-1">
            <span className="font-editorial text-2xl font-semibold text-foreground">
              ShopSphere
            </span>
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Discover. Shop. Experience.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Thoughtfully curated audio, home design, apparel, and workspace objects built to endure.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Shop
            </h4>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li><Link to="/shop" className="hover:text-foreground">All Products</Link></li>
              <li><Link to="/shop?category=audio" className="hover:text-foreground">Audio</Link></li>
              <li><Link to="/shop?category=home-living" className="hover:text-foreground">Home & Living</Link></li>
              <li><Link to="/shop?category=workspace" className="hover:text-foreground">Workspace</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Account
            </h4>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li><Link to="/account" className="hover:text-foreground">Profile & Addresses</Link></li>
              <li><Link to="/account/orders" className="hover:text-foreground">Order Tracking</Link></li>
              <li><Link to="/wishlist" className="hover:text-foreground">Wishlist</Link></li>
              <li><Link to="/cart" className="hover:text-foreground">Shopping Bag</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground mb-4">
              Assurance
            </h4>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li>Encrypted Stripe Checkout</li>
              <li>30-Day Effortless Returns</li>
              <li>2-Year Hardware Warranty</li>
              <li>Carbon-Neutral Delivery</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border/80">
          <div className="container flex flex-col sm:flex-row items-center justify-between gap-2 py-5 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} ShopSphere. All rights reserved.</span>
            <span>Built with React, TypeScript, Express, Prisma & PostgreSQL</span>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
