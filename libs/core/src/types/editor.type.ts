import { ObjectValues } from './common.type';
import { EDITOR_TYPES } from '../enums';

export type EditorType = ObjectValues<typeof EDITOR_TYPES>;

export type EditorDto = {
  type: EditorType;
  tokenName: string | null;
};
