export type ApiTokenCreateDto = {
  name: string;
};

export type ApiTokenDto = {
  id: string;
  name: string;
  lastUsedAt: number | null;
  createdAt: number;
};

export type ApiTokenFirstDto = ApiTokenDto & {
  token: string;
};
