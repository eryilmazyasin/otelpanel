export type UseIdentityRevealOptions = {
  revealPath: string;
};

export type UseIdentityRevealResult = {
  identityNumber: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  reveal: () => Promise<void>;
  hide: () => void;
};
