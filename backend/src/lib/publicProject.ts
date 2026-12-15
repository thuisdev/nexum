/** Public job board listing: funded escrow, no freelancer yet. */
export const isEscrowBackedPublicJob = (project: {
  isPublic: boolean;
  freelancerId: string | null;
  status: string;
  escrowStatus?: string;
}) =>
  project.isPublic &&
  !project.freelancerId &&
  project.status === 'FUNDED' &&
  project.escrowStatus === 'FUNDED';

/** Finished work linked from a public profile. */
export const isPublicCompletedProject = (project: {
  isPublic: boolean;
  status: string;
}) => project.isPublic && project.status === 'COMPLETED';

export const isPubliclyPreviewable = (project: {
  isPublic: boolean;
  freelancerId: string | null;
  status: string;
  escrowStatus?: string;
}) => isEscrowBackedPublicJob(project) || isPublicCompletedProject(project);
