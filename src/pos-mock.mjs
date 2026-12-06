import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';

// Demonstration POS channel (docs/PAYMENT_POS.md, stage 2 rehearsal).
// It imitates the shape of a Toss Place Open API integration — an order created in the POS awaiting payment,
// then a webhook when the POS completes or cancels it — without talking to Toss. Nothing here is a real integration.
// Event names follow the public Toss Place order events; the payload fields are our own minimal subset.

export const POS_EVENTS = {
  completed: 'order.order.completed.v1',
  cancelled: 'order.order.cancelled.v1',
};
const KNOWN = new Set(Object.values(POS_EVENTS));

export const posOrderId = (orderId) => `mock-${orderId}`;
export const newWebhookId = () => `mockwh_${randomBytes(12).toString('hex')}`;

// What the simulated POS would send. orderKey carries our order id, as the real integration would.
export function mockEvent(order, kind, at = Date.now()) {
  const eventType = POS_EVENTS[kind];
  if (!eventType) throw new Error('unknown event');
  return { eventType, createdAt: new Date(at).toISOString(), data: { orderId: order.pos_order_id, orderKey: order.id, amount: order.total } };
}

export const sign = (secret, body) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
export function verifySignature(secret, body, signature) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = Buffer.from(sign(secret, body));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Validates an incoming event. Returns { eventType, orderKey, orderId, amount } or null.
export function parseEvent(value) {
  if (!value || typeof value !== 'object' || !KNOWN.has(value.eventType)) return null;
  const data = value.data;
  if (!data || typeof data.orderKey !== 'string' || !/^[a-f0-9]{24}$/.test(data.orderKey)) return null;
  if (typeof data.orderId !== 'string' || data.orderId !== posOrderId(data.orderKey)) return null;
  if (!Number.isInteger(data.amount) || data.amount < 0) return null;
  return { eventType: value.eventType, orderKey: data.orderKey, orderId: data.orderId, amount: data.amount };
}

// Decides what an event does to our order. Pure, so the state rules are testable without a server.
// Returns { action: 'paid' | 'cancelled' | 'ignored', status?, reason? }.
export function transition(order, event) {
  if (!order) return { action: 'ignored', reason: 'unknown_order' };
  if (event.amount !== order.total) return { action: 'ignored', reason: 'amount_mismatch' };
  if (event.eventType === POS_EVENTS.completed) {
    if (order.status === 'cancelled') return { action: 'ignored', reason: 'order_cancelled' };
    if (order.paid_at) return { action: 'ignored', reason: 'already_paid' };
    return { action: 'paid', status: ['awaiting_payment', 'expired'].includes(order.status) ? 'received' : order.status };
  }
  if (['awaiting_payment', 'expired', 'received'].includes(order.status)) return { action: 'cancelled', status: 'cancelled' };
  return { action: 'ignored', reason: order.status === 'cancelled' ? 'already_cancelled' : 'order_in_progress' };
}
