export type IdentityRevealResponse = {
  identityNumber: string;
  expiresInSeconds: number;
};

export type IdentityRevealProps = {
  revealPath: string;
  hasIdentityNumber: boolean;
};
