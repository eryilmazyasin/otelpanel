#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

if [[ ! -t 0 || ! -t 1 ]]; then
  echo "Müşteri oluşturma komutunu etkileşimli bir terminalde çalıştırın." >&2
  exit 1
fi

if [[ ! -f "$repo_root/.env" ]]; then
  echo "Veritabanı bağlantısı için önce proje kökünde .env dosyasını hazırlayın." >&2
  exit 1
fi

# Show the exact target without exposing credentials from DATABASE_ADMIN_URL.
database_target="$(node --env-file="$repo_root/.env" -e '
  if (process.env.NODE_ENV === "production") {
    console.error("Production müşterilerini deploy/README.md içindeki Docker komutuyla oluşturun.");
    process.exit(1);
  }
  try {
    const url = new URL(process.env.DATABASE_ADMIN_URL ?? "");
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.pathname.slice(1)) throw new Error();
    console.log(`${url.hostname}:${url.port || "5432"}/${decodeURIComponent(url.pathname.slice(1))}`);
  } catch {
    console.error(".env içindeki DATABASE_ADMIN_URL eksik veya geçersiz.");
    process.exit(1);
  }
')"

prompt_required() {
  local label="$1"
  local variable_name="$2"
  local answer
  printf '%s: ' "$label"
  IFS= read -r answer
  if [[ -z "${answer//[[:space:]]/}" ]]; then
    echo "$label boş bırakılamaz." >&2
    exit 1
  fi
  printf -v "$variable_name" '%s' "$answer"
}

trap 'unset owner_password owner_password_confirmation OTELPANEL_OWNER_PASSWORD' EXIT

printf 'Hedef veritabanı: %s\n' "$database_target"
printf 'Her çalıştırmada yeni bir müşteri, tek tesis ve owner hesabı oluşturulur.\n\n'

prompt_required "Müşteri/işletme adı" customer_name
prompt_required "Tesis adı" property_name
prompt_required "Owner adı" owner_name
prompt_required "Owner kullanıcı adı veya e-posta" owner_username

printf 'Geçici owner parolası: '
IFS= read -r -s owner_password
printf '\nGeçici parola tekrarı: '
IFS= read -r -s owner_password_confirmation
printf '\n'

if [[ "$owner_password" != "$owner_password_confirmation" ]]; then
  echo "Parolalar eşleşmiyor; müşteri oluşturulmadı." >&2
  exit 1
fi

if [[ ${#owner_password} -lt 8 || ${#owner_password} -gt 128 ]]; then
  echo "Geçici parola 8–128 karakter olmalıdır." >&2
  exit 1
fi

printf '\n%s veritabanında %s için müşteri oluşturulsun mu? [e/H]: ' "$database_target" "$customer_name"
IFS= read -r confirmation
if [[ "$confirmation" != "e" && "$confirmation" != "E" ]]; then
  echo "İptal edildi; müşteri oluşturulmadı."
  exit 0
fi

export OTELPANEL_CUSTOMER_NAME="$customer_name"
export OTELPANEL_PROPERTY_NAME="$property_name"
export OTELPANEL_OWNER_NAME="$owner_name"
export OTELPANEL_OWNER_USERNAME="$owner_username"
export OTELPANEL_OWNER_PASSWORD="$owner_password"
unset owner_password owner_password_confirmation

cd "$repo_root"
pnpm --filter @otelpanel/db create-customer
