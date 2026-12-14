import { ApiProperty } from '@nestjs/swagger';
import { EDITOR_TYPES, EditorDto, EditorType } from '@vacancy-tracker/core';

export class EditorResponseDto implements EditorDto {
  @ApiProperty({ enum: Object.values(EDITOR_TYPES) })
  type!: EditorType;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Name of the API token, null when the change was made by the user',
    example: null,
  })
  tokenName!: string | null;
}
