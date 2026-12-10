import { ObjectValues } from './common.type';
import { REJECT_REASON_CODES } from '../enums';

export type ApplicationRejectCode = ObjectValues<typeof REJECT_REASON_CODES>;
