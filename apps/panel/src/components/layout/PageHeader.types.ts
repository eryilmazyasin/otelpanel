import type { ReactNode } from "react";

export type PageHeaderProps = {
  title: string;
  description: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
};
