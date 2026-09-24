# Pilot production runbook

## İlk kurulum

1. `.env.production.example` dosyasını yalnız şablon olarak kullanın. Gerçek değerleri repository dışında, yalnız yöneticinin okuyabildiği `/etc/otelpanel/production.env` gibi mutlak bir yolda tutun. `APP_ENV_FILE` bu dosyanın mutlak yolu olmalıdır. `PUBLIC_API_URL`, `PANEL_ORIGIN` ve `deploy/nginx.conf` içindeki iki `server_name` değerini gerçek domainlerle eşleştirin.
2. `openssl rand -hex 32` ile 64 haneli bir değer üretip `POSTGRES_APP_PASSWORD` alanına koyun; aynı değeri `DATABASE_URL` içindeki `otelpanel_app` parolası olarak kullanın. Geliştirme parolasını kullanmayın ve gerçek secret'ı repository'ye yazmayın.
3. `docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml build` çalıştırın. Sonraki tüm production Compose komutlarında aynı `--env-file` yolunu kullanın; aksi halde Compose bu dosyayı otomatik yüklemez.
4. `docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml up -d postgres` ile veritabanını başlatın; `docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml ps` çıktısında PostgreSQL `healthy` olmalıdır. Production'a özel init script, **yalnız boş veri dizininin ilk açılışında** kısıtlı `otelpanel_app` rolünü oluşturur; rol yoksa sağlık kontrolü başarısız olur. Mevcut PostgreSQL volume'ünde init script tekrar çalışmaz. Parola değişimi için volume silmeyin, mevcut rolü ayrı bir yönetim işlemiyle güncelleyin.
5. İlk boş veritabanının bile migration öncesi arşivini alıp doğrulayın; ardından production API imajındaki derlenmiş migration'ı tek seferlik çalıştırın. Geliştirme `.env` dosyasını kullanan `pnpm db:migrate` komutunu production için kullanmayın:

   ```bash
   sudo install -d -m 700 /var/lib/otelpanel/backups
   sudo env PRODUCTION_ENV_FILE=/etc/otelpanel/production.env BACKUP_DIR=/var/lib/otelpanel/backups bash deploy/scripts/backup-production-postgres.sh
   docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml run --rm --no-deps -T -e MIGRATION_BACKUP_CONFIRMED=true api node packages/db/dist/migrate.js
   ```

6. İlk müşteri ve sonraki her yeni müşteri için **aynı komutu** kullanın. Repository dışında, yalnız yöneticinin okuyabildiği geçici `/etc/otelpanel/create-customer.env` dosyasında `OTELPANEL_CUSTOMER_NAME`, `OTELPANEL_PROPERTY_NAME`, `OTELPANEL_OWNER_NAME`, `OTELPANEL_OWNER_USERNAME` ve `OTELPANEL_OWNER_PASSWORD` değerlerini tanımlayın. İsteğe bağlı `OTELPANEL_TIMEZONE`, `OTELPANEL_CURRENCY` ve `OTELPANEL_BUSINESS_DAY_CUTOFF` değerleri belirtilmezse `Europe/Istanbul`, `TRY` ve `04:00` kullanılır. Dosyayı `chmod 600` ile koruyun; geçici parola 8–128 karakter olmalıdır, harf/rakam bileşimi zorunlu değildir. Her müşteri için değerleri hazırlayıp komutu bir kez çalıştırın, ardından geçici dosyayı kaldırın:

   ```bash
   docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml run --rm --no-deps -T --env-from-file /etc/otelpanel/create-customer.env api node packages/db/dist/create-customer.js
   ```

   Her çağrı yeni bir müşteri, ona ait tek tesis ve owner hesabını birlikte oluşturur; mevcut müşteriye ikinci tesis eklemez. Müşteri adı veya owner kullanıcı adı/e-postası çakışırsa işlem hiçbir kısmi kayıt bırakmadan reddedilir. Gerçek parolayı komut satırına, Git geçmişine veya uygulama loguna yazmayın.
7. `docker compose --env-file /etc/otelpanel/production.env -f compose.production.yml up -d api panel nginx` ile servisleri başlatın; `/health/ready`, ilk owner girişi ve zorunlu parola değiştirme akışını doğrulayın. İlk müşteri kaydından sonra yedek ve geri yükleme doğrulamasını da çalıştırın.

## Yedekleme

- Tek VPS için `deploy/systemd/otelpanel-backup.timer` her gün 02:00'de PostgreSQL konteynerinden host üzerindeki `/var/lib/otelpanel/backups` dizinine arşiv alır. `otelpanel-restore-check.timer` her ayın 1'inde 04:00'te en son arşivi ayrı ve geçici bir veritabanına geri yükleyip kontrol eder. Eski arşivler otomatik silinmez; disk kullanımını operatör izlemelidir.
- Bu iki zamanlayıcı yalnız **aynı VPS içindeki** veriyi korur. VPS veya hesabı tamamen kaybolursa hem canlı veri hem de yerel yedek kaybolabilir. Sunucu dışı kopya ve WAL arşivleme olmadığı sürece 15 dakikalık RPO ve 4 saatlik RTO hedefleri sağlanmış kabul edilmez.
- PostgreSQL için şifreli, sunucu dışı ve sürekli WAL destekli bir servis/araç (ör. pgBackRest veya WAL-G) yapılandırılmadan production trafiği açmayın.
- Hedef RPO 15 dakika, RTO 4 saattir.
- Ayda en az bir kez ayrı, geçici bir PostgreSQL instance'ına geri yükleme testi yapın.
- Yedek erişim anahtarlarını uygulama `.env` dosyasında tutmayın.

Tek VPS kurulumunda zamanlayıcıyı beklemeden manuel yedek ve geri yükleme provası çalıştırmak için, aşağıdaki servisleri kurduktan sonra şunları kullanın:

```bash
sudo systemctl start otelpanel-backup.service
sudo systemctl start otelpanel-restore-check.service
```

PostgreSQL'e doğrudan erişebilen ayrı bir yönetim ortamında mevcut genel komutlarla manuel yedek üretmek için admin bağlantısını ve repository dışındaki hedef dizini açıkça tanımlayın:

```bash
DATABASE_ADMIN_URL='postgres://...' BACKUP_DIR='/secure/otelpanel-backups' pnpm db:backup
```

Genel geri yükleme testi yalnız boş ve geçici, adı `otelpanel_restore_verify_*` ile başlayan bir veritabanına izin verir:

```bash
BACKUP_FILE='/secure/otelpanel-backups/otelpanel-....dump' \
RESTORE_DATABASE_URL='postgres://.../otelpanel_restore_verify_20260919' \
pnpm db:restore:verify
```

Script doğrulama veritabanını oluşturmaz veya silmez; bu yaşam döngüsü operatör tarafından ayrı yönetilir.

### Tek VPS üzerinde yerel zamanlayıcılar

Bu bir Ubuntu/Debian `systemd` kurulum örneğidir. Repository'nin `/opt/otelpanel` konumunda olduğunu, gerçek ortam dosyasının `/etc/otelpanel/production.env` yolunda bulunduğunu ve Docker Compose servislerinin çalıştığını varsayar. Farklı kurulum yolunda servis dosyalarındaki yolları önce değiştirin. Veritabanı portunu internete açmayın.

```bash
sudo install -d -m 700 /var/lib/otelpanel/backups
sudo install -m 644 deploy/systemd/otelpanel-backup.service /etc/systemd/system/
sudo install -m 644 deploy/systemd/otelpanel-backup.timer /etc/systemd/system/
sudo install -m 644 deploy/systemd/otelpanel-restore-check.service /etc/systemd/system/
sudo install -m 644 deploy/systemd/otelpanel-restore-check.timer /etc/systemd/system/
sudo install -m 644 deploy/systemd/otelpanel-health-check.service /etc/systemd/system/
sudo install -m 644 deploy/systemd/otelpanel-health-check.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start otelpanel-backup.service
sudo systemctl start otelpanel-restore-check.service
sudo systemctl start otelpanel-health-check.service
sudo systemctl enable --now otelpanel-backup.timer otelpanel-restore-check.timer otelpanel-health-check.timer
```

İlk çalıştırmadan sonra `sudo systemctl status otelpanel-backup.service otelpanel-restore-check.service otelpanel-health-check.service` ve `sudo journalctl -u otelpanel-backup.service -u otelpanel-restore-check.service -u otelpanel-health-check.service` ile sonucu kontrol edin. Zamanlayıcıları `systemctl list-timers 'otelpanel-*'` ile doğrulayın. Aylık test, geçici veritabanı için canlı veritabanının en az iki katı boş alan görmezse güvenli şekilde durur.

Sağlık kontrolü her 10 dakikada bir VPS'nin `127.0.0.1` adresindeki `/health/ready` endpoint'ini, kök/yedek disk kullanımını (%85 sınırı) ve en son yerel yedeğin 36 saatten eski olmamasını denetler. Bunun için VPS'te `curl` bulunmalıdır; Nginx'in varsayılan HTTP sunucusu API'ye yönlenmelidir. Bir kontrol başarısız olursa servis başarısız görünür ve neden `journalctl -u otelpanel-health-check.service` içinde yazılır. **Bu yerel kayıt, kendiliğinden e-posta/telefon bildirimi değildir ve VPS tamamen kapanırsa çalışmaz.** Yedekler otomatik temizlenmediğinden kapasiteyi ayrıca düzenli gözden geçirin.

## Deploy

- Migration öncesi doğrulanmış yedek alın.
- Production migration çalıştırılırken doğrulanmış yedek sonrasında `MIGRATION_BACKUP_CONFIRMED=true` verilmesi zorunludur.
- Şema değişikliklerini expand/contract sırasıyla geriye uyumlu yayınlayın.
- Cloudflare origin erişimini yalnız Cloudflare IP aralıkları ve yönetim ağıyla sınırlandırın.
- Disk, PostgreSQL bağlantı sayısı, API 5xx oranı ve container bellek kullanımını alarm üretir şekilde izleyin.

## API güvenlik sınırları

- API request body sınırı 1 MB, request timeout 30 saniye ve bağlantı timeout 10 saniyedir. Reverse proxy sınırları bunlardan daha gevşek olmamalıdır.
- Production yanıtlarında HSTS, CSP, frame, referrer, permissions ve content-type koruma header'ları uygulanır.
- Swagger/API Docs production ortamında yayınlanmaz.
- Login, refresh ve parola değiştirme endpoint'lerinde ayrı rate limit'ler bulunur. Varsayılan rate-limit deposu process belleğidir; birden fazla API instance çalıştırıldığında merkezi Redis uyumlu bir store yapılandırılmadan yatay ölçekleme yapılmamalıdır.
- Her production sürümünden önce `pnpm audit --prod --audit-level high`, `pnpm test:integration` ve `pnpm test:db-integration` kontrolleri başarılı olmalıdır.

Tam yayın sırası için [`docs/production-release-kontrol-listesi.md`](../docs/production-release-kontrol-listesi.md), güvenlik veya veri olayı için [`docs/olay-mudahale-plani.md`](../docs/olay-mudahale-plani.md) uygulanır.
