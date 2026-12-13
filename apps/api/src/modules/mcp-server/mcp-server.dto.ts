import { IsUUID } from 'class-validator';
import { ApplicationValidatedDto } from '../application/application.dto';

export class ApplicationUpdateToolDto extends ApplicationValidatedDto {
  @IsUUID()
  applicationId!: string;
}
