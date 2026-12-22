import { CompanyDto } from './company.type';
import { Source } from './source.type';
import { ObjectValues } from './common.type';
import { APPLICATION_STATUS_CODES } from '../enums';
import { ApplicationRejectCode } from './reject-reason.type';
import { EditorDto } from './editor.type';

export type ApplicationStatus = ObjectValues<typeof APPLICATION_STATUS_CODES>;

export type ApplicationRequestDto = {
  position: string;
  vacancyLink: string;
  resumeLink: string | null;
  note: string | null;
  companyId: string;
  sourceCode: Source;
};

export type ApplicationStatusChangeDto = {
  status: ApplicationStatus;
  rejectReasonCode: ApplicationRejectCode | null;
  comment: string | null;
};

export type ApplicationStatusDto = {
  status: ApplicationStatus;
  editedAt: number;
  editedBy: EditorDto;
  comment: string | null;
};

export type ApplicationDto = {
  id: string;
  position: string;
  status: ApplicationStatus;
  vacancyLink: string;
  resumeLink: string | null;
  note: string | null;
  company: CompanyDto;
  sourceCode: Source;
  createdAt: number;
  updatedAt: number;
  editedBy: EditorDto;
  rejectReasonCode: ApplicationRejectCode | null;
  rejectComment: string | null;
};

export type ApplicationFullDto = ApplicationDto & {
  statusHistory: ApplicationStatusDto[];
};
