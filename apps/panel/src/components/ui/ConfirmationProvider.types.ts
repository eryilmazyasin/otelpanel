import type { ReactNode } from "react";

export type ConfirmationOptions = {
  title: string;
  description: string;
  confirmLabel?: string | undefined;
  cancelLabel?: string | undefined;
  variant?: "primary" | "danger" | undefined;
  onConfirm?: (() => Promise<void>) | undefined;
};

export type PendingConfirmation = ConfirmationOptions & {
  resolve: (confirmed: boolean) => void;
};

export type ConfirmationContextValue = {
  confirm: (options: ConfirmationOptions) => Promise<boolean>;
};

export type ConfirmationProviderProps = {
  children: ReactNode;
};
