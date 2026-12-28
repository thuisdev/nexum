import { describe, expect, it } from 'vitest'

import {
  canCancelProject,
  canReturnMilestone,
  canSubmitMilestone,
  canWithdrawApplication,
  displayName,
  escrowBadgeLabel,
  escrowStatusCopy,
  formatDeadline,
  mapMilestoneStatus,
  milestoneProgressLabel,
  milestoneProgressPercent,
  mapProjectStatus,
  projectDraftMeta,
  projectEscrowFunded,
} from './projectDisplay'
import type { Milestone, Project } from '@/types/project'

describe('displayName', () => {
  it('prefers displayName over name', () => {
    expect(displayName({ displayName: 'alice.eth', name: 'Alice' })).toBe(
      'alice.eth',
    )
  })

  it('falls back when user is missing', () => {
    expect(displayName(null)).toBe('Anonymous')
  })
})

describe('mapProjectStatus', () => {
  it('maps known statuses', () => {
    expect(mapProjectStatus('IN_PROGRESS')).toBe('IN_PROGRESS')
    expect(mapProjectStatus('COMPLETED')).toBe('COMPLETED')
  })
})

describe('milestone progress', () => {
  it('keeps an unpaid project at zero', () => {
    expect(milestoneProgressLabel(0, 0, 3)).toBe('0 of 3 milestones paid')
    expect(milestoneProgressPercent(0, 0, 3)).toBe(0)
  })

  it('does not show a fully refunded project as unpaid', () => {
    expect(milestoneProgressLabel(0, 3, 3)).toBe('3 of 3 milestones refunded')
    expect(milestoneProgressPercent(0, 3, 3)).toBe(100)
  })

  it('counts a mix of payouts and refunds as settled', () => {
    expect(milestoneProgressLabel(1, 1, 3)).toBe('1 paid, 1 refunded')
    expect(milestoneProgressPercent(1, 1, 3)).toBe(67)
  })
})

describe('mapMilestoneStatus', () => {
  it('maps a refunded milestone instead of falling back to pending', () => {
    expect(mapMilestoneStatus('REFUNDED')).toBe('REFUNDED')
  })

  it('does not invent a revision status', () => {
    expect(mapMilestoneStatus('REVISION')).toBe('PENDING')
  })
})

describe('formatDeadline', () => {
  it('keeps the calendar date instead of shifting UTC midnight locally', () => {
    expect(formatDeadline('2026-12-01T00:00:00.000Z')).toBe(
      new Date(2026, 11, 1).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    )
  })
})

describe('projectDraftMeta', () => {
  it('tells clients to fund before a public job is listed', () => {
    const project = {
      isPublic: true,
      freelancerId: null,
      invitedFreelancerId: null,
      status: 'DRAFT',
      escrowStatus: 'NOT_FUNDED',
    } as Project

    expect(projectDraftMeta(project)).toContain('fund escrow')
  })

  it('describes funded public jobs as listed on the board', () => {
    const project = {
      isPublic: true,
      freelancerId: null,
      invitedFreelancerId: null,
      status: 'FUNDED',
      escrowStatus: 'FUNDED',
    } as Project

    expect(projectDraftMeta(project)).toContain('job board')
  })
})

describe('canSubmitMilestone', () => {
  const project = {
    freelancerId: 'freelancer-1',
    status: 'IN_PROGRESS',
  } as Project

  it('allows the assigned freelancer to submit while in progress', () => {
    expect(
      canSubmitMilestone(
        project,
        { status: 'IN_PROGRESS' } as Milestone,
        'freelancer-1',
      ),
    ).toBe(true)
  })

  it('allows a new version while the milestone is still submitted', () => {
    expect(
      canSubmitMilestone(
        project,
        { status: 'SUBMITTED' } as Milestone,
        'freelancer-1',
      ),
    ).toBe(true)
  })

  it('does not allow submit after payout or dispute', () => {
    expect(
      canSubmitMilestone(
        project,
        { status: 'PAID' } as Milestone,
        'freelancer-1',
      ),
    ).toBe(false)
    expect(
      canSubmitMilestone(
        project,
        { status: 'DISPUTED' } as Milestone,
        'freelancer-1',
      ),
    ).toBe(false)
  })
})

describe('canWithdrawApplication', () => {
  it('hides withdraw while an invite is open', () => {
    expect(canWithdrawApplication('PENDING', true)).toBe(false)
  })

  it('lets a freelancer withdraw a pending application without an invite', () => {
    expect(canWithdrawApplication('PENDING', false)).toBe(true)
  })
})

describe('canCancelProject', () => {
  it('lets the client cancel a funded job before anyone is assigned', () => {
    expect(
      canCancelProject(
        {
          clientId: 'client-1',
          freelancerId: null,
          status: 'FUNDED',
          escrowStatus: 'FUNDED',
        } as Project,
        'client-1',
      ),
    ).toBe(true)
  })

  it('does not cancel after a freelancer is assigned', () => {
    expect(
      canCancelProject(
        {
          clientId: 'client-1',
          freelancerId: 'freelancer-1',
          status: 'IN_PROGRESS',
          escrowStatus: 'FUNDED',
        } as Project,
        'client-1',
      ),
    ).toBe(false)
  })
})

describe('escrowBadgeLabel', () => {
  it('does not call a released escrow funded', () => {
    expect(escrowBadgeLabel('COMPLETED', 'RELEASED')).toBe('Escrow released')
  })

  it('names a refund and a split', () => {
    expect(escrowBadgeLabel('CANCELLED', 'REFUNDED')).toBe('Escrow refunded')
    expect(escrowBadgeLabel('COMPLETED', 'SPLIT')).toBe('Escrow split')
  })

  it('keeps an open job funded', () => {
    expect(escrowBadgeLabel('FUNDED', 'FUNDED')).toBe('Escrow funded')
    expect(escrowBadgeLabel('DRAFT', 'NOT_FUNDED')).toBeNull()
  })
})

describe('escrowStatusCopy', () => {
  it('does not say a completed project is still locked', () => {
    expect(escrowStatusCopy('COMPLETED', 'RELEASED')).toContain('complete')
    expect(escrowStatusCopy('COMPLETED', 'RELEASED')).not.toContain('locked')
  })

  it('says a cancelled project was refunded', () => {
    expect(escrowStatusCopy('CANCELLED', 'REFUNDED')).toContain('refunded')
  })

  it('keeps an active project locked', () => {
    expect(escrowStatusCopy('IN_PROGRESS', 'FUNDED')).toContain('locked')
  })
})

describe('projectEscrowFunded', () => {
  it('treats a split close as escrow that already held funds', () => {
    expect(
      projectEscrowFunded({ escrowStatus: 'SPLIT', status: 'COMPLETED' }),
    ).toBe(true)
  })
})

describe('canReturnMilestone', () => {
  it('lets the client send submitted work back without a dispute', () => {
    expect(
      canReturnMilestone(
        { clientId: 'client-1', status: 'IN_PROGRESS' } as Project,
        { status: 'SUBMITTED' } as Milestone,
        'client-1',
      ),
    ).toBe(true)
  })
})
