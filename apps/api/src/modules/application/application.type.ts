import { Application, Company, RejectReason, Source } from '../../generated/prisma/client';

export type ApplicationWithRefs = Application & {
  company: Company;
  source: Source;
  rejectReason: RejectReason | null;
};
