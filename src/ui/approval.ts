import type { ApprovalStatus } from '@/lib/reach';
import type { Tone } from './index';

/** The badge for a store's listing state, shared by every admin screen. */
export function approvalPill(status: ApprovalStatus, listed: boolean): { label: string; tone: Tone } {
  switch (status) {
    case 'approved':
      return listed ? { label: 'Live', tone: 'success' } : { label: 'Switched off', tone: 'neutral' };
    case 'pending':
      return { label: 'Pending', tone: 'warning' };
    case 'rejected':
      return { label: 'Sent back', tone: 'danger' };
    case 'suspended':
      return { label: 'Paused', tone: 'danger' };
    default:
      return { label: 'Not requested', tone: 'neutral' };
  }
}
