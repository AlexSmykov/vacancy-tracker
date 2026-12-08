import { ApplicationDto, ApplicationRequestDto } from '@vacancy-tracker/core';
import { ApplicationWithRefs } from './application.type';

export function toApplicationDto(application: ApplicationWithRefs): ApplicationDto {
  return {
    id: application.id,
    position: application.position,
    status: application.status,
    vacancyLink: application.vacancyLink,
    resumeLink: application.resumeLink,
    note: application.note,
    company: {
      id: application.company.id,
      name: application.company.name,
      logoUrl: application.company.logoUrl,
    },
    sourceCode: application.source.code as ApplicationDto['sourceCode'],
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
  };
}

export function toApplicationData(userId: string, dto: ApplicationRequestDto) {
  return {
    position: dto.position,
    vacancyLink: dto.vacancyLink,
    resumeLink: dto.resumeLink,
    note: dto.note,
    company: { connect: { id: dto.companyId, userId } },
    source: { connect: { code: dto.sourceCode } },
  };
}
