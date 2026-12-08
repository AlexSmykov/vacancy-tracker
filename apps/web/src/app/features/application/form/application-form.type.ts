import { ApplicationRequestDto, CompanyDto } from '@vacancy-tracker/core';

export type ApplicationForm = Omit<ApplicationRequestDto, 'companyId'> & {
  company: CompanyDto;
};
