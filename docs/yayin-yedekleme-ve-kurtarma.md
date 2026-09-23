# Yayın, yedekleme ve kurtarma rehberi

Bu belge, sürüm doğrulama ve PostgreSQL yedekleme işlemlerini hatırlamak için kısa operasyon rehberidir. Komutlar repository kökünde çalıştırılır.

## Ne zaman hangi komut kullanılır?

| Zaman | İşlem |
| --- | --- |
| Her pull request ve `main` güncellemesi | CI otomatik olarak `pnpm verify:release` çalıştırır. |
| Her manuel production yayını öncesi | `pnpm verify:release` çalıştırılır. |
| Tek VPS pilot kurulumunda her gün | `otelpanel-backup.timer` yerel PostgreSQL arşivi üretir; sonuç sistemd günlüğünden izlenir. |
| Tek VPS pilot kurulumunda her 10 dakikada | `otelpanel-health-check.timer` API erişimini, disk doluluğunu ve yedek yaşını kontrol eder; hata sistemd günlüğüne yazılır. |
| Tek VPS pilot migration'ı öncesi | `sudo systemctl start otelpanel-backup.service` ile yeni yerel yedek alınır ve servis sonucu doğrulanır. |
| Diğer ortamlarda migration öncesi | `pnpm db:backup` ile yeni yedek alınır. |
| Tek VPS pilot kurulumunda ayda bir | `otelpanel-restore-check.timer` en son yerel arşivi geçici veritabanına geri yükleyip doğrular. |
| Diğer ortamlarda ayda en az bir kez | Son yedek geçici veritabanında `pnpm db:restore:verify` ile doğrulanır. |
| Veri kaybı veya bozulma olayı | Yazma trafiği durdurulur ve [`olay-mudahale-plani.md`](./olay-mudahale-plani.md) uygulanır. |

`verify:release` yedek almaz. Yedekleme ve geri yükleme doğrulaması ayrı güvenlik kapılarıdır.

## İlk hazırlık

macOS üzerinde PostgreSQL istemci araçları:

```bash
brew install libpq
echo 'export PATH="/opt/homebrew/opt/libpq/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

Araçları doğrulayın:

```bash
pg_dump --version
pg_restore --version
psql --version
createdb --version
```

Yerel geliştirmede `.env` değerlerini mevcut terminal oturumuna yükleyin:

```bash
set -a
source .env
set +a
```

Production ortamında bağlantı adreslerini `.env` dosyasından shell'e aktarmak yerine secret manager veya deployment platformunun korumalı değişkenlerini kullanın.

## Yedek alma

Yedek dizini repository dışında olmalıdır:

```bash
export BACKUP_DIR="/Users/yasineryilmaz/otelpanel-backups"
mkdir -p "$BACKUP_DIR"
pnpm db:backup
ls -lt "$BACKUP_DIR"
```

Başarılı işlem aynı ada sahip `.dump` ve `.dump.sha256` dosyaları üretir. Script arşivin okunabildiğini doğrular ve dosya izinlerini yalnız kullanıcı erişimine sınırlar.

## Geri yükleme doğrulaması

Doğrulama gerçek uygulama veritabanına yapılmaz. Hedef boş olmalı ve adı `otelpanel_restore_verify_` ile başlamalıdır.

```bash
psql "$DATABASE_ADMIN_URL" \
  -c 'CREATE DATABASE otelpanel_restore_verify_20260920;'
```

`BACKUP_FILE` değerini `ls -lt "$BACKUP_DIR"` çıktısındaki gerçek dosya adıyla tanımlayın:

```bash
export BACKUP_FILE="/Users/yasineryilmaz/otelpanel-backups/otelpanel-YYYYMMDDTHHMMSSZ.dump"
export RESTORE_DATABASE_URL="postgres://otelpanel_admin:otelpanel_admin_password@localhost:55432/otelpanel_restore_verify_20260920"

test -f "$BACKUP_FILE" && echo "Yedek dosyası hazır"
pnpm db:restore:verify
```

Başarılı doğrulamadan sonra yalnız geçici veritabanını kaldırın:

```bash
psql "$DATABASE_ADMIN_URL" \
  -c 'DROP DATABASE otelpanel_restore_verify_20260920 WITH (FORCE);'
```

Production bağlantı adresi veya parolası bu belgeye, terminal çıktısına ya da Git geçmişine yazılmaz. Gerçek production için hedef, yedeklerin şifreli ve uygulama sunucusundan ayrı bir depoda tutulmasıdır. Tek VPS pilot zamanlayıcıları henüz bunu sağlamaz; VPS tamamen kaybolduğunda yerel arşiv de kaybolabilir. Kurulum ve bu sınırın ayrıntıları [`deploy/README.md`](../deploy/README.md) içindedir.

## Migration ve yayın sırası

1. `pnpm verify:release` başarılı olmalıdır.
2. Tek VPS pilotunda `otelpanel-backup.service`, diğer ortamlarda `pnpm db:backup` ile güncel yedek alınmalıdır.
3. Aylık kontrol zamanıysa tek VPS pilotunda `otelpanel-restore-check.service`, diğer ortamlarda `pnpm db:restore:verify` başarılı olmalıdır.
4. Yedek doğrulandıktan sonra migration işi `MIGRATION_BACKUP_CONFIRMED=true` ile çalıştırılmalıdır.
5. API ve panel yayınlanmalı; `/health/live` ve `/health/ready` kontrol edilmelidir.
6. Kritik rezervasyon ve folyo akışları smoke test ile doğrulanmalıdır.

Tam karar listesi için [`production-release-kontrol-listesi.md`](./production-release-kontrol-listesi.md) kullanılır.

## CI/CD bağlantısı

`.github/workflows/release-verification.yml`, pull request'lerde ve `main` branch'ine yapılan push işlemlerinde geçici PostgreSQL servisi üzerinde `pnpm verify:release` çalıştırır. Kontrol başarısız olduğunda ilgili commit yayın adayı olarak kabul edilmez.

GitHub planı private repository korumasını destekliyorsa `main` için branch ruleset açıp `Test, build, and audit` kontrolünü zorunlu hale getirin. GitHub Free organization içindeki private repository'lerde workflow çalışır ve sonucu gösterir, ancak ruleset veya classic branch protection zorunlu olarak uygulanmaz; teknik merge engeli için GitHub Team/Enterprise gerekir. Plan yükseltilene kadar yalnız başarılı `Test, build, and audit` sonucu bulunan pull request'leri manuel olarak merge edin.

Production deployment daha sonra ayrı ve korumalı bir workflow olarak eklenebilir. Bu iş:

- GitHub Environment onayı kullanmalı,
- production bağlantılarını yalnız GitHub Secrets üzerinden almalı,
- deployment öncesinde harici ve şifreli yedek almalı,
- doğrulanmış yedek olmadan migration çalıştırmamalı,
- uygulamayı yayınladıktan sonra sağlık ve smoke kontrollerini yürütmelidir.

Pull request CI işi production veritabanına bağlanmaz, production yedeği almaz ve migration uygulamaz.
