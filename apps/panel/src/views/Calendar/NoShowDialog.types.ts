import type { FolioDisposition } from "@otelpanel/contracts";

export type NoShowDialogProps = {
  roomNames: string[];
  open: boolean;
  isPending: boolean;
  errorMessage?: string | undefined;
  onOpenChange: (open: boolean) => void;
  onConfirm: (input: { folioDisposition: FolioDisposition }) => void;
};
