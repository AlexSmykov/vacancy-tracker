import { IsUUID } from 'class-validator';
import {
  ApplicationStatusChangeValidatedDto,
  ApplicationValidatedDto,
} from '../application/application.dto';

export class ApplicationUpdateToolDto extends ApplicationValidatedDto {
  @IsUUID()
  applicationId!: string;
}

export class ApplicationStatusChangeToolDto extends ApplicationStatusChangeValidatedDto {
  @IsUUID()
  applicationId!: string;
}
