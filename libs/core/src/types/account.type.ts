export type EmailVerificationConfirmRequestDto = {
  code: string;
};

export type ProfileRequestDto = {
  firstName: string;
  lastName: string;
};

export type NotificationSettingsRequestDto = {
  emailNotifications: boolean;
};
