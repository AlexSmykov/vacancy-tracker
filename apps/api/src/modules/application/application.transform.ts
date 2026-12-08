import { ApplicationDto } from '@vacancy-tracker/shared-types';
import { ApplicationWithRefs } from './application.type';

export function toApplicationDto(application: ApplicationWithRefs): ApplicationDto {
  return {
    id: application.id,
    position: application.position,
    status: application.status,
    vacancyLink: application.vacancyLink,
    resumeLink: application.resumeLink,
    note: application.note,
    company: { id: application.company.id, name: application.company.name },
    source: { id: application.source.id, name: application.source.name },
    createdAt: application.createdAt.toISOString(),
    updatedAt: application.updatedAt.toISOString(),
  };
}
