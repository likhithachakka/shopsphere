import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Package,
  ShoppingCart,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '@/services/api';
import type { AdminAnalytics, AdminOverview } from '@/types';
import { formatCurrencyExact, formatDate } from '@/utils/cn';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/common/Shared';
import { Skeleton } from '@/components/ui/badge';

export function AdminDashboardPage() {
  const { data: overview, isLoading: ovLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => (await apiRequest<AdminOverview>('/admin/overview')).data,
  });

  const { data: analytics, isLoading: anLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await apiRequest<AdminAnalytics>('/admin/analytics')).data,
  });

  const kpis = [
    {
      label: 'Total Revenue',
      value: overview ? formatCurrencyExact(overview.totalRevenue) : '—',
      icon: DollarSign,
    },
    { label: 'Total Orders', value: overview?.totalOrders ?? '—', icon: ShoppingCart },
    { label: 'Customers', value: overview?.totalCustomers ?? '—', icon: Users },
    { label: 'Active Products', value: overview?.totalProducts ?? '—', icon: Package },
    { label: 'Pending Orders', value: overview?.pendingOrders ?? '—', icon: Clock },
    {
      label: 'Low-Stock Items',
      value: overview?.lowStockCount ?? '—',
      icon: AlertTriangle,
      warn: (overview?.lowStockCount ?? 0) > 0,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-4xl font-semibold">Dashboard Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Live store metrics queried directly from PostgreSQL.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="subtle-card p-5 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <span className="text-xs font-medium truncate">{kpi.label}</span>
              <kpi.icon className={`h-4 w-4 shrink-0 ${kpi.warn ? 'text-amber-600' : ''}`} />
            </div>
            {ovLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <p className={`text-xl sm:text-2xl font-semibold tabular-nums truncate ${kpi.warn ? 'text-amber-700' : ''}`}>
                {kpi.value}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="subtle-card p-6">
          <h2 className="text-base font-semibold mb-1">Revenue Trend (Last 30 Days)</h2>
          <p className="text-xs text-muted-foreground mb-5">Verified paid orders only</p>
          <div className="h-72">
            {anLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics?.revenueSeries ?? []}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1E2421" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#1E2421" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E1D8" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#7A746B" />
                  <YAxis tick={{ fontSize: 11 }} stroke="#7A746B" tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(val) => formatCurrencyExact(Number(val))} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#1E2421"
                    strokeWidth={2}
                    fill="url(#revFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="subtle-card p-6">
          <h2 className="text-base font-semibold mb-1">Category Performance</h2>
          <p className="text-xs text-muted-foreground mb-5">Revenue contribution by department</p>
          <div className="h-72">
            {anLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.categoryPerformance ?? []} margin={{ bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E1D8" />
                  <XAxis
                    dataKey="category"
                    interval={0}
                    tick={{ fontSize: 11 }}
                    stroke="#7A746B"
                  />
                  <YAxis tick={{ fontSize: 11 }} stroke="#7A746B" tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(val) => formatCurrencyExact(Number(val))} />
                  <Bar dataKey="revenue" fill="#B85D3B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="subtle-card p-6 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-accent hover:underline">
              Manage all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="pb-3 pr-4">Order</th>
                  <th className="pb-3 pr-4">Customer</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Payment</th>
                  <th className="pb-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {analytics?.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-medium">
                      <div>{o.orderNumber}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <div>{o.customerName}</div>
                      <div className="text-xs text-muted-foreground">{o.customerEmail}</div>
                    </td>
                    <td className="py-3 pr-4"><OrderStatusBadge status={o.status} /></td>
                    <td className="py-3 pr-4"><PaymentStatusBadge status={o.paymentStatus} /></td>
                    <td className="py-3 text-right font-semibold tabular-nums">
                      {formatCurrencyExact(o.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="subtle-card p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold">Low Stock Alerts</h2>
              <Link to="/admin/products" className="text-xs font-medium text-accent hover:underline">
                Restock
              </Link>
            </div>
            {overview?.lowStockProducts.length === 0 ? (
              <p className="text-xs text-muted-foreground">All inventory levels are healthy.</p>
            ) : (
              <ul className="space-y-3">
                {overview?.lowStockProducts.map((item) => (
                  <li
                    key={item.inventoryId}
                    className="flex items-center justify-between text-sm rounded-md bg-amber-50/70 border border-amber-200 px-3 py-2"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.sku}</p>
                    </div>
                    <span className="text-xs font-semibold text-amber-800 shrink-0 tabular-nums">
                      {item.quantity} left
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <h2 className="text-base font-semibold mb-3">Best Sellers</h2>
            <ul className="space-y-2.5">
              {analytics?.bestSellingProducts.slice(0, 4).map((p) => (
                <li key={p.id} className="flex items-center justify-between text-sm gap-3">
                  <span className="truncate">{p.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                    {p.salesCount} sold
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
