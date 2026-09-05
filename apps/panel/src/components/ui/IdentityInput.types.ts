import type { ComponentPropsWithoutRef } from "react";

export type IdentityInputProps = Omit<ComponentPropsWithoutRef<"input">, "type"> & {
  label: string;
  hasStoredIdentity: boolean;
  revealPath?: string | undefined;
  errorMessage?: string | undefined;
  helperText?: string | undefined;
};
