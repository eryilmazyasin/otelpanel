import type { ReactNode } from "react";

export type EmptyStateProps = {
  title: string;
  description: ReactNode;
  icon: ReactNode;
  actions?: ReactNode;
  embedded?: boolean;
  className?: string;
};
