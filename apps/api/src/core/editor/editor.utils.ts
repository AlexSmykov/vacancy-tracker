import { EditorDto } from '@vacancy-tracker/core';
import { EditorType } from '../../generated/prisma/client';

type EditorFields = {
  editedBy: EditorType;
  editedByTokenName: string | null;
};

export function toEditorData(editor: EditorDto): EditorFields {
  return { editedBy: editor.type, editedByTokenName: editor.tokenName };
}

export function toEditorDto(fields: EditorFields): EditorDto {
  return { type: fields.editedBy, tokenName: fields.editedByTokenName };
}
