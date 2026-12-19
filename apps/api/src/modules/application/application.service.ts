import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  APP_EVENT_TYPES,
  AppEvent,
  APPLICATION_SEARCH_FIELDS,
  APPLICATION_STATUSES,
  ApplicationDto,
  ApplicationFullDto,
  ApplicationRequestDto,
  ApplicationStatusChangeDto,
  EditorDto,
  PageDto,
  Search,
} from '@vacancy-tracker/core';
import { searchPage } from '../../core/search/search.utils';
import { PrismaService } from '../../prisma/prisma.service';
import { APPLICATION_INCLUDE, EVENT_USER_SELECT } from './application.const';
import { toApplicationData, toApplicationDto, toApplicationFullDto } from './application.transform';
import { isNotFoundError, toHttpError } from '../../prisma/prisma.utils';
import { toEditorData } from '../../core/editor/editor.utils';
import { CACHE_VALUES_KEYS } from '../../cache/cache.const';
import { CacheService } from '../../cache/cache.service';

const VACANCY_LINK_EXISTS_TEXT = 'Application with this vacancy link already exists';

@Injectable()
export class ApplicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  async search(userId: string, search: Search): Promise<PageDto<ApplicationDto>> {
    const page = await searchPage(this.prisma.application, search, APPLICATION_SEARCH_FIELDS, {
      where: { userId },
      include: APPLICATION_INCLUDE,
    });

    return { ...page, items: page.items.map(toApplicationDto) };
  }

  async get(userId: string, applicationId: string): Promise<ApplicationFullDto> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId, userId },
      include: { ...APPLICATION_INCLUDE, statusHistories: { orderBy: { createdAt: 'asc' } } },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    return toApplicationFullDto(application, application.statusHistories);
  }

  async create(
    userId: string,
    dto: ApplicationRequestDto,
    editor: EditorDto,
  ): Promise<ApplicationDto> {
    try {
      const applicationDto = await this.prisma.$transaction(async (tx) => {
        const applicationDto = await tx.application.create({
          data: {
            ...toApplicationData(userId, dto),
            ...toEditorData(editor),
            user: { connect: { id: userId } },
            statusHistories: {
              create: {
                fromStatus: null,
                toStatus: APPLICATION_STATUSES.found,
                comment: null,
                ...toEditorData(editor),
              },
            },
          },
          include: APPLICATION_INCLUDE,
        });

        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: EVENT_USER_SELECT,
        });

        const event: AppEvent = {
          type: APP_EVENT_TYPES.applicationCreated,
          payload: {
            userId: userId,
            userEmail: user.email,
            emailNotifications: user.emailNotifications,
            applicationId: applicationDto.id,
            position: applicationDto.position,
            companyName: applicationDto.company.name,
            editor: editor,
          },
        };

        await tx.outboxEvent.create({
          data: event,
        });

        return toApplicationDto(applicationDto);
      });

      await this.cacheService.invalidate(CACHE_VALUES_KEYS.dashboard, userId);

      return applicationDto;
    } catch (error) {
      throw toHttpError(error, { notFound: 'Company not found', unique: VACANCY_LINK_EXISTS_TEXT });
    }
  }

  async update(
    userId: string,
    applicationId: string,
    dto: ApplicationRequestDto,
    editor: EditorDto,
  ): Promise<ApplicationDto> {
    try {
      const application = await this.prisma.application.update({
        where: { id: applicationId, userId },
        data: { ...toApplicationData(userId, dto), ...toEditorData(editor) },
        include: APPLICATION_INCLUDE,
      });

      await this.cacheService.invalidate(CACHE_VALUES_KEYS.dashboard, userId);

      return toApplicationDto(application);
    } catch (error) {
      throw toHttpError(error, {
        notFound: 'Application or company not found',
        unique: VACANCY_LINK_EXISTS_TEXT,
      });
    }
  }

  async changeStatus(
    userId: string,
    applicationId: string,
    dto: ApplicationStatusChangeDto,
    editor: EditorDto,
  ): Promise<ApplicationDto> {
    const rejectReasonCode = dto.rejectReasonCode;
    const isRejectStatus = dto.status === APPLICATION_STATUSES.rejected;

    if (!rejectReasonCode && isRejectStatus) {
      throw new BadRequestException('Reject status must have reject reason');
    }

    if (rejectReasonCode && !isRejectStatus) {
      throw new BadRequestException('Reject reason with not reject status');
    }

    try {
      const applicationDto = await this.prisma.$transaction(async (tx) => {
        const current = await tx.application.findUnique({
          where: { id: applicationId, userId },
        });

        if (!current) {
          throw new NotFoundException('Application not found');
        }

        if (current.status === dto.status) {
          throw new BadRequestException('New status identical to old');
        }

        const application = await tx.application.update({
          where: { id: applicationId, userId, status: current.status },
          data: {
            status: dto.status,
            rejectReason: rejectReasonCode
              ? {
                  connect: { code: rejectReasonCode },
                }
              : { disconnect: true },
            rejectComment: isRejectStatus ? dto.comment : null,
            ...toEditorData(editor),
          },
          include: APPLICATION_INCLUDE,
        });

        const statusUpdateEvent = await tx.statusHistory.create({
          data: {
            applicationId,
            fromStatus: current.status,
            toStatus: dto.status,
            comment: dto.comment,
            ...toEditorData(editor),
          },
        });

        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: EVENT_USER_SELECT,
        });

        const event: AppEvent = {
          type: APP_EVENT_TYPES.applicationStatusChanged,
          payload: {
            userId: userId,
            userEmail: user.email,
            emailNotifications: user.emailNotifications,
            applicationId: application.id,
            position: application.position,
            companyName: application.company.name,
            editor: editor,
            fromStatus: current.status,
            toStatus: dto.status,
          },
        };

        await tx.outboxEvent.create({
          data: event,
        });

        return toApplicationDto(application);
      });

      await this.cacheService.invalidate(CACHE_VALUES_KEYS.dashboard, userId);

      return applicationDto;
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new ConflictException('Status is changed after reading');
      }

      throw error;
    }
  }

  async delete(userId: string, id: string): Promise<void> {
    try {
      await this.prisma.application.delete({ where: { id, userId } });

      await this.cacheService.invalidate(CACHE_VALUES_KEYS.dashboard, userId);
    } catch (error) {
      throw toHttpError(error, { notFound: 'Application not found' });
    }
  }
}
