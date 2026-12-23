import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiRequest, buildQuery } from '@/services/api';
import type { AdminUserRow } from '@/types';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrencyExact, formatDate } from '@/utils/cn';

export function AdminCustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: usersRes } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () =>
      apiRequest<AdminUserRow[]>(`/admin/users${buildQuery({ q: search || undefined, limit: 50 })}`),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(res.message || 'Status updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-4xl font-semibold">Customers</h1>
          <p className="text-sm text-muted-foreground">View registered users, lifetime spend, and manage access.</p>
        </div>
        <Input
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64"
        />
      </div>

      <div className="subtle-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="p-4">User</th>
              <th className="p-4">Role</th>
              <th className="p-4">Joined</th>
              <th className="p-4">Orders</th>
              <th className="p-4">Total Spent</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {usersRes?.data.map((u) => (
              <tr key={u.id}>
                <td className="p-4">
                  <p className="font-medium">{u.firstName} {u.lastName}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </td>
                <td className="p-4">
                  <Badge variant={u.role === 'ADMIN' ? 'accent' : 'secondary'}>{u.role}</Badge>
                </td>
                <td className="p-4 text-xs text-muted-foreground">{formatDate(u.createdAt)}</td>
                <td className="p-4 tabular-nums">{u.orderCount}</td>
                <td className="p-4 font-semibold tabular-nums">{formatCurrencyExact(u.totalSpent)}</td>
                <td className="p-4">
                  <Badge variant={u.isActive ? 'success' : 'destructive'}>
                    {u.isActive ? 'Active' : 'Suspended'}
                  </Badge>
                </td>
                <td className="p-4 text-right">
                  {u.role !== 'ADMIN' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleStatus.mutate({ id: u.id, isActive: !u.isActive })}
                    >
                      {u.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
