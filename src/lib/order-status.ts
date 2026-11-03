import type { Tone } from '@/ui';

/** How a Reach order reads to the shopper: paid / delivered, from status + fulfillment_status. */
export function orderStatusLabel(o: { status: string; fulfillmentStatus: string }): { label: string; tone: Tone } {
  if (o.fulfillmentStatus === 'fulfilled') return { label: 'Delivered', tone: 'success' };
  if (o.status === 'paid') return { label: 'Paid · on its way', tone: 'tint' };
  if (o.status === 'pending') return { label: 'Awaiting payment', tone: 'warning' };
  if (o.status === 'cancelled' || o.status === 'failed') return { label: 'Not paid', tone: 'danger' };
  return { label: o.status, tone: 'neutral' };
}
