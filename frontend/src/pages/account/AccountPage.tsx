import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Lock, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useAddresses, useOrders } from '@/hooks/useShop';
import { apiRequest } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState, OrderStatusBadge, PaymentStatusBadge } from '@/components/common/Shared';
import { formatCurrencyExact, formatDate } from '@/utils/cn';

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export function AccountPage() {
  const { user, refreshUser, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const initialTab = location.pathname.includes('/orders') ? 'orders' : 'profile';
  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses' | 'notifications' | 'security'>(initialTab);

  const { data: ordersRes, isLoading: ordersLoading } = useOrders();
  const { data: addresses, refetch: refetchAddresses } = useAddresses();
  const { data: notifications, refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await apiRequest<NotificationRow[]>('/notifications')).data,
  });

  const [profile, setProfile] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phone: user?.phone || '',
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim(),
    phone: user?.phone || '',
    streetLine1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
  });
  const [showAddrForm, setShowAddrForm] = useState(false);

  const updateProfile = useMutation({
    mutationFn: () =>
      apiRequest('/auth/profile', { method: 'PATCH', body: JSON.stringify(profile) }),
    onSuccess: async () => {
      await refreshUser();
      toast.success('Profile updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const changePassword = useMutation({
    mutationFn: () =>
      apiRequest('/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify(passwordForm),
      }),
    onSuccess: async () => {
      toast.success('Password updated. Please sign in again.');
      setPasswordForm({ currentPassword: '', newPassword: '' });
      await logout();
      navigate('/login');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resendVerification = useMutation({
    mutationFn: () => apiRequest('/auth/resend-verification', { method: 'POST' }),
    onSuccess: (res) => toast.success(res.message || 'Verification email requested'),
    onError: (err: Error) => toast.error(err.message),
  });

  const markAllRead = useMutation({
    mutationFn: () => apiRequest('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: async () => {
      await refetchNotifications();
      toast.success('All notifications marked as read');
    },
  });

  const cancelOrder = useMutation({
    mutationFn: (orderId: string) =>
      apiRequest(`/orders/${orderId}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Order cancelled and stock restored');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveAddress = useMutation({
    mutationFn: () =>
      apiRequest('/addresses', { method: 'POST', body: JSON.stringify(addrForm) }),
    onSuccess: async () => {
      await refetchAddresses();
      setShowAddrForm(false);
      toast.success('Address added');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteAddress = useMutation({
    mutationFn: (id: string) => apiRequest(`/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refetchAddresses();
      toast.success('Address removed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const orders = ordersRes?.data ?? [];
  const unreadCount = notifications?.filter((n) => !n.isRead).length ?? 0;

  return (
    <div className="container py-10 sm:py-12">
      <div className="mb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Account</p>
          <h1 className="mt-1 font-editorial text-4xl font-semibold">
            {user?.firstName} {user?.lastName}
          </h1>
          <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-2 mt-1">
            <span>{user?.email}</span>
            {user?.isEmailVerified ? (
              <Badge variant="success">Verified</Badge>
            ) : (
              <>
                <Badge variant="warning">Unverified</Badge>
                <button
                  type="button"
                  disabled={resendVerification.isPending}
                  onClick={() => resendVerification.mutate()}
                  className="text-xs font-medium text-accent hover:underline disabled:opacity-50"
                >
                  Resend verification email
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'profile' as const, label: 'Profile', icon: User },
            { id: 'orders' as const, label: 'Orders', icon: Package },
            { id: 'addresses' as const, label: 'Addresses', icon: MapPin },
            {
              id: 'notifications' as const,
              label: unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts',
              icon: Bell,
            },
            { id: 'security' as const, label: 'Security', icon: Lock },
          ].map((t) => (
            <Button
              key={t.id}
              variant={tab === t.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTab(t.id)}
            >
              <t.icon className="h-3.5 w-3.5" /> {t.label}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'profile' && (
        <div className="max-w-lg subtle-card p-6 space-y-5">
          <h2 className="text-lg font-semibold">Personal Information</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>First Name</Label>
                <Input
                  required
                  value={profile.firstName}
                  onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label>Last Name</Label>
                <Input
                  required
                  value={profile.lastName}
                  onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                  className="mt-1.5"
                />
              </div>
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <Button type="submit" disabled={updateProfile.isPending}>
              {updateProfile.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </form>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-5">
          {ordersLoading ? (
            <p className="text-sm text-muted-foreground">Loading orders...</p>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title="No orders yet"
              description="Once you place an order, you can track shipping and view receipts here."
              action={<Button asChild><Link to="/shop">Shop Now</Link></Button>}
            />
          ) : (
            orders.map((order) => (
              <div key={order.id} className="subtle-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-sm font-semibold">Order {order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={order.status} />
                    <PaymentStatusBadge status={order.paymentStatus} />
                    <span className="ml-2 text-base font-semibold tabular-nums">
                      {formatCurrencyExact(order.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-4 text-sm">
                      <div className="h-14 w-14 rounded-md bg-secondary border border-border/60 overflow-hidden shrink-0">
                        {item.imageUrl && (
                          <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link to={`/products/${item.productSlug}`} className="font-medium hover:text-accent">
                          {item.productName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Qty {item.quantity} · {formatCurrencyExact(item.unitPrice)} each
                          {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                        </p>
                      </div>
                      <span className="font-medium tabular-nums">{formatCurrencyExact(item.totalPrice)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/70 text-xs text-muted-foreground">
                  <div>
                    {order.trackingNumber ? (
                      <span>Tracking: <strong className="text-foreground">{order.trackingNumber}</strong></span>
                    ) : (
                      <span>Shipping: {order.shippingMethod}</span>
                    )}
                  </div>
                  {(order.status === 'PENDING' || order.status === 'CONFIRMED') && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cancelOrder.isPending}
                      onClick={() => cancelOrder.mutate(order.id)}
                    >
                      Cancel Order
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddrForm(!showAddrForm)}>
              <Plus className="h-4 w-4" /> Add Address
            </Button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAddress.mutate();
              }}
              className="subtle-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <Label>Label</Label>
                <Input required value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Full Name</Label>
                <Input required value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Phone</Label>
                <Input required value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Street Address</Label>
                <Input required value={addrForm.streetLine1} onChange={(e) => setAddrForm({ ...addrForm, streetLine1: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>City</Label>
                <Input required value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>State</Label>
                <Input required value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Postal Code</Label>
                <Input required value={addrForm.postalCode} onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label>Country</Label>
                <Input required value={addrForm.country} onChange={(e) => setAddrForm({ ...addrForm, country: e.target.value })} className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={saveAddress.isPending}>Save Address</Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {addresses?.map((addr) => (
              <div key={addr.id} className="subtle-card p-5 space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{addr.label}</span>
                  <div className="flex items-center gap-2">
                    {addr.isDefault && <Badge variant="secondary">Default</Badge>}
                    <button
                      type="button"
                      onClick={() => deleteAddress.mutate(addr.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Delete address"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p>{addr.fullName}</p>
                <p className="text-muted-foreground">{addr.streetLine1}</p>
                <p className="text-muted-foreground">
                  {addr.city}, {addr.state} {addr.postalCode}
                </p>
                <p className="text-muted-foreground">{addr.country}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-4 max-w-2xl">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Notifications</h2>
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
                Mark all read
              </Button>
            )}
          </div>
          {!notifications || notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="All caught up"
              description="Order confirmations, shipping updates, and account alerts will appear here."
            />
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`subtle-card p-4 space-y-1 ${n.isRead ? 'opacity-75' : 'border-l-2 border-l-accent'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <span className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</span>
                </div>
                <p className="text-sm text-muted-foreground">{n.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'security' && (
        <div className="max-w-lg subtle-card p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Change Password</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Updating your password revokes all active refresh tokens and requires signing in again.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              changePassword.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="cur-pw">Current Password</Label>
              <Input
                id="cur-pw"
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="new-pw">New Password</Label>
              <Input
                id="new-pw"
                type="password"
                required
                minLength={8}
                placeholder="Min 8 chars, upper, lower & number"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                className="mt-1.5"
              />
            </div>
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
