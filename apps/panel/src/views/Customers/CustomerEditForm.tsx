import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "../../components/ui/Button.js";
import { Select } from "../../components/ui/Select.js";
import { apiRequest } from "../../lib/api.js";
import type { CustomerEditFormProps, CustomerFormValues } from "./Customers.types.js";
import { customerFormSchema } from "./customerForm.js";

export function CustomerEditForm({ customer, propertyId, onCancel, onDirtyChange, onSaved }: CustomerEditFormProps) {
  const queryClient = useQueryClient();
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      identityType: customer.identityType ?? "national_id",
      identityNumber: "",
    },
  });
  const mutation = useMutation({
    mutationFn: (values: CustomerFormValues) => apiRequest(`/customers/${customer.id}?propertyId=${propertyId}`, {
      method: "PATCH",
      body: JSON.stringify({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone || null,
        email: values.email || null,
        ...(values.identityNumber ? { identityType: values.identityType, identityNumber: values.identityNumber } : {}),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customers", propertyId] }),
        queryClient.invalidateQueries({ queryKey: ["customer", propertyId, customer.id] }),
        queryClient.invalidateQueries({ queryKey: ["bookings", propertyId] }),
      ]);
      onSaved();
    },
  });
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const cancelSafely = () => {
    if (isDirty && !window.confirm("Kaydedilmemiş müşteri değişiklikleri silinsin mi?")) return;
    onCancel();
  };

  return (
    <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} className="grid gap-4 sm:grid-cols-2">
      <label className="text-xs font-medium text-slate-600">Ad<input {...form.register("firstName")} autoFocus aria-invalid={Boolean(form.formState.errors.firstName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.firstName && <span className="mt-1 block text-red-600">{form.formState.errors.firstName.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">Soyad<input {...form.register("lastName")} aria-invalid={Boolean(form.formState.errors.lastName)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.lastName && <span className="mt-1 block text-red-600">{form.formState.errors.lastName.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">Telefon<input {...form.register("phone")} aria-invalid={Boolean(form.formState.errors.phone)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.phone && <span className="mt-1 block text-red-600">{form.formState.errors.phone.message}</span>}</label>
      <label className="text-xs font-medium text-slate-600">E-posta<input {...form.register("email")} type="email" aria-invalid={Boolean(form.formState.errors.email)} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.email && <span className="mt-1 block text-red-600">{form.formState.errors.email.message}</span>}</label>
      <div className="text-xs font-medium text-slate-600"><label htmlFor="customer-identity-type">Belge türü</label><Controller control={form.control} name="identityType" render={({ field }) => <Select id="customer-identity-type" name={field.name} value={field.value} onValueChange={field.onChange} options={[{ value: "national_id", label: "T.C. kimlik" }, { value: "passport", label: "Pasaport" }, { value: "other", label: "Diğer" }]} ariaLabel="Belge türü" className="mt-1.5" />} /></div>
      <label className="text-xs font-medium text-slate-600">Yeni kimlik / pasaport numarası<input {...form.register("identityNumber")} aria-invalid={Boolean(form.formState.errors.identityNumber)} placeholder={customer.hasIdentityNumber ? "Kayıtlı · değiştirmek için yeni değer girin" : "Numara girin"} className="focus-ring mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm aria-invalid:border-red-400" />{form.formState.errors.identityNumber && <span className="mt-1 block text-red-600">{form.formState.errors.identityNumber.message}</span>}<span className="mt-1 block font-normal text-slate-400">Boş bırakırsanız mevcut şifreli değer korunur.</span></label>
      {mutation.error && <p className="m-0 text-sm text-red-600 sm:col-span-2">{mutation.error.message}</p>}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-5 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={cancelSafely}>Vazgeç</Button>
        <Button disabled={mutation.isPending}>{mutation.isPending ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</Button>
      </div>
    </form>
  );
}
