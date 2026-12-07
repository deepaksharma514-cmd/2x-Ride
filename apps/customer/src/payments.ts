import type { Api } from '@shared/lib/api';
import type { Ride, User } from '@shared/lib/types';

export interface OrderResponse {
  order: { mode: 'razorpay' | 'demo'; orderId: string; amount: number; currency: string; keyId?: string };
  prefill: { contact: string; name: string };
}

let scriptPromise: Promise<boolean> | null = null;

/** Loads Razorpay Checkout once. */
export function loadRazorpay(): Promise<boolean> {
  if ((window as any).Razorpay) return Promise.resolve(true);
  scriptPromise ??= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(s);
  });
  return scriptPromise;
}

/** Opens Razorpay Checkout for an order and verifies the result on the server. */
export async function payWithRazorpay(api: Api, ride: Ride, user: User, order: OrderResponse, method: 'upi' | 'card'): Promise<Ride> {
  const ok = await loadRazorpay();
  if (!ok) throw new Error('Payment gateway load nahi hua. Internet check karein.');
  return new Promise<Ride>((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      key: order.order.keyId,
      amount: order.order.amount,
      currency: 'INR',
      name: '2xRide',
      description: `Ride ${ride.id}`,
      order_id: order.order.orderId,
      prefill: { contact: `+91${user.phone}`, name: user.name, method },
      theme: { color: '#6D28D9' },
      handler: async (resp: any) => {
        try {
          const r = await api.post<{ ride: Ride }>('/api/payments/verify', { rideId: ride.id, method, ...resp });
          resolve(r.ride);
        } catch (e) {
          reject(e);
        }
      },
      modal: { ondismiss: () => reject(new Error('Payment cancel kiya gaya')) },
    });
    rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description || 'Payment fail ho gaya')));
    rzp.open();
  });
}
