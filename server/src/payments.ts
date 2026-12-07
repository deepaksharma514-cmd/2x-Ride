import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';

export interface PaymentOrder {
  mode: 'razorpay' | 'demo';
  orderId: string;
  amount: number; // paise
  currency: 'INR';
  keyId?: string;
}

/**
 * Razorpay integration. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to go live (use rzp_test_ keys first).
 * Without keys the server runs in demo mode: orders are simulated and the app shows a demo checkout.
 */
export class Payments {
  private rzp?: Razorpay;
  constructor(private keyId = process.env.RAZORPAY_KEY_ID, private keySecret = process.env.RAZORPAY_KEY_SECRET) {
    if (keyId && keySecret) this.rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  get mode(): 'razorpay' | 'demo' {
    return this.rzp ? 'razorpay' : 'demo';
  }

  get publicKey() {
    return this.rzp ? this.keyId : undefined;
  }

  async createOrder(amountRupees: number, receipt: string): Promise<PaymentOrder> {
    const amount = Math.round(amountRupees * 100);
    if (!this.rzp) return { mode: 'demo', orderId: `demo_order_${receipt}_${Date.now()}`, amount, currency: 'INR' };
    const order = await this.rzp.orders.create({ amount, currency: 'INR', receipt: receipt.slice(0, 40) });
    return { mode: 'razorpay', orderId: order.id, amount, currency: 'INR', keyId: this.keyId };
  }

  /** Verifies the checkout signature: HMAC_SHA256(order_id|payment_id, key_secret). */
  verify(orderId: string, paymentId: string, signature: string): boolean {
    if (!this.keySecret) return false;
    return verifySignature(orderId, paymentId, signature, this.keySecret);
  }
}

export function verifySignature(orderId: string, paymentId: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyWebhook(body: Buffer, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(body).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
