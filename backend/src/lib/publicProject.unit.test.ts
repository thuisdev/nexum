import { describe, expect, it } from 'vitest';

import { isPubliclyPreviewable } from './publicProject.js';

describe('isPubliclyPreviewable', () => {
  it('allows an open funded job', () => {
    expect(
      isPubliclyPreviewable({
        isPublic: true,
        freelancerId: null,
        status: 'FUNDED',
        escrowStatus: 'FUNDED',
      }),
    ).toBe(true);
  });

  it('allows a completed public project', () => {
    expect(
      isPubliclyPreviewable({
        isPublic: true,
        freelancerId: 'freelancer-1',
        status: 'COMPLETED',
        escrowStatus: 'RELEASED',
      }),
    ).toBe(true);
  });

  it('hides a completed private project', () => {
    expect(
      isPubliclyPreviewable({
        isPublic: false,
        freelancerId: 'freelancer-1',
        status: 'COMPLETED',
        escrowStatus: 'RELEASED',
      }),
    ).toBe(false);
  });

  it('hides an in-progress public project', () => {
    expect(
      isPubliclyPreviewable({
        isPublic: true,
        freelancerId: 'freelancer-1',
        status: 'IN_PROGRESS',
        escrowStatus: 'FUNDED',
      }),
    ).toBe(false);
  });
});
