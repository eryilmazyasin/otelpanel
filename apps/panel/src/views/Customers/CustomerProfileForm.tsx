import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { IdentityInput } from "../../components/ui/IdentityInput.js";
import { Select } from "../../components/ui/Select.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import type { CustomerFormValues, CustomerProfileFormProps } from "./Customers.types.js";
import { requiresIdentityReplacement } from "./customerForm.js";

const identityOptions = [
  { value: "national_id", label: "T.C. kimlik" },
  { value: "passport", label: "Pasaport" },
  { value: "other", label: "Diğer" },
];

export function CustomerProfileForm({
  defaultValues,
  hasStoredIdentity,
  identityRevealPath,
  schema,
  submitLabel,
  isPending,
  errorMessage,
  onCancel,
  onDirtyChange,
  onSubmit,
}: CustomerProfileFormProps) {
  const confirm = useConfirmDialog();
  const form = useForm<CustomerFormValues>({ resolver: zodResolver(schema), defaultValues });
  const isDirty = form.formState.isDirty;
  const selectedIdentityType = form.watch("identityType");
  const identityTypeChanged = hasStoredIdentity && selectedIdentityType !== defaultValues.identityType;
  const usesStoredIdentity = hasStoredIdentity && !identityTypeChanged;

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const cancelSafely = async () => {
    if (isDirty && !await confirm({
      title: "Misafir düzenlemesini iptal et",
      description: "Kaydedilmemiş misafir değişiklikleri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    onCancel();
  };

  const submitSafely = form.handleSubmit((values) => {
    if (requiresIdentityReplacement(hasStoredIdentity, defaultValues.identityType, values.identityType, values.identityNumber)) {
      form.setError("identityNumber", { message: "Belge türü değiştiği için yeni kimlik veya pasaport numarasını girin." });
      return;
    }
    onSubmit(values);
  });

  return (
    <form onSubmit={submitSafely} className="grid gap-4 sm:grid-cols-2">
      <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} autoFocus aria-invalid={Boolean(form.formState.errors.firstName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.firstName.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} aria-invalid={Boolean(form.formState.errors.lastName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.lastName.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} aria-invalid={Boolean(form.formState.errors.phone)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.phone && <span className="mt-1 block text-red-600">{form.formState.errors.phone.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" aria-invalid={Boolean(form.formState.errors.email)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.email && <span className="mt-1 block text-red-600">{form.formState.errors.email.message}</span>}</label>
      <div className="text-xs font-medium text-slate-600"><label htmlFor="customer-identity-type">Belge türü</label><Controller control={form.control} name="identityType" render={({ field }) => <Select id="customer-identity-type" name={field.name} value={field.value} onValueChange={(value) => { field.onChange(value); form.setValue("identityNumber", "", { shouldDirty: value !== defaultValues.identityType }); form.clearErrors("identityNumber"); }} options={identityOptions} ariaLabel="Belge türü" className="mt-1.5" />} /></div>
      <IdentityInput key={`${identityRevealPath ?? "new-customer-identity"}:${selectedIdentityType}`} {...form.register("identityNumber")} label="Kimlik / pasaport numarası" hasStoredIdentity={usesStoredIdentity} revealPath={usesStoredIdentity ? identityRevealPath : undefined} aria-invalid={Boolean(form.formState.errors.identityNumber)} placeholder="Yeni numarayı girin" errorMessage={form.formState.errors.identityNumber?.message} helperText={identityTypeChanged ? "Belge türü değişti. Kaydetmek için yeni numarayı girin." : undefined} />
      {errorMessage && <p className="m-0 text-sm text-red-600 sm:col-span-2">{errorMessage}</p>}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-5 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={cancelSafely}>Vazgeç</Button>
        <Button disabled={isPending}>{isPending ? "Kaydediliyor…" : submitLabel}</Button>
      </div>
    </form>
  );
}
