import { APPLICATION_STATUS_CODES, ApplicationStatusChangeDto } from '@vacancy-tracker/core';
import { ApplicationStatusDraft } from './application-status-dialog.type';

export function toApplicationStatusChangeDto(
  draft: ApplicationStatusDraft,
): ApplicationStatusChangeDto | null {
  if (!draft.status) {
    return null;
  }

  const comment = draft.comment.trim() || null;

  if (draft.status !== APPLICATION_STATUS_CODES.rejected) {
    return { status: draft.status, rejectReasonCode: null, comment };
  }

  if (!draft.rejectReasonCode) {
    return null;
  }

  return { status: draft.status, rejectReasonCode: draft.rejectReasonCode, comment };
}
