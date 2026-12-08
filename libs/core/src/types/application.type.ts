import { CompanyDto } from './company.type';
import { Source } from './source.type';

export type ApplicationStatus = 'FOUND' | 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'REJECTED';

export type ApplicationRequestDto = {
  position: string;
  vacancyLink: string;
  resumeLink: string | null;
  note: string | null;
  companyId: string;
  sourceCode: Source;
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
  createdAt: string;
  updatedAt: string;
};
