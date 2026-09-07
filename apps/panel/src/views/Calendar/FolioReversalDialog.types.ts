import type { FolioEntry } from "../../types.js";

export type FolioReversalDialogProps = {
  entry: FolioEntry | null;
  currency: string;
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => void;
};
