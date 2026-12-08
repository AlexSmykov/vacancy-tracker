import { Injectable, NotFoundException } from '@nestjs/common';
import {
  APPLICATION_SEARCH_FIELDS,
  ApplicationDto,
  ApplicationRequestDto,
  PageDto,
  Search,
} from '@vacancy-tracker/core';
import { searchPage } from '../../core/search/search.utils';
import { PrismaService } from '../../prisma/prisma.service';
import { APPLICATION_INCLUDE } from './application.const';
import { toApplicationData, toApplicationDto } from './application.transform';
import { toHttpError } from '../../prisma/prisma.utils';

const VACANCY_LINK_EXISTS_TEXT = 'Application with this vacancy link already exists';

@Injectable()
export class ApplicationService {
  constructor(private readonly prisma: PrismaService) {}

  async search(userId: string, search: Search): Promise<PageDto<ApplicationDto>> {
    const page = await searchPage(this.prisma.application, search, APPLICATION_SEARCH_FIELDS, {
      where: { userId },
      include: APPLICATION_INCLUDE,
    });

    return { ...page, items: page.items.map(toApplicationDto) };
  }

  async get(userId: string, applicationId: string): Promise<ApplicationDto> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId, userId },
      include: APPLICATION_INCLUDE,
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    return toApplicationDto(application);
  }

  async create(userId: string, dto: ApplicationRequestDto): Promise<ApplicationDto> {
    try {
      return toApplicationDto(
        await this.prisma.application.create({
          data: { ...toApplicationData(userId, dto), user: { connect: { id: userId } } },
          include: APPLICATION_INCLUDE,
        }),
      );
    } catch (error) {
      throw toHttpError(error, { notFound: 'Company not found', unique: VACANCY_LINK_EXISTS_TEXT });
    }
  }

  async update(
    userId: string,
    applicationId: string,
    dto: ApplicationRequestDto,
  ): Promise<ApplicationDto> {
    try {
      const application = await this.prisma.application.update({
        where: { id: applicationId, userId },
        data: toApplicationData(userId, dto),
        include: APPLICATION_INCLUDE,
      });

      return toApplicationDto(application);
    } catch (error) {
      throw toHttpError(error, {
        notFound: 'Application or company not found',
        unique: VACANCY_LINK_EXISTS_TEXT,
      });
    }
  }

  async remove(userId: string, id: string): Promise<void> {
    try {
      await this.prisma.application.delete({ where: { id, userId } });
    } catch (error) {
      throw toHttpError(error, { notFound: 'Application not found' });
    }
  }
}
