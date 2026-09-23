import { fileURLToPath } from "node:url";

import { createOwnerProvisioning, redactOwnerProvisioningErrorMessage, validateOwnerProvisioningInput, type OwnerProvisioningInput } from "./owner-provisioning.js";

const requiredEnvironment = {
  tenantName: "OTELPANEL_BOOTSTRAP_TENANT_NAME",
  propertyName: "OTELPANEL_BOOTSTRAP_PROPERTY_NAME",
  ownerName: "OTELPANEL_BOOTSTRAP_OWNER_NAME",
  ownerUsername: "OTELPANEL_BOOTSTRAP_OWNER_USERNAME",
  ownerPassword: "OTELPANEL_BOOTSTRAP_OWNER_PASSWORD",
} as const;

export type BootstrapOwnerInput = OwnerProvisioningInput;
export const validateBootstrapOwnerInput = validateOwnerProvisioningInput;

export const readBootstrapOwnerInput = (env: NodeJS.ProcessEnv = process.env): BootstrapOwnerInput & { slug: string } => validateBootstrapOwnerInput({
  tenantName: (env[requiredEnvironment.tenantName] ?? "").trim(),
  propertyName: (env[requiredEnvironment.propertyName] ?? "").trim(),
  ownerName: (env[requiredEnvironment.ownerName] ?? "").trim(),
  ownerUsername: (env[requiredEnvironment.ownerUsername] ?? "").trim(),
  ownerPassword: env[requiredEnvironment.ownerPassword] ?? "",
  timezone: (env.OTELPANEL_BOOTSTRAP_TIMEZONE ?? "Europe/Istanbul").trim(),
  currency: (env.OTELPANEL_BOOTSTRAP_CURRENCY ?? "TRY").trim().toUpperCase(),
  businessDayCutoff: (env.OTELPANEL_BOOTSTRAP_BUSINESS_DAY_CUTOFF ?? "04:00").trim(),
});

export const redactBootstrapErrorMessage = redactOwnerProvisioningErrorMessage;

export const bootstrapOwner = async (env: NodeJS.ProcessEnv = process.env) => {
  const databaseUrl = env.DATABASE_ADMIN_URL;
  if (!databaseUrl) throw new Error("DATABASE_ADMIN_URL is required.");
  const input = readBootstrapOwnerInput(env);
  const result = await createOwnerProvisioning({ databaseUrl, input, requireEmptyDatabase: true });
    console.info(`Owner bootstrap complete: ${result.propertyName}; owner ${result.ownerUsername}`);
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    await bootstrapOwner();
  } catch (error) {
    const password = process.env.OTELPANEL_BOOTSTRAP_OWNER_PASSWORD ?? "";
    const message = redactBootstrapErrorMessage(error, password);
    console.error(`Owner bootstrap failed: ${message}`);
    process.exitCode = 1;
  }
}
