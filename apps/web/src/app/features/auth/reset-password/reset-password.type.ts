export type ResetPasswordFormValue = {
  email: string;
  code: string;
  password: string;
  passwordConfirmation: string;
};

export type ResetPasswordRouteState = {
  email?: unknown;
};
