import type { ReactNode } from "react";

export type ErrorStateProps = {
  message: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};
