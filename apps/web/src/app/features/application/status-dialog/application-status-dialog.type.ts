import { ApplicationRejectCode, ApplicationStatus } from '@vacancy-tracker/core';

export type ApplicationStatusDialogData = {
  currentStatus: ApplicationStatus;
  targetStatus: ApplicationStatus | null;
};

export type ApplicationStatusDraft = {
  status: ApplicationStatus | null;
  rejectReasonCode: ApplicationRejectCode | null;
  comment: string;
};
