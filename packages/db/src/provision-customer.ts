import { fileURLToPath } from "node:url";

import { createOwnerProvisioning, redactOwnerProvisioningErrorMessage, validateOwnerProvisioningInput, type OwnerProvisioningInput } from "./owner-provisioning.js";

const requiredEnvironment = {
  tenantName: "OTELPANEL_PROVISION_TENANT_NAME",
  propertyName: "OTELPANEL_PROVISION_PROPERTY_NAME",
  ownerName: "OTELPANEL_PROVISION_OWNER_NAME",
  ownerUsername: "OTELPANEL_PROVISION_OWNER_USERNAME",
  ownerPassword: "OTELPANEL_PROVISION_OWNER_PASSWORD",
} as const;

export const readProvisionCustomerInput = (env: NodeJS.ProcessEnv = process.env) => validateOwnerProvisioningInput({
  tenantName: (env[requiredEnvironment.tenantName] ?? "").trim(),
  propertyName: (env[requiredEnvironment.propertyName] ?? "").trim(),
  ownerName: (env[requiredEnvironment.ownerName] ?? "").trim(),
  ownerUsername: (env[requiredEnvironment.ownerUsername] ?? "").trim(),
  ownerPassword: env[requiredEnvironment.ownerPassword] ?? "",
  timezone: (env.OTELPANEL_PROVISION_TIMEZONE ?? "Europe/Istanbul").trim(),
  currency: (env.OTELPANEL_PROVISION_CURRENCY ?? "TRY").trim().toUpperCase(),
  businessDayCutoff: (env.OTELPANEL_PROVISION_BUSINESS_DAY_CUTOFF ?? "04:00").trim(),
} satisfies OwnerProvisioningInput);

export const provisionCustomer = async (env: NodeJS.ProcessEnv = process.env) => {
  const databaseUrl = env.DATABASE_ADMIN_URL;
  if (!databaseUrl) throw new Error("DATABASE_ADMIN_URL is required.");
  const input = readProvisionCustomerInput(env);
  const result = await createOwnerProvisioning({ databaseUrl, input });
  console.info(`Customer provisioning complete: tenant ${result.tenantName} (${result.tenantId}); property ${result.propertyName} (${result.propertyId}); owner ${result.ownerUsername} (${result.ownerId})`);
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    await provisionCustomer();
  } catch (error) {
    const password = process.env.OTELPANEL_PROVISION_OWNER_PASSWORD ?? "";
    const message = redactOwnerProvisioningErrorMessage(error, password);
    console.error(`Customer provisioning failed: ${message}`);
    process.exitCode = 1;
  }
}
