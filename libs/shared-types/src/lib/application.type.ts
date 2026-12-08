export type ApplicationStatus = 'FOUND' | 'APPLIED' | 'INTERVIEW' | 'OFFER' | 'REJECTED';

export type ApplicationRefDto = {
  id: string;
  name: string;
};

export type ApplicationDto = {
  id: string;
  position: string;
  status: ApplicationStatus;
  vacancyLink: string;
  resumeLink: string | null;
  note: string | null;
  company: ApplicationRefDto;
  source: ApplicationRefDto;
  createdAt: string;
  updatedAt: string;
};
