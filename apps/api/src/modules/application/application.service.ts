import { Injectable } from '@nestjs/common';
import { APPLICATION_SEARCH_FIELDS, ApplicationDto, PageDto, Search } from '@vacancy-tracker/core';
import { searchPage } from '../../core/search/search.utils';
import { PrismaService } from '../../prisma/prisma.service';
import { APPLICATION_INCLUDE } from './application.const';
import { toApplicationDto } from './application.transform';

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
}
