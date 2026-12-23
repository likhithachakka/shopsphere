import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/services/api';
import type { Category, Product } from '@/types';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { formatCurrencyExact } from '@/utils/cn';

export function AdminProductsPage() {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    brand: '',
    categoryId: '',
    price: '',
    compareAtPrice: '',
    stock: '20',
    shortDescription: '',
    description: '',
    imageUrl: '/images/headphones.jpg',
    isFeatured: false,
    isTrending: false,
    isNewArrival: true,
    isActive: true,
  });
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const { data: productsRes } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => apiRequest<Product[]>('/admin/products?limit=100'),
  });

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await apiRequest<Category[]>('/admin/categories')).data,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      sku: `SS-NEW-${Math.floor(Math.random() * 900 + 100)}`,
      brand: 'ShopSphere Studio',
      categoryId: categories?.[0]?.id || '',
      price: '99',
      compareAtPrice: '',
      stock: '20',
      shortDescription: '',
      description: '',
      imageUrl: '/images/ceramic-lamp.jpg',
      isFeatured: false,
      isTrending: false,
      isNewArrival: true,
      isActive: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      categoryId: p.categoryId,
      price: String(p.price),
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      stock: String(p.totalStock),
      shortDescription: p.shortDescription,
      description: p.description,
      imageUrl: p.primaryImage || '',
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
      isNewArrival: p.isNewArrival,
      isActive: p.isActive,
    });
    setDialogOpen(true);
  };

  const saveProduct = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        sku: form.sku,
        brand: form.brand,
        categoryId: form.categoryId,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        stock: Number(form.stock),
        shortDescription: form.shortDescription,
        description: form.description,
        isFeatured: form.isFeatured,
        isTrending: form.isTrending,
        isNewArrival: form.isNewArrival,
        isActive: form.isActive,
        images: [{ url: form.imageUrl, altText: form.name, isPrimary: true }],
      };
      if (editing) {
        return apiRequest(`/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      setDialogOpen(false);
      toast.success(editing ? 'Product updated' : 'Product created');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteProduct = useMutation({
    mutationFn: (id: string) => apiRequest(`/products/${id}`, { method: 'DELETE' }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(res.message || 'Product removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveCategory = useMutation({
    mutationFn: () =>
      apiRequest('/categories', { method: 'POST', body: JSON.stringify(catForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      qc.invalidateQueries({ queryKey: ['categories'] });
      setCatDialogOpen(false);
      setCatForm({ name: '', description: '' });
      toast.success('Category created');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/uploads/image', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({ ...prev, imageUrl: res.data.url }));
      toast.success('Image uploaded to Cloudinary');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cloudinary upload failed');
    } finally {
      setUploading(false);
    }
  };

  const products = productsRes?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl font-semibold">Products & Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Manage catalog listings, stock levels, categories, and Cloudinary imagery.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setCatDialogOpen(true)}>
            <Plus className="h-4 w-4" /> Category
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Product
          </Button>
        </div>
      </div>

      <div className="subtle-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="p-4">Product</th>
              <th className="p-4">Category</th>
              <th className="p-4">Price</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-secondary/30">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    {p.primaryImage && (
                      <img
                        src={p.primaryImage}
                        alt={p.name}
                        className="h-10 w-10 rounded object-cover border border-border"
                      />
                    )}
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.sku}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-muted-foreground">{p.category.name}</td>
                <td className="p-4 font-semibold tabular-nums">{formatCurrencyExact(p.price)}</td>
                <td className="p-4 tabular-nums">
                  {p.totalStock === 0 ? (
                    <Badge variant="destructive">Out</Badge>
                  ) : p.isLowStock ? (
                    <Badge variant="warning">{p.totalStock} low</Badge>
                  ) : (
                    <span>{p.totalStock}</span>
                  )}
                </td>
                <td className="p-4">
                  <Badge variant={p.isActive ? 'success' : 'secondary'}>
                    {p.isActive ? 'Active' : 'Archived'}
                  </Badge>
                </td>
                <td className="p-4 text-right space-x-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(p)}>
                    Edit
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete "{p.name}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Products referenced by existing orders will be safely archived to preserve receipt history.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteProduct.mutate(p.id)}>
                          Confirm Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Create Product'}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProduct.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2"
          >
            <div>
              <Label>Name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>SKU</Label>
              <Input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Brand</Label>
              <Input required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Category</Label>
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Price ($)</Label>
              <Input required type="number" step="0.01" min="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Stock Quantity</Label>
              <Input required type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <Label>Product Image URL (or Upload to Cloudinary)</Label>
              <div className="mt-1 flex gap-2">
                <Input required value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-secondary px-3 text-xs font-medium hover:bg-secondary/80 shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label>Short Description</Label>
              <Input required minLength={5} value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2">
              <Label>Full Description</Label>
              <Textarea required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1" />
            </div>
            <div className="sm:col-span-2 flex flex-wrap gap-5 text-sm">
              {[
                { key: 'isFeatured', label: 'Featured' },
                { key: 'isTrending', label: 'Trending' },
                { key: 'isNewArrival', label: 'New Arrival' },
                { key: 'isActive', label: 'Active' },
              ].map((flag) => (
                <label key={flag.key} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(form[flag.key as keyof typeof form])}
                    onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                  />
                  {flag.label}
                </label>
              ))}
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveProduct.isPending}>
                {saveProduct.isPending ? 'Saving...' : 'Save Product'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Dialog */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Category</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveCategory.mutate();
            }}
            className="space-y-4 pt-2"
          >
            <div>
              <Label>Category Name</Label>
              <Input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="mt-1" />
            </div>
            <Button type="submit" className="w-full" disabled={saveCategory.isPending}>
              Create Category
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
