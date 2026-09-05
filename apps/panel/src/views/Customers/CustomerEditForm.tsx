import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "../../lib/api.js";
import { CustomerProfileForm } from "./CustomerProfileForm.js";
import type { CustomerEditFormProps, CustomerFormValues } from "./Customers.types.js";
import { customerFormSchema } from "./customerForm.js";

export function CustomerEditForm({ customer, propertyId, onCancel, onDirtyChange, onSaved }: CustomerEditFormProps) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (values: CustomerFormValues) => apiRequest(`/customers/${customer.id}?propertyId=${propertyId}`, {
      method: "PATCH",
      body: JSON.stringify({
        version: customer.version,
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
      ]);
      onSaved();
    },
  });

  return (
    <CustomerProfileForm
      defaultValues={{
        firstName: customer.firstName,
        lastName: customer.lastName,
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        identityType: customer.identityType ?? "national_id",
        identityNumber: "",
      }}
      hasStoredIdentity={customer.hasIdentityNumber}
      identityRevealPath={`/customers/${customer.id}/identity/reveal?propertyId=${propertyId}`}
      schema={customerFormSchema}
      submitLabel="Değişiklikleri kaydet"
      isPending={mutation.isPending}
      errorMessage={mutation.error?.message}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
      onSubmit={(values) => mutation.mutate(values)}
    />
  );
}
