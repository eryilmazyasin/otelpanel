import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";

import { changePasswordSchema, type ChangePasswordInput } from "@otelpanel/contracts";

import { Button } from "../../components/ui/Button.js";
import { apiRequest } from "../../lib/api.js";
import type { PasswordChangeFormProps } from "./PasswordChangeForm.types.js";

export function PasswordChangeForm({ notice, onBeforeSubmit, onSuccess, submitLabel = "Parolayı değiştir" }: PasswordChangeFormProps) {
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", newPasswordConfirmation: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: ChangePasswordInput) => apiRequest<void>("/auth/password", {
      method: "PATCH",
      body: JSON.stringify(values),
    }),
  });

  const submit = form.handleSubmit(async (values) => {
    if (onBeforeSubmit && !await onBeforeSubmit()) return;
    await mutation.mutateAsync(values);
    onSuccess();
  });

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600"><KeyRound size={17} className="mt-0.5 shrink-0 text-slate-500" /><span>{notice}</span></div>
      <label className="block text-xs font-medium text-slate-600">Mevcut parola<input {...form.register("currentPassword")} type="password" autoComplete="current-password" aria-invalid={Boolean(form.formState.errors.currentPassword)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.currentPassword && <span className="mt-1 block text-red-600">{form.formState.errors.currentPassword.message}</span>}</label>
      <label className="block text-xs font-medium text-slate-600">Yeni parola<input {...form.register("newPassword")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPassword)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.newPassword && <span className="mt-1 block text-red-600">{form.formState.errors.newPassword.message}</span>}</label>
      <label className="block text-xs font-medium text-slate-600">Yeni parola tekrarı<input {...form.register("newPasswordConfirmation")} type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.newPasswordConfirmation)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.newPasswordConfirmation && <span className="mt-1 block text-red-600">{form.formState.errors.newPasswordConfirmation.message}</span>}</label>
      {mutation.error && <p role="alert" className="m-0 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</p>}
      <div className="flex justify-end border-t border-slate-200 pt-5"><Button loading={mutation.isPending}>{submitLabel}</Button></div>
    </form>
  );
}
