import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Drawer } from "../../components/ui/Drawer.js";
import { useConfirmDialog } from "../../components/ui/useConfirmDialog.js";
import { apiRequest } from "../../lib/api.js";
import { CustomerProfileForm } from "./CustomerProfileForm.js";
import type { CustomerCreateDrawerProps, CustomerFormValues } from "./Customers.types.js";
import { createCustomerFormSchema } from "./customerForm.js";

export function CustomerCreateDrawer({ propertyId, open, onOpenChange }: CustomerCreateDrawerProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirmDialog();
  const [isDirty, setIsDirty] = useState(false);
  const closeSafely = async (nextOpen: boolean) => {
    if (!nextOpen && isDirty && !await confirm({
      title: "Yeni müşteriden çık",
      description: "Kaydedilmemiş müşteri bilgileri silinecektir.",
      confirmLabel: "Değişiklikleri sil",
      variant: "danger",
    })) return;
    if (!nextOpen) {
      setIsDirty(false);
      mutation.reset();
    }
    onOpenChange(nextOpen);
  };
  const mutation = useMutation({
    mutationFn: (values: CustomerFormValues) => apiRequest("/customers", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        propertyId,
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone || undefined,
        email: values.email || undefined,
        ...(values.identityNumber ? { identityType: values.identityType, identityNumber: values.identityNumber } : {}),
      }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["customers", propertyId] });
      setIsDirty(false);
      onOpenChange(false);
    },
  });

  return (
    <Drawer title="Yeni müşteri" description="Rezervasyon oluşturmadan önce müşteri profili hazırlayın." open={open} onOpenChange={closeSafely}>
      <CustomerProfileForm
        defaultValues={{ firstName: "", lastName: "", phone: "", email: "", identityType: "national_id", identityNumber: "" }}
        hasStoredIdentity={false}
        schema={createCustomerFormSchema}
        submitLabel="Müşteriyi kaydet"
        isPending={mutation.isPending}
        errorMessage={mutation.error?.message}
        onCancel={() => { setIsDirty(false); mutation.reset(); onOpenChange(false); }}
        onDirtyChange={setIsDirty}
        onSubmit={(values) => mutation.mutate(values)}
      />
    </Drawer>
  );
}
