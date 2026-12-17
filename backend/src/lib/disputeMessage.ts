import { Prisma } from '../generated/prisma/client.js';

export function formatMoney(amount: Prisma.Decimal | string) {
  return new Prisma.Decimal(amount.toString()).toFixed(2);
}

export function disputeResolvedMessage(input: {
  title: string;
  outcome: string;
  currency: string;
  amount: Prisma.Decimal | string;
  freelancerShare?: Prisma.Decimal | string;
  clientShare?: Prisma.Decimal | string;
}) {
  const { title, currency } = input;

  if (input.outcome === 'RESOLVED_CLIENT') {
    return `Dispute on "${title}" refunded ${formatMoney(input.amount)} ${currency} to the client`;
  }

  if (
    input.outcome === 'SPLIT' &&
    input.freelancerShare !== undefined &&
    input.clientShare !== undefined
  ) {
    return `Dispute on "${title}" split ${formatMoney(input.freelancerShare)} ${currency} to the freelancer and ${formatMoney(input.clientShare)} ${currency} to the client`;
  }

  return `Dispute on "${title}" released ${formatMoney(input.amount)} ${currency} to the freelancer`;
}
