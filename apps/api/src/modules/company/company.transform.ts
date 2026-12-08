import { Company } from '../../generated/prisma/client';
import { CompanyDto } from '@vacancy-tracker/core';

export function toCompanyDto(company: Company): CompanyDto {
  return {
    id: company.id,
    name: company.name,
    logoUrl: company.logoUrl,
  };
}
