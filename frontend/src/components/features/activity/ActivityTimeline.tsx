import { ActivityTimelineItem } from '@/components/features/activity/ActivityTimelineItem'
import { EmptyPanel } from '@/components/ui/EmptyPanel'
import { formatRelativeTime, displayName } from '@/lib/projectDisplay'
import { History } from 'lucide-react'
import type { ProjectActivity } from '@/types/project'

const actionLabels: Record<string, string> = {
  PROJECT_CREATED: 'created the project',
  PROJECT_UPDATED: 'updated the project',
  FREELANCER_INVITED: 'invited a freelancer',
  FREELANCER_INVITE_CANCELLED: 'cancelled an invite',
  FREELANCER_DECLINED: 'declined an invite',
  FREELANCER_ACCEPTED: 'accepted the invite',
  APPLICATION_SUBMITTED: 'applied to the project',
  APPLICATION_ACCEPTED: 'accepted an application',
  APPLICATION_REJECTED: 'declined an application',
  PROJECT_FUNDED: 'funded the escrow',
  PROJECT_CANCELLED: 'cancelled the project',
  MILESTONES_ADDED: 'added milestones',
  MILESTONE_SUBMITTED: 'submitted work',
  MILESTONE_APPROVED: 'approved a milestone',
  MILESTONE_CHANGES_REQUESTED: 'requested changes',
  MILESTONE_PAID: 'released payment',
  MILESTONE_REFUNDED: 'refunded a milestone',
  MILESTONE_DISPUTED: 'opened a dispute',
  DISPUTE_IN_REVIEW: 'started reviewing a dispute',
  DISPUTE_RESOLVED: 'resolved a dispute',
  PROJECT_COMPLETED: 'completed the project',
}

const approvedActions = new Set([
  'PROJECT_FUNDED',
  'FREELANCER_ACCEPTED',
  'APPLICATION_ACCEPTED',
  'MILESTONE_APPROVED',
  'MILESTONE_PAID',
  'PROJECT_COMPLETED',
])

const submittedActions = new Set([
  'FREELANCER_INVITED',
  'APPLICATION_SUBMITTED',
  'MILESTONE_SUBMITTED',
])

export function activityLabel(action: string) {
  return actionLabels[action] ?? action.toLowerCase().replace(/_/g, ' ')
}

export function activityTone(action: string): 'approved' | 'submitted' | 'default' {
  if (approvedActions.has(action)) return 'approved'
  if (submittedActions.has(action)) return 'submitted'
  return 'default'
}

export type ActivityTimelineProps = {
  items: ProjectActivity[]
  className?: string
  error?: string | null
}

export function ActivityTimeline({ items, className, error }: ActivityTimelineProps) {
  if (items.length === 0 && error) {
    return (
      <EmptyPanel
        icon={History}
        title="Could not load activity"
        message={error}
      />
    )
  }

  if (items.length === 0) {
    return (
      <EmptyPanel
        icon={History}
        title="No activity yet"
        message="Project events will appear here as work progresses."
      />
    )
  }

  return (
    <div className={className}>
      {items.map((item, index) => (
        <ActivityTimelineItem
          key={item.id}
          actor={displayName(item.actor)}
          action={activityLabel(item.action)}
          time={formatRelativeTime(item.createdAt)}
          type={activityTone(item.action)}
          isLast={index === items.length - 1}
        />
      ))}
    </div>
  )
}
