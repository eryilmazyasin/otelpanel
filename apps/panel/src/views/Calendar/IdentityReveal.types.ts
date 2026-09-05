export type IdentityRevealResponse = {
  identityNumber: string;
  expiresInSeconds: number;
};

export type IdentityRevealProps = {
  bookingId: string;
  guestId: string;
  hasIdentityNumber: boolean;
};
