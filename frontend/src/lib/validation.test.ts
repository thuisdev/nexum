import { describe, expect, it } from 'vitest'

import {
  createProjectFormSchema,
  formatCents,
  formatStoredAmount,
  milestoneAmountsMatchBudget,
  loginSchema,
  splitStoredAmount,
  updateProfileSchema,
} from './validation'

describe('splitStoredAmount', () => {
  it('gives the extra cent to the client', () => {
    expect(splitStoredAmount('10.01')).toEqual({
      freelancerCents: 500,
      clientCents: 501,
    })
  })

  it('rejects a split that would pay the freelancer nothing', () => {
    expect(splitStoredAmount('0.01')).toBeNull()
  })
})

describe('formatStoredAmount', () => {
  it('keeps both decimal places', () => {
    expect(formatStoredAmount('1000.10')).toBe(formatCents(100010))
    expect(formatStoredAmount('10.5')).toBe(formatCents(1050))
    expect(formatStoredAmount('0.40')).toBe(formatCents(40))
  })

  it('does not turn an unreadable amount into zero', () => {
    expect(formatStoredAmount('n/a')).toBe('n/a')
  })
})

describe('loginSchema', () => {
  it('requires a valid email', () => {
    const result = loginSchema.safeParse({
      email: 'not-an-email',
      password: '12345678',
    })

    expect(result.success).toBe(false)
  })

  it('trims and lowercases email', () => {
    const result = loginSchema.safeParse({
      email: '  Client@Example.COM  ',
      password: '12345678',
    })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe('client@example.com')
    }
  })
})

describe('updateProfileSchema', () => {
  it('accepts a stored /uploads/ avatar path', () => {
    const result = updateProfileSchema.safeParse({
      avatarUrl: '/uploads/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.png',
    })

    expect(result.success).toBe(true)
  })

  it('rejects a stored deliverable used as an avatar', () => {
    const result = updateProfileSchema.safeParse({
      avatarUrl: '/uploads/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.pdf',
    })

    expect(result.success).toBe(false)
  })

  it('allows clearing optional name fields', () => {
    const result = updateProfileSchema.safeParse({
      name: '',
      displayName: '',
    })

    expect(result.success).toBe(true)
  })

  it('rejects oversized bio and skill lists', () => {
    expect(
      updateProfileSchema.safeParse({ bio: 'x'.repeat(501) }).success,
    ).toBe(false)
    expect(
      updateProfileSchema.safeParse({
        skills: Array.from({ length: 11 }, (_, i) => `skill-${i}`),
      }).success,
    ).toBe(false)
  })
})

describe('createProjectFormSchema', () => {
  it('rejects milestone totals that do not match budget', () => {
    const result = createProjectFormSchema.safeParse({
      title: 'Test project',
      description: 'Description',
      budget: '1000',
      currency: 'USDC',
      visibility: 'public',
      skills: ['Frontend'],
      milestones: [
        {
          title: 'Only half',
          amount: '500',
          deadline: '2026-12-01',
        },
      ],
    })

    expect(result.success).toBe(false)
  })

  it('rejects a milestone total that is one cent off', () => {
    const result = createProjectFormSchema.safeParse({
      title: 'Test project',
      description: 'Description',
      budget: '100.00',
      currency: 'USDC',
      visibility: 'public',
      skills: ['Frontend'],
      milestones: [
        {
          title: 'Almost',
          amount: '99.99',
          deadline: '2026-12-01',
        },
      ],
    })

    expect(result.success).toBe(false)
  })

  it('accepts milestone cents that add up exactly', () => {
    const result = createProjectFormSchema.safeParse({
      title: 'Test project',
      description: 'Description',
      budget: '100.00',
      currency: 'USDC',
      visibility: 'public',
      skills: ['Frontend'],
      milestones: [
        {
          title: 'First',
          amount: '33.33',
          deadline: '2026-12-01',
        },
        {
          title: 'Second',
          amount: '66.67',
          deadline: '2026-12-02',
        },
      ],
    })

    expect(result.success).toBe(true)
  })

  it('does not treat a one-cent float gap as a match', () => {
    expect(milestoneAmountsMatchBudget('0.03', ['0.02'])).toBe(false)
    expect(milestoneAmountsMatchBudget('0.30', ['0.10', '0.20'])).toBe(true)
  })

  it('rejects currencies other than USDC', () => {
    const result = createProjectFormSchema.safeParse({
      title: 'Test project',
      description: 'Description',
      budget: '500',
      currency: 'EUR',
      visibility: 'public',
      skills: ['Frontend'],
      milestones: [
        {
          title: 'All',
          amount: '500',
          deadline: '2026-12-01',
        },
      ],
    })

    expect(result.success).toBe(false)
  })
})
