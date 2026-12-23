import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { AlertCircle, CheckCircle2, Lock, MapPin, Plus, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/services/api';
import { useAddresses } from '@/hooks/useShop';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatCurrencyExact } from '@/utils/cn';
import type { Address, Cart } from '@/types';

const stripePubKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;
const stripePromise = stripePubKey ? loadStripe(stripePubKey) : null;

function StripePaymentForm({
  orderNumber,
  amount,
  onSuccess,
}: {
  orderNumber: string;
  amount: number;
  onSuccess: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setProcessing(true);
    setErrorMsg(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
    });

    if (error) {
      setErrorMsg(error.message || 'Payment failed. Please verify your details and try again.');
      setProcessing(false);
    } else if (paymentIntent?.status === 'succeeded') {
      toast.success(`Payment succeeded for order ${orderNumber}`);
      onSuccess();
    } else {
      toast.info(`Payment status: ${paymentIntent?.status}`);
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="rounded-lg border border-border bg-card p-4">
        <PaymentElement />
      </div>
      {errorMsg && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={!stripe || processing}>
        <Lock className="h-4 w-4" />
        {processing ? 'Verifying Payment...' : `Pay ${formatCurrencyExact(amount)}`}
      </Button>
    </form>
  );
}

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: addresses, refetch: refetchAddresses } = useAddresses();
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [shippingMethod, setShippingMethod] = useState<'STANDARD' | 'EXPRESS'>('STANDARD');
  const [couponCode, setCouponCode] = useState(searchParams.get('coupon') || '');
  const [appliedCoupon, setAppliedCoupon] = useState(searchParams.get('coupon') || '');
  const [showNewAddress, setShowNewAddress] = useState(false);

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    streetLine1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
  });

  const [intentData, setIntentData] = useState<{
    orderId: string;
    orderNumber: string;
    clientSecret: string;
    amount: number;
  } | null>(null);
  const [creatingIntent, setCreatingIntent] = useState(false);
  const [orderComplete, setOrderComplete] = useState<string | null>(null);

  const { data: stripeConfig } = useQuery({
    queryKey: ['stripe-config'],
    queryFn: async () =>
      (await apiRequest<{ configured: boolean; webhookConfigured: boolean; missingVariables: string[] }>(
        '/payments/config',
      )).data,
  });

  const { data: previewCart } = useQuery({
    queryKey: ['cart-preview', shippingMethod, appliedCoupon],
    queryFn: async () =>
      (
        await apiRequest<Cart>('/cart/preview', {
          method: 'POST',
          body: JSON.stringify({
            shippingMethod,
            couponCode: appliedCoupon || undefined,
          }),
        })
      ).data,
  });

  useEffect(() => {
    if (addresses && addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<Address>('/addresses', {
        method: 'POST',
        body: JSON.stringify({ ...newAddr, isDefault: true }),
      });
      await refetchAddresses();
      setSelectedAddressId(res.data.id);
      setShowNewAddress(false);
      toast.success('Shipping address saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save address');
    }
  };

  const handleCreatePaymentIntent = async () => {
    if (!selectedAddressId) {
      toast.error('Please select or add a shipping address.');
      return;
    }
    setCreatingIntent(true);
    try {
      const res = await apiRequest<{
        orderId: string;
        orderNumber: string;
        clientSecret: string;
        amount: number;
      }>('/payments/create-intent', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddressId,
          shippingMethod,
          couponCode: appliedCoupon || undefined,
        }),
      });
      setIntentData(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to initialize Stripe checkout');
    } finally {
      setCreatingIntent(false);
    }
  };

  if (orderComplete) {
    return (
      <div className="container py-20 max-w-lg text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="font-editorial text-4xl font-semibold">Order Confirmed</h1>
        <p className="text-muted-foreground">
          Thank you for shopping with ShopSphere. Order <strong>{orderComplete}</strong> has been received and will be confirmed via Stripe webhook.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button asChild><Link to="/account/orders">View Orders</Link></Button>
          <Button asChild variant="outline"><Link to="/shop">Continue Shopping</Link></Button>
        </div>
      </div>
    );
  }

  if (previewCart && previewCart.items.length === 0 && !intentData) {
    return (
      <div className="container py-20 text-center">
        <h1 className="font-editorial text-3xl font-semibold">Your bag is empty</h1>
        <Button asChild className="mt-6"><Link to="/shop">Browse Collection</Link></Button>
      </div>
    );
  }

  const stripeReady = Boolean(stripeConfig?.configured && stripePromise);

  return (
    <div className="container py-10 sm:py-12">
      <div className="mb-8">
        <h1 className="font-editorial text-4xl font-semibold">Checkout</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Server-verified pricing, atomic inventory reservation, and encrypted Stripe payment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Step 1: Shipping Address */}
          <section className="subtle-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-accent" /> 1. Shipping Address
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setShowNewAddress(!showNewAddress)}>
                <Plus className="h-3.5 w-3.5" /> Add New
              </Button>
            </div>

            {addresses && addresses.length > 0 && !showNewAddress && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`cursor-pointer rounded-md border p-4 text-sm transition ${
                      selectedAddressId === addr.id
                        ? 'border-primary bg-secondary/40'
                        : 'border-border hover:border-foreground/40'
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      className="sr-only"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                    />
                    <p className="font-semibold">{addr.label} — {addr.fullName}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {addr.streetLine1}, {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                    <p className="text-xs text-muted-foreground">{addr.phone}</p>
                  </label>
                ))}
              </div>
            )}

            {(showNewAddress || (addresses && addresses.length === 0)) && (
              <form onSubmit={handleSaveAddress} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <Label>Label</Label>
                  <Input
                    required
                    value={newAddr.label}
                    onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Full Name</Label>
                  <Input
                    required
                    value={newAddr.fullName}
                    onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input
                    required
                    value={newAddr.phone}
                    onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Street Address</Label>
                  <Input
                    required
                    value={newAddr.streetLine1}
                    onChange={(e) => setNewAddr({ ...newAddr, streetLine1: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>City</Label>
                  <Input
                    required
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>State</Label>
                  <Input
                    required
                    value={newAddr.state}
                    onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Postal Code</Label>
                  <Input
                    required
                    value={newAddr.postalCode}
                    onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Country</Label>
                  <Input
                    required
                    value={newAddr.country}
                    onChange={(e) => setNewAddr({ ...newAddr, country: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" size="sm">Save Address</Button>
                </div>
              </form>
            )}
          </section>

          {/* Step 2: Delivery Method */}
          <section className="subtle-card p-6 space-y-4">
            <h2 className="text-base font-semibold">2. Delivery Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'STANDARD' as const, label: 'Standard Shipping', eta: '4–6 business days', note: 'Free over $150, else $12' },
                { id: 'EXPRESS' as const, label: 'Express Courier', eta: '1–2 business days', note: '$24 flat rate' },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`cursor-pointer rounded-md border p-4 text-sm transition ${
                    shippingMethod === opt.id
                      ? 'border-primary bg-secondary/40'
                      : 'border-border hover:border-foreground/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="shipping"
                    className="sr-only"
                    checked={shippingMethod === opt.id}
                    onChange={() => setShippingMethod(opt.id)}
                  />
                  <p className="font-semibold">{opt.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{opt.eta} · {opt.note}</p>
                </label>
              ))}
            </div>
          </section>

          {/* Step 3: Payment */}
          <section className="subtle-card p-6 space-y-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Lock className="h-4 w-4 text-accent" /> 3. Payment (Stripe Test Mode)
            </h2>

            {!stripeReady ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4" />
                  Stripe credentials are not configured yet
                </div>
                <p className="text-xs leading-relaxed">
                  ShopSphere never simulates fake payments. To enable live Stripe test-mode checkout, configure:
                </p>
                <ul className="list-disc pl-5 text-xs font-mono space-y-0.5">
                  <li>backend/.env → STRIPE_SECRET_KEY=sk_test_...</li>
                  <li>backend/.env → STRIPE_WEBHOOK_SECRET=whsec_...</li>
                  <li>frontend/.env → VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...</li>
                </ul>
              </div>
            ) : intentData && stripePromise ? (
              <Elements
                stripe={stripePromise}
                options={{ clientSecret: intentData.clientSecret }}
              >
                <StripePaymentForm
                  orderNumber={intentData.orderNumber}
                  amount={intentData.amount}
                  onSuccess={() => {
                    qc.invalidateQueries({ queryKey: ['cart'] });
                    qc.invalidateQueries({ queryKey: ['orders'] });
                    setOrderComplete(intentData.orderNumber);
                  }}
                />
              </Elements>
            ) : (
              <Button
                size="lg"
                className="w-full"
                disabled={creatingIntent || !selectedAddressId}
                onClick={handleCreatePaymentIntent}
              >
                {creatingIntent ? 'Reserving Inventory...' : 'Continue to Payment'}
              </Button>
            )}
          </section>
        </div>

        {/* Order Summary */}
        <aside className="subtle-card p-6 h-fit space-y-5">
          <h2 className="text-base font-semibold">Order Summary</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {previewCart?.items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 text-sm">
                <div className="h-12 w-12 rounded border border-border bg-secondary overflow-hidden shrink-0">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">Qty {item.quantity}</p>
                </div>
                <span className="font-medium tabular-nums">{formatCurrencyExact(item.lineTotal)}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 border-t border-border pt-4">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code"
                className="pl-9 uppercase"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAppliedCoupon(couponCode.trim().toUpperCase())}
            >
              Apply
            </Button>
          </div>
          {previewCart?.couponError && (
            <p className="text-xs text-destructive">{previewCart.couponError}</p>
          )}

          {previewCart && (
            <div className="space-y-2.5 border-t border-border pt-4 text-sm tabular-nums">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>{formatCurrencyExact(previewCart.subtotal)}</span>
              </div>
              {previewCart.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({previewCart.appliedCoupon?.code})</span>
                  <span>-{formatCurrencyExact(previewCart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span>
                  {previewCart.shippingCost === 0
                    ? 'Free'
                    : formatCurrencyExact(previewCart.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Estimated Tax</span>
                <span>{formatCurrencyExact(previewCart.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-foreground">
                <span>Total</span>
                <span>{formatCurrencyExact(previewCart.totalAmount)}</span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-muted-foreground text-center">
            Card details are handled exclusively by Stripe. ShopSphere never stores card numbers or CVVs.
          </p>
        </aside>
      </div>
    </div>
  );
}
