import type { ReactNode } from "react";

export type CollapsibleSectionProps = {
  title: string;
  summary?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
};
