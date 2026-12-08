import { ApplicationRequestDto, CompanyDto, Source } from '@vacancy-tracker/core';

export type ApplicationForm = Omit<ApplicationRequestDto, 'companyId'> & {
  company: CompanyDto;
};

export type ApplicationFormDraft = {
  position: string;
  company: CompanyDto | null;
  vacancyLink: string;
  sourceCode: Source | null;
  resumeLink: string;
  note: string;
};
