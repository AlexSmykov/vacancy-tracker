import { Application, Company, Source } from '../../generated/prisma/client';

export type ApplicationWithRefs = Application & { company: Company; source: Source };
