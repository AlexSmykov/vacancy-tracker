import { Injectable } from '@nestjs/common';
import {
  COMPANY_SEARCH_FIELDS,
  CompanyDto,
  CompanyRequestDto,
  EditorDto,
  PageDto,
  Search,
} from '@vacancy-tracker/core';
import { searchPage } from '../../core/search/search.utils';
import { PrismaService } from '../../prisma/prisma.service';
import { toHttpError } from '../../prisma/prisma.utils';
import { toCompanyDto } from './company.transform';
import { toEditorData } from '../../core/editor/editor.utils';

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  async search(userId: string, search: Search): Promise<PageDto<CompanyDto>> {
    const page = await searchPage(this.prisma.company, search, COMPANY_SEARCH_FIELDS, {
      where: { userId },
    });

    return { ...page, items: page.items.map(toCompanyDto) };
  }

  async create(userId: string, dto: CompanyRequestDto, editor: EditorDto): Promise<CompanyDto> {
    try {
      return toCompanyDto(
        await this.prisma.company.create({
          data: {
            name: dto.name,
            logoUrl: dto.logoUrl,
            ...toEditorData(editor),
            user: { connect: { id: userId } },
          },
        }),
      );
    } catch (error) {
      throw toHttpError(error, {
        unique: 'Company with this name already exists',
      });
    }
  }
}
