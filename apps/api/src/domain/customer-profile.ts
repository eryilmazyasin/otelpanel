export const normalizeCustomerEmail = (email: string | null | undefined) => {
  const normalized = email?.trim().toLowerCase() ?? "";
  return normalized || null;
};

export const normalizeCustomerPhone = (phone: string | null | undefined) => {
  const digits = phone?.replace(/\D/g, "") ?? "";
  if (!digits) return null;
  if (digits.startsWith("0090") && digits.length === 14) return `90${digits.slice(4)}`;
  if (digits.startsWith("0") && digits.length === 11) return `90${digits.slice(1)}`;
  if (digits.length === 10) return `90${digits}`;
  return digits;
};

export const normalizeCustomerSearch = (value: string) => value
  .trim()
  .replace(/\s+/g, " ")
  .toLocaleLowerCase("tr-TR")
  .replaceAll("ı", "i")
  .replaceAll("ş", "s")
  .replaceAll("ğ", "g")
  .replaceAll("ü", "u")
  .replaceAll("ö", "o")
  .replaceAll("ç", "c")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "");

export const normalizeCustomerName = (firstName: string, lastName: string) => (
  normalizeCustomerSearch(`${firstName} ${lastName}`)
);

export const getCustomerIdentityLockKey = (tenantId: string, identityType: string, identityHash: string) => (
  `${tenantId}:${identityType}:${identityHash}`
);

export const getCustomerEmailLockKey = (tenantId: string, normalizedEmail: string) => (
  `${tenantId}:email:${normalizedEmail}`
);
