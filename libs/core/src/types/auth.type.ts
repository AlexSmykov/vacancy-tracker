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
