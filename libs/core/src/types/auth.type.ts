export type AuthUserDto = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  emailVerified: boolean;
  emailNotifications: boolean;
};

export type LoginRequestDto = {
  email: string;
  password: string;
};

export type RegisterRequestDto = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

export type AuthSessionDto = {
  accessToken: string;
  user: AuthUserDto;
};

export type PasswordChangeRequestDto = {
  currentPassword: string;
  newPassword: string;
};

export type PasswordResetRequestDto = {
  email: string;
};

export type PasswordResetConfirmRequestDto = {
  email: string;
  code: string;
  password: string;
};
