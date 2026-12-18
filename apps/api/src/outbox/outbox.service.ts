import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { KafkaService } from '../kafka/kafka.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_EVENT_TOPIC } from '@vacancy-tracker/core';
import { toKafkaMessage } from './outbox.utils';
import {
  OUTBOX_BATCH_SIZE,
  OUTBOX_LOCK_ID,
  OUTBOX_POLL_INTERVAL_MS,
  OUTBOX_TIMEOUT_MS,
} from './outbox.const';

@Injectable()
export class OutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxService.name);

  private isStopped = false;
  private isError = false;
  private timer: NodeJS.Timeout | null = null;
  private currentTick: Promise<void> | null = null;

  constructor(
    private readonly kafka: KafkaService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.scheduleNext();
  }

  async onModuleDestroy() {
    this.isStopped = true;
    const timer = this.timer;

    if (timer) {
      clearTimeout(timer);
    }

    await this.currentTick;
  }

  async publish(): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(${OUTBOX_LOCK_ID}) AS locked
    `;

        if (!locked) {
          return;
        }

        const newEventsBatch = await tx.outboxEvent.findMany({
          where: {
            sentAt: null,
          },
          orderBy: {
            createdAt: 'asc',
          },
          take: OUTBOX_BATCH_SIZE,
        });

        if (!newEventsBatch.length) {
          return;
        }

        await this.kafka.send(APP_EVENT_TOPIC, newEventsBatch.map(toKafkaMessage));

        await tx.outboxEvent.updateMany({
          where: { id: { in: newEventsBatch.map((event) => event.id) } },
          data: { sentAt: new Date() },
        });
      },
      { timeout: OUTBOX_TIMEOUT_MS },
    );
  }

  private scheduleNext(): void {
    if (this.isStopped) {
      return;
    }

    this.timer = setTimeout(async () => {
      this.currentTick = this.tick();
      await this.currentTick;
      this.currentTick = null;

      this.scheduleNext();
    }, OUTBOX_POLL_INTERVAL_MS);
  }

  private async tick(): Promise<void> {
    try {
      await this.publish();

      if (this.isError) {
        this.isError = false;
        this.logger.log(`Outbox service working fine`);
      }
    } catch (error) {
      if (!this.isError) {
        this.isError = true;
        this.logger.warn(`Outbox service error: ${error}`);
      }
    }
  }
}
