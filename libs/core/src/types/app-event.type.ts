import { ApplicationStatus } from './application.type';
import { EditorDto } from './editor.type';
import { APP_EVENT_TYPE_CODES } from '../enums';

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

export type UserCodeRequestedPayload = {
  userId: string;
  userEmail: string;
  code: string;
};

export type ApplicationEvent =
  | { type: typeof APP_EVENT_TYPE_CODES.applicationCreated; payload: ApplicationCreatedPayload }
  | {
      type: typeof APP_EVENT_TYPE_CODES.applicationStatusChanged;
      payload: ApplicationStatusChangedPayload;
    };

export type UserEvent = {
  type:
    | typeof APP_EVENT_TYPE_CODES.userEmailVerificationRequested
    | typeof APP_EVENT_TYPE_CODES.userPasswordResetRequested;
  payload: UserCodeRequestedPayload;
};

export type AppEvent = ApplicationEvent | UserEvent;

export type AppEventMeta = {
  id: string;
  createdAt: number;
};

export type ApplicationEventMessage = ApplicationEvent & AppEventMeta;
export type UserEventMessage = UserEvent & AppEventMeta;
export type AppEventMessage = ApplicationEventMessage | UserEventMessage;
