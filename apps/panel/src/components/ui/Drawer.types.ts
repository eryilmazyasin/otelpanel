import type { ReactNode } from "react";

export type DrawerProps = {
  title: string;
  description?: string;
  headerActions?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};
