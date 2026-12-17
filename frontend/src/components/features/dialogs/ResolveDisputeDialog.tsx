import { useState } from 'react'
import { FormField } from '@/components/ui/FormField'
import { Modal, ModalActions } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { formatCents, formatStoredAmount, splitStoredAmount } from '@/lib/validation'
import type { ProjectOpenDispute } from '@/types/project'

export type DisputePanelProps = {
  dispute: ProjectOpenDispute
  className?: string
}

export function DisputePanel({ dispute, className }: DisputePanelProps) {
  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/50 p-5 text-left ${className ?? ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-[1px] text-red-700">
          {dispute.status === 'IN_REVIEW' ? 'In review' : 'Open dispute'}
        </span>
        <span className="text-xs text-ink-500">
          {new Date(dispute.createdAt).toLocaleDateString()}
        </span>
      </div>
      <p className="text-sm font-medium text-ink-900">{dispute.milestone.title}</p>
      <p className="text-sm leading-6 text-ink-700">{dispute.reason}</p>
    </div>
  )
}

export type ResolveDisputeDialogProps = {
  open: boolean
  onClose: () => void
  onConfirm: (outcome: string, resolution: string) => void
  loading?: boolean
  dispute: ProjectOpenDispute
  amount?: string
}

export function ResolveDisputeDialog({
  open,
  onClose,
  onConfirm,
  loading = false,
  dispute,
  amount,
}: ResolveDisputeDialogProps) {
  const [outcome, setOutcome] = useState('RESOLVED_FREELANCER')
  const [resolution, setResolution] = useState('')

  const handleClose = () => {
    setOutcome('RESOLVED_FREELANCER')
    setResolution('')
    onClose()
  }

  const resolutionTooShort = resolution.trim().length < 5
  const formattedAmount = amount ? formatStoredAmount(amount) : null
  const split = amount ? splitStoredAmount(amount) : null
  const splitTooSmall = outcome === 'SPLIT' && Boolean(amount) && !split
  const outcomeText =
    outcome === 'SPLIT'
      ? split
        ? `Freelancer receives ${formatCents(split.freelancerCents)} USDC. Client receives ${formatCents(split.clientCents)} USDC.`
        : amount
          ? 'This amount is too small to split.'
          : null
      : outcome === 'RESOLVED_CLIENT'
        ? formattedAmount
          ? `Refunds ${formattedAmount} USDC to the client.`
          : null
        : formattedAmount
          ? `Releases ${formattedAmount} USDC to the freelancer.`
          : null

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Resolve dispute"
      footer={
        <ModalActions
          onCancel={handleClose}
          onConfirm={() => onConfirm(outcome, resolution.trim())}
          confirmLabel="Resolve"
          confirmVariant="approve"
          loading={loading}
          confirmDisabled={resolutionTooShort || splitTooSmall}
        />
      }
    >
      <DisputePanel dispute={dispute} />
      <Select
        value={outcome}
        onChange={(e) => setOutcome(e.target.value)}
      >
        <option value="RESOLVED_FREELANCER">Rule for freelancer</option>
        <option value="RESOLVED_CLIENT">Rule for client</option>
        <option value="SPLIT">Split outcome</option>
      </Select>
      {outcomeText && (
        <p className="text-sm text-ink-600">{outcomeText}</p>
      )}
      <FormField
        label="Resolution note"
        helper="At least 5 characters"
        error={
          resolution.length > 0 && resolutionTooShort
            ? 'Add a short resolution note'
            : undefined
        }
      >
        <Textarea
          value={resolution}
          onChange={(e) => setResolution(e.target.value)}
          placeholder="Resolution note visible to both parties…"
          rows={3}
        />
      </FormField>
    </Modal>
  )
}
