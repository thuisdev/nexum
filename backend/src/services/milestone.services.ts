import { randomUUID } from 'node:crypto';

import { Prisma } from '../generated/prisma/client.js';
import type { Role } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { formatMoney } from '../lib/disputeMessage.js';
import type { SubmitMilestoneInput } from '../schemas/milestone.schema.js';

const simulatedPayoutRef = () =>
  `SIM-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;

type MilestoneForPayout = {
  id: string;
  title: string;
  amount: Prisma.Decimal;
  projectId: string;
  project: {
    id: string;
    title: string;
    currency: string;
    freelancerId: string | null;
    milestones: Array<{ id: string; status: string }>;
  };
};

type ReleasePayoutOptions = {
  amount?: Prisma.Decimal;
  split?: boolean;
  expectedStatuses: Array<'SUBMITTED' | 'DISPUTED'>;
};

export const releaseMilestonePayout = async (
  tx: Prisma.TransactionClient,
  milestone: MilestoneForPayout,
  approvedBy: string,
  options: ReleasePayoutOptions,
) => {
  const projectId = milestone.projectId;
  const payoutTxRef = simulatedPayoutRef();
  const refundTxRef = options.split ? simulatedPayoutRef() : null;
  const now = new Date();
  const payoutAmount = options.amount ?? milestone.amount;
  const isSplit = Boolean(options.split);
  const refundedAmount = isSplit
    ? new Prisma.Decimal(milestone.amount.toString()).minus(payoutAmount)
    : null;
  const payoutMetadata = {
    milestoneId: milestone.id,
    milestoneTitle: milestone.title,
    amount: payoutAmount.toString(),
    payoutTxRef,
    ...(isSplit && refundedAmount
      ? {
          split: true,
          milestoneAmount: milestone.amount.toString(),
          refundedAmount: refundedAmount.toString(),
          refundTxRef,
        }
      : {}),
  };

  const claimed = await tx.milestone.updateMany({
    where: {
      id: milestone.id,
      status: { in: options.expectedStatuses },
    },
    data: {
      status: 'PAID',
      paidAt: now,
      completedAt: now,
    },
  });

  if (claimed.count === 0) {
    return 'already_released' as const;
  }

  await tx.approval.create({
    data: {
      milestoneId: milestone.id,
      approvedBy,
      payoutTxRef,
      refundTxRef,
      payoutMethod: isSplit ? 'SIMULATED_SPLIT' : 'SIMULATED',
    },
  });

  await tx.activityLog.create({
    data: {
      projectId,
      actorId: approvedBy,
      action: 'MILESTONE_APPROVED',
      metadata: payoutMetadata,
    },
  });

  await tx.activityLog.create({
    data: {
      projectId,
      actorId: approvedBy,
      action: 'MILESTONE_PAID',
      metadata: payoutMetadata,
    },
  });

  const freelancerId = milestone.project.freelancerId;
  if (freelancerId) {
    if (!isSplit) {
      await tx.notification.create({
        data: {
          userId: freelancerId,
          projectId,
          type: 'MILESTONE_APPROVED',
          message: `Milestone "${milestone.title}" was approved`,
        },
      });
    }

    const paymentMessage = isSplit
      ? `${formatMoney(payoutAmount)} ${milestone.project.currency} released as a split for "${milestone.title}"`
      : `${formatMoney(payoutAmount)} ${milestone.project.currency} released for "${milestone.title}"`;

    await tx.notification.create({
      data: {
        userId: freelancerId,
        projectId,
        type: 'PAYMENT_RELEASED',
        message: paymentMessage,
      },
    });
  }

  if (isSplit && refundedAmount && refundTxRef) {
    await tx.activityLog.create({
      data: {
        projectId,
        actorId: approvedBy,
        action: 'MILESTONE_REFUNDED',
        metadata: {
          milestoneId: milestone.id,
          milestoneTitle: milestone.title,
          amount: refundedAmount.toString(),
          refundTxRef,
          split: true,
        },
      },
    });
  }

  await advanceProjectAfterTerminal(tx, milestone, approvedBy, now, 'PAID');

  return { projectId, payoutTxRef, refundTxRef } as const;
};

const isTerminalStatus = (status: string) =>
  status === 'PAID' || status === 'REFUNDED';

async function advanceProjectAfterTerminal(
  tx: Prisma.TransactionClient,
  milestone: MilestoneForPayout,
  actorId: string,
  now: Date,
  currentOutcome: 'PAID' | 'REFUNDED',
) {
  const projectId = milestone.projectId;
  const nextPending = milestone.project.milestones.find(
    (item) => item.id !== milestone.id && item.status === 'PENDING',
  );

  if (nextPending) {
    await tx.milestone.update({
      where: { id: nextPending.id },
      data: { status: 'IN_PROGRESS' },
    });
    return;
  }

  const allTerminal = milestone.project.milestones.every(
    (item) => item.id === milestone.id || isTerminalStatus(item.status),
  );

  if (!allTerminal) {
    return;
  }

  const anyPaid =
    currentOutcome === 'PAID' ||
    milestone.project.milestones.some(
      (item) => item.id !== milestone.id && item.status === 'PAID',
    );

  const splitApproval = await tx.approval.findFirst({
    where: {
      payoutMethod: 'SIMULATED_SPLIT',
      milestone: { projectId },
    },
    select: { id: true },
  });

  await tx.project.update({
    where: { id: projectId },
    data: {
      status: 'COMPLETED',
      escrowStatus: splitApproval ? 'SPLIT' : anyPaid ? 'RELEASED' : 'REFUNDED',
      completedAt: now,
    },
  });

  await tx.activityLog.create({
    data: {
      projectId,
      actorId,
      action: 'PROJECT_COMPLETED',
      metadata: { title: milestone.project.title },
    },
  });
}

/** Arbiter rules for the client — simulated refund, milestone is terminal. */
export const refundMilestone = async (
  tx: Prisma.TransactionClient,
  milestone: MilestoneForPayout,
  actorId: string,
) => {
  const projectId = milestone.projectId;
  const now = new Date();

  const claimed = await tx.milestone.updateMany({
    where: { id: milestone.id, status: 'DISPUTED' },
    data: {
      status: 'REFUNDED',
      completedAt: now,
    },
  });

  if (claimed.count === 0) {
    return 'already_released' as const;
  }

  await tx.activityLog.create({
    data: {
      projectId,
      actorId,
      action: 'MILESTONE_REFUNDED',
      metadata: {
        milestoneId: milestone.id,
        milestoneTitle: milestone.title,
        amount: milestone.amount.toString(),
      },
    },
  });

  await advanceProjectAfterTerminal(tx, milestone, actorId, now, 'REFUNDED');

  return { projectId } as const;
};

/** Freelancer submits or replaces work while the milestone is still awaiting review. */
export const submitMilestone = async (
  milestoneId: string,
  freelancerId: string,
  input: SubmitMilestoneInput,
  fileUrl: string | null,
) => {
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: { project: true },
  });

  if (!milestone) {
    return null;
  }

  if (milestone.project.freelancerId !== freelancerId) {
    return 'forbidden' as const;
  }

  if (milestone.project.status !== 'IN_PROGRESS') {
    return 'project_not_active' as const;
  }

  if (
    milestone.status !== 'IN_PROGRESS' &&
    milestone.status !== 'SUBMITTED'
  ) {
    return 'invalid_status' as const;
  }

  const projectId = milestone.projectId;

  let outcome;
  try {
    outcome = await prisma.$transaction(async (tx) => {
    const claimed = await tx.milestone.updateMany({
      where: {
        id: milestoneId,
        status: { in: ['IN_PROGRESS', 'SUBMITTED'] },
      },
      data: { status: 'SUBMITTED' },
    });

    if (claimed.count === 0) {
      return 'invalid_status' as const;
    }

    const latest = await tx.submission.findFirst({
      where: { milestoneId },
      orderBy: { version: 'desc' },
      select: { fileUrl: true, version: true },
    });

    const storedFileUrl = fileUrl ?? latest?.fileUrl ?? null;
    const nextVersion = (latest?.version ?? 0) + 1;

    await tx.submission.create({
      data: {
        milestoneId,
        submittedBy: freelancerId,
        content: input.content,
        fileUrl: storedFileUrl,
        version: nextVersion,
      },
    });

    await tx.activityLog.create({
      data: {
        projectId,
        actorId: freelancerId,
        action: 'MILESTONE_SUBMITTED',
        metadata: {
          milestoneId,
          milestoneTitle: milestone.title,
          hasFile: Boolean(storedFileUrl),
          version: nextVersion,
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: milestone.project.clientId,
        projectId,
        type: 'MILESTONE_SUBMITTED',
        message:
          nextVersion === 1
            ? `Work submitted for milestone "${milestone.title}"`
            : `Updated work submitted for milestone "${milestone.title}"`,
      },
    });

    return { projectId } as const;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return 'invalid_status' as const;
    }
    throw error;
  }

  return outcome;
};

/** Client approves a SUBMITTED milestone — simulated payout, advances workflow. */
export const approveMilestone = async (
  milestoneId: string,
  clientId: string,
) => {
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: {
      project: {
        include: { milestones: { orderBy: { orderIndex: 'asc' } } },
      },
    },
  });

  if (!milestone) {
    return null;
  }

  if (milestone.project.clientId !== clientId) {
    return 'forbidden' as const;
  }

  if (milestone.project.status !== 'IN_PROGRESS') {
    return 'project_not_active' as const;
  }

  if (milestone.status !== 'SUBMITTED') {
    return 'invalid_status' as const;
  }

  const projectId = milestone.projectId;

  const payout = await prisma.$transaction(async (tx) => {
    const released = await releaseMilestonePayout(tx, milestone, clientId, {
      expectedStatuses: ['SUBMITTED'],
    });

    // Phase 2: on-chain release via smart contract using payoutTxRef
    return released;
  });

  if (payout === 'already_released') {
    return 'invalid_status' as const;
  }

  return { projectId, payoutTxRef: payout.payoutTxRef } as const;
};

/** Client sends SUBMITTED work back — no payout, freelancer can submit again. */
export const returnMilestone = async (milestoneId: string, clientId: string) => {
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: { project: true },
  });

  if (!milestone) {
    return null;
  }

  if (milestone.project.clientId !== clientId) {
    return 'forbidden' as const;
  }

  if (milestone.project.status !== 'IN_PROGRESS') {
    return 'project_not_active' as const;
  }

  if (milestone.status !== 'SUBMITTED') {
    return 'invalid_status' as const;
  }

  const projectId = milestone.projectId;
  const freelancerId = milestone.project.freelancerId;

  const outcome = await prisma.$transaction(async (tx) => {
    const claimed = await tx.milestone.updateMany({
      where: { id: milestoneId, status: 'SUBMITTED' },
      data: { status: 'IN_PROGRESS' },
    });

    if (claimed.count === 0) {
      return 'invalid_status' as const;
    }

    await tx.activityLog.create({
      data: {
        projectId,
        actorId: clientId,
        action: 'MILESTONE_CHANGES_REQUESTED',
        metadata: {
          milestoneId,
          milestoneTitle: milestone.title,
        },
      },
    });

    if (freelancerId) {
      await tx.notification.create({
        data: {
          userId: freelancerId,
          projectId,
          type: 'MILESTONE_CHANGES_REQUESTED',
          message: `Changes requested on "${milestone.title}"`,
        },
      });
    }

    return { projectId } as const;
  });

  return outcome;
};

/** Latest deliverable for a project member — not a public job viewer. */
export const getMilestoneAttachment = async (
  milestoneId: string,
  userId: string,
  userRole: Role,
) => {
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: {
      submissions: {
        orderBy: { version: 'desc' },
        take: 1,
        select: { fileUrl: true },
      },
      project: {
        select: {
          clientId: true,
          freelancerId: true,
          invitedFreelancerId: true,
          arbiterId: true,
        },
      },
    },
  });

  if (!milestone) {
    return null;
  }

  const isMember =
    userRole === 'ADMIN' ||
    milestone.project.clientId === userId ||
    milestone.project.freelancerId === userId ||
    milestone.project.invitedFreelancerId === userId ||
    (userRole === 'ARBITER' && milestone.project.arbiterId === userId);

  if (!isMember) {
    return 'forbidden' as const;
  }

  const fileUrl = milestone.submissions[0]?.fileUrl;
  if (!fileUrl) {
    return 'no_file' as const;
  }

  return { fileUrl };
};
