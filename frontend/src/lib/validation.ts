import { z } from 'zod'
import { MAX_PROJECT_SKILLS, isProjectSkill } from './projectSkills'

const projectSkillsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Skill cannot be empty')
      .refine(
        (value): boolean => isProjectSkill(value),
        'Choose a skill from the list',
      ),
  )
  .min(1, 'Select at least one skill')
  .max(MAX_PROJECT_SKILLS, `Select up to ${MAX_PROJECT_SKILLS} skills`)

const positiveAmount = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine(
      (value) => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0,
      'Must be a positive amount with up to 2 decimal places',
    )

const CENT_AMOUNT = /^\d+(\.\d{1,2})?$/

/** Whole cents, or null when the text is not a positive 2-decimal amount. */
export function amountToCents(value: string): number | null {
  const trimmed = value.trim()
  if (!CENT_AMOUNT.test(trimmed)) return null
  const [whole, frac = ''] = trimmed.split('.')
  const cents = Number(whole) * 100 + Number((frac + '00').slice(0, 2))
  return cents > 0 ? cents : null
}

export function formatCents(cents: number) {
  return (cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/** Half to the freelancer, remainder to the client. A 1-cent total cannot be split. */
export function splitStoredAmount(value: string) {
  const cents = amountToCents(value)
  if (cents === null) return null
  const freelancerCents = Math.floor(cents / 2)
  if (freelancerCents <= 0) return null
  return { freelancerCents, clientCents: cents - freelancerCents }
}

/** Two decimal places for a stored money string. Unknown text is left unchanged. */
export function formatStoredAmount(value: string) {
  const cents = amountToCents(value)
  if (cents === null) return value
  return formatCents(cents)
}

/** Entered amounts only. Incomplete rows count as zero so the running total can update. */
export function sumEnteredCents(amounts: string[]) {
  return amounts.reduce((sum, amount) => sum + (amountToCents(amount) ?? 0), 0)
}

export function milestoneAmountsMatchBudget(budget: string, amounts: string[]) {
  const budgetCents = amountToCents(budget)
  if (budgetCents == null || amounts.length === 0) return false

  let sum = 0
  for (const amount of amounts) {
    const cents = amountToCents(amount)
    if (cents == null) return false
    sum += cents
  }

  return sum === budgetCents
}

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

export type LoginInput = z.infer<typeof loginSchema>

export const registerSchema = z.object({
  role: z.enum(['CLIENT', 'FREELANCER']),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name cannot be empty')
    .optional()
    .or(z.literal('')),
  name: z
    .string()
    .trim()
    .min(1, 'Name cannot be empty')
    .optional()
    .or(z.literal('')),
})

export type RegisterInput = z.infer<typeof registerSchema>

export const MAX_PROFILE_BIO = 500
export const MAX_PROFILE_SKILLS = 10
export const MAX_PROFILE_SKILL_LENGTH = 40

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name cannot be empty')
    .optional()
    .or(z.literal(''))
    .nullable(),
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name cannot be empty')
    .optional()
    .or(z.literal(''))
    .nullable(),
  bio: z
    .string()
    .trim()
    .max(MAX_PROFILE_BIO, `Bio must be at most ${MAX_PROFILE_BIO} characters`)
    .optional(),
  skills: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(
          MAX_PROFILE_SKILL_LENGTH,
          `Each skill must be at most ${MAX_PROFILE_SKILL_LENGTH} characters`,
        ),
    )
    .max(MAX_PROFILE_SKILLS, `Select up to ${MAX_PROFILE_SKILLS} skills`)
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .refine(
      (value) =>
        /^\/uploads\/[A-Za-z0-9._-]+\.(png|jpe?g|webp|gif)$/i.test(value) ||
        z.string().url().safeParse(value).success,
      'Must be a URL or /uploads/ path',
    )
    .nullable()
    .optional(),
  avatarColor: z
    .enum(['brand', 'violet', 'emerald', 'amber', 'rose', 'sky', 'ink'])
    .nullable()
    .optional(),
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

const milestoneFormSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required'),
  amount: positiveAmount('Amount'),
  deadline: z.string().min(1, 'Deadline is required'),
  description: z.string().optional(),
})

export const createProjectFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Project title is required'),
    description: z.string().trim().min(1, 'Description is required'),
    budget: positiveAmount('Budget'),
    currency: z
      .string()
      .min(1, 'Currency is required')
      .refine((value): boolean => value === 'USDC', 'Currency must be USDC'),
    visibility: z.enum(['public', 'private']),
    skills: projectSkillsSchema,
    milestones: z
      .array(milestoneFormSchema)
      .min(1, 'At least one milestone is required'),
  })
  .superRefine((data, ctx) => {
    if (
      !milestoneAmountsMatchBudget(
        data.budget,
        data.milestones.map((milestone) => milestone.amount),
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Milestone amounts must add up to the total budget',
        path: ['milestones'],
      })
    }
  })

export type CreateProjectFormInput = z.infer<typeof createProjectFormSchema>
