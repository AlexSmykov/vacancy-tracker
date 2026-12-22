import { ObjectValues } from './common.type';
import { EDITOR_TYPE_CODES } from '../enums';

export type EditorType = ObjectValues<typeof EDITOR_TYPE_CODES>;

export type EditorDto = {
  type: EditorType;
  tokenName: string | null;
};
