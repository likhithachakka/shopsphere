import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/services/api';
import type { Coupon } from '@/types';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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

export function AdminCouponsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discountValue: '15',
    minOrderAmount: '50',
    usageLimit: '100',
  });

  const { data: coupons } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: async () => (await apiRequest<Coupon[]>('/coupons')).data,
  });

  const createCoupon = useMutation({
    mutationFn: () =>
      apiRequest('/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: form.code,
          description: form.description || null,
          discountType: form.discountType,
          discountValue: Number(form.discountValue),
          minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : null,
          usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
          isActive: true,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      setOpen(false);
      setForm({ code: '', description: '', discountType: 'PERCENTAGE', discountValue: '15', minOrderAmount: '50', usageLimit: '100' });
      toast.success('Coupon created');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/coupons/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      toast.success('Coupon updated');
    },
  });

  const removeCoupon = useMutation({
    mutationFn: (id: string) => apiRequest(`/coupons/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-coupons'] });
      toast.success('Coupon deleted');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl font-semibold">Coupons & Discounts</h1>
          <p className="text-sm text-muted-foreground">Create promotional codes with minimum spend and redemption caps.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New Coupon
        </Button>
      </div>

      <div className="subtle-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="p-4">Code</th>
              <th className="p-4">Discount</th>
              <th className="p-4">Min Order</th>
              <th className="p-4">Usage</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {coupons?.map((c) => (
              <tr key={c.id}>
                <td className="p-4">
                  <p className="font-mono font-semibold">{c.code}</p>
                  {c.description && <p className="text-xs text-muted-foreground">{c.description}</p>}
                </td>
                <td className="p-4 font-semibold tabular-nums">
                  {c.discountType === 'PERCENTAGE'
                    ? `${c.discountValue}% off`
                    : `${formatCurrencyExact(c.discountValue)} off`}
                </td>
                <td className="p-4 tabular-nums">
                  {c.minOrderAmount ? formatCurrencyExact(c.minOrderAmount) : 'None'}
                </td>
                <td className="p-4 tabular-nums">
                  {c.usageCount} / {c.usageLimit ?? '∞'}
                </td>
                <td className="p-4">
                  <Badge variant={c.isActive ? 'success' : 'secondary'}>
                    {c.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </td>
                <td className="p-4 text-right space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleActive.mutate({ id: c.id, isActive: !c.isActive })}
                  >
                    {c.isActive ? 'Pause' : 'Activate'}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        aria-label={`Delete coupon ${c.code}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete coupon "{c.code}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently removes the coupon code from ShopSphere.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => removeCoupon.mutate(c.id)}>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Coupon Code</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createCoupon.mutate();
            }}
            className="space-y-4 pt-2"
          >
            <div>
              <Label>Code</Label>
              <Input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="SUMMER20"
                className="mt-1 uppercase font-mono"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Type</Label>
                <select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value as 'PERCENTAGE' | 'FIXED' })}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed ($)</option>
                </select>
              </div>
              <div>
                <Label>Value</Label>
                <Input required type="number" step="0.01" min="1" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="mt-1" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Min Order ($)</Label>
                <Input type="number" min="0" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Usage Limit</Label>
                <Input type="number" min="1" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} className="mt-1" />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={createCoupon.isPending}>
              Create Coupon
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
