import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiRequest, buildQuery } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import type { Address, Cart, Category, Order, Product, WishlistItem } from '@/types';

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiRequest<Category[]>('/categories')).data,
    staleTime: 5 * 60 * 1000,
  });
}

export function useBrands() {
  return useQuery({
    queryKey: ['brands'],
    queryFn: async () => (await apiRequest<string[]>('/products/brands')).data,
    staleTime: 5 * 60 * 1000,
  });
}

export function useProducts(params: Record<string, string | number | boolean | undefined>) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: async () => apiRequest<Product[]>(`/products${buildQuery(params)}`),
  });
}

export function useProduct(slug: string) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await apiRequest<Product>(`/products/${slug}`)).data,
    enabled: Boolean(slug),
  });
}

export function useCart() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['cart'],
    queryFn: async () => (await apiRequest<Cart>('/cart')).data,
    enabled: isAuthenticated,
  });
}

export function useAddToCart() {
  const qc = useQueryClient();
  const { setCartDrawerOpen } = useAuth();
  return useMutation({
    mutationFn: async (payload: { productId: string; variantId?: string | null; quantity?: number }) =>
      (
        await apiRequest<Cart>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ ...payload, quantity: payload.quantity ?? 1 }),
        })
      ).data,
    onSuccess: (cart) => {
      qc.setQueryData(['cart'], cart);
      setCartDrawerOpen(true);
      toast.success('Added to your bag');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      (
        await apiRequest<Cart>(`/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        })
      ).data,
    onSuccess: (cart) => qc.setQueryData(['cart'], cart),
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useRemoveCartItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) =>
      (await apiRequest<Cart>(`/cart/items/${itemId}`, { method: 'DELETE' })).data,
    onSuccess: (cart) => {
      qc.setQueryData(['cart'], cart);
      toast.success('Item removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useWishlist() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['wishlist'],
    queryFn: async () => (await apiRequest<WishlistItem[]>('/wishlist')).data,
    enabled: isAuthenticated,
  });
}

export function useToggleWishlist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ productId, saved }: { productId: string; saved: boolean }) => {
      if (saved) {
        return (await apiRequest<WishlistItem[]>(`/wishlist/items/${productId}`, { method: 'DELETE' }))
          .data;
      }
      return (
        await apiRequest<WishlistItem[]>('/wishlist/items', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        })
      ).data;
    },
    onSuccess: (items, vars) => {
      qc.setQueryData(['wishlist'], items);
      toast.success(vars.saved ? 'Removed from wishlist' : 'Saved to wishlist');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useAddresses() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['addresses'],
    queryFn: async () => (await apiRequest<Address[]>('/addresses')).data,
    enabled: isAuthenticated,
  });
}

export function useOrders() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['orders'],
    queryFn: async () => apiRequest<Order[]>('/orders?limit=20'),
    enabled: isAuthenticated,
  });
}
