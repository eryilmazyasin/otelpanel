export type PasswordChangeFormProps = {
  notice: string;
  onBeforeSubmit?: () => Promise<boolean>;
  onSuccess: () => void;
  submitLabel?: string;
};
