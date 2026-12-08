import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PageQueryDto } from '../../core/pagination/pagination.dto';
import { ApplicationDto, PageDto } from '@vacancy-tracker/shared-types';
import { toApplicationDto } from './application.transform';
import { START_PAGE } from '@vacancy-tracker/shared-consts';

@Injectable()
export class ApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  async getList(
    userId: string,
    { page, pageSize }: PageQueryDto,
  ): Promise<PageDto<ApplicationDto>> {
    const where = { userId };

    const [applications, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: { company: true, source: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - START_PAGE) * pageSize,
        take: pageSize,
      }),
      this.prisma.application.count({ where }),
    ]);

    return { items: applications.map(toApplicationDto), total, page, pageSize };
  }
}
