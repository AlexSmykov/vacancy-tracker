export type AuthUserDto = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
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

export type AuthResponseDto = {
  accessToken: string;
  user: AuthUserDto;
};
