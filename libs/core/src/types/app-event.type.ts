import { ApplicationStatus } from './application.type';
import { EditorDto } from './editor.type';
import { APP_EVENT_TYPES } from '../enums';

export type ApplicationCreatedPayload = {
  userId: string;
  userEmail: string;
  emailNotifications: boolean;
  applicationId: string;
  position: string;
  companyName: string;
  editor: EditorDto;
};

export type ApplicationStatusChangedPayload = ApplicationCreatedPayload & {
  fromStatus: ApplicationStatus;
  toStatus: ApplicationStatus;
};

export type AppEvent =
  | { type: typeof APP_EVENT_TYPES.applicationCreated; payload: ApplicationCreatedPayload }
  | {
      type: typeof APP_EVENT_TYPES.applicationStatusChanged;
      payload: ApplicationStatusChangedPayload;
    };

export type AppEventMessage = AppEvent & {
  id: string;
  createdAt: number;
};
