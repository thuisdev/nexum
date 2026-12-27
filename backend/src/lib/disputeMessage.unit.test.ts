import { describe, expect, it } from 'vitest';

import { Prisma } from '../generated/prisma/client.js';
import { disputeResolvedMessage, formatMoney } from './disputeMessage.js';

describe('formatMoney', () => {
  it('keeps both decimal places', () => {
    expect(formatMoney(new Prisma.Decimal('400'))).toBe('400.00');
    expect(formatMoney('400.5')).toBe('400.50');
  });
});

describe('disputeResolvedMessage', () => {
  it('says when the freelancer is paid', () => {
    expect(
      disputeResolvedMessage({
        title: 'Design',
        outcome: 'RESOLVED_FREELANCER',
        currency: 'USDC',
        amount: new Prisma.Decimal('400'),
      }),
    ).toBe('Dispute on "Design" released 400.00 USDC to the freelancer');
  });

  it('says when the client is refunded', () => {
    expect(
      disputeResolvedMessage({
        title: 'Design',
        outcome: 'RESOLVED_CLIENT',
        currency: 'USDC',
        amount: '400.5',
      }),
    ).toBe('Dispute on "Design" refunded 400.50 USDC to the client');
  });

  it('names both sides of a split', () => {
    expect(
      disputeResolvedMessage({
        title: 'Design',
        outcome: 'SPLIT',
        currency: 'USDC',
        amount: '100.01',
        freelancerShare: '50',
        clientShare: '50.01',
      }),
    ).toBe(
      'Dispute on "Design" split 50.00 USDC to the freelancer and 50.01 USDC to the client',
    );
  });
});
