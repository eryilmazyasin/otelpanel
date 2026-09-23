# Production release kontrol listesi

Bu liste production'a her sürüm öncesinde sırayla uygulanır. Bir madde başarısızsa yayın durdurulur; başarısız kontrol atlanarak devam edilmez.

## 1. Kod ve bağımlılık kapısı

- Çalışma ağacı ve hedef commit doğrulanır.
- `pnpm verify:release` başarıyla tamamlanır.
- `pnpm security:audit` bilinen yüksek önem dereceli açık raporlamaz.
- Yeni migration SQL'i veri kaybı, uzun tablo kilidi ve geriye uyumluluk açısından incelenir.
- Production secret'ları repository dışında yönetilir; örnek veya development parolaları kullanılmaz.
- İlk kurulumda `POSTGRES_APP_PASSWORD` ile kısıtlı `otelpanel_app` rolü migration'dan önce oluşturulur; `DATABASE_URL` aynı parolayı kullanır. Mevcut volume'de init script'in yeniden çalışacağı varsayılmaz.
- İlk canlı kurulumda `bootstrap-owner` production API imajındaki derlenmiş kodla, yalnızca boş veritabanında ve ayrı geçici environment dosyasıyla bir kez çalıştırılır; demo seed production'da çalıştırılmaz. Sonraki müşteriler için `provision-customer` kullanılır: her tenant tam olarak bir tesis ve bir owner ile atomik oluşturulur; mevcut tenant'a ikinci tesis eklenmez.

## 2. Yedek ve geri yükleme kapısı

- Yalnız aynı VPS'teki `otelpanel-backup.timer` ve `otelpanel-restore-check.timer` bu kapıyı geçirmez; sunucu dışı kopya ve WAL arşivleme kurulmadan belgelenen RPO/RTO hedefleri sağlanmaz.
- `DATABASE_ADMIN_URL` ve sunucu dışı `BACKUP_DIR` tanımlanır.
- `pnpm db:backup` çalıştırılır; oluşan `.dump` ve `.sha256` dosyaları şifreli, sunucu dışı depoya aktarılır.
- En son yedeğin checksum ve `pg_restore --list` kontrolü başarıyla tamamlanır.
- Aylık geri yükleme testi zamanı geldiyse boş ve geçici `otelpanel_restore_verify_*` veritabanında `pnpm db:restore:verify` çalıştırılır.
- Yedek doğrulandıktan sonra yalnız migration işlemi için `MIGRATION_BACKUP_CONFIRMED=true` ayarlanır.

## 3. Yayın kapısı

- Migration tek seferlik yönetim işi olarak çalıştırılır.
- API ve panel aynı uyumlu sürümden yayınlanır.
- `/health/live` ve `/health/ready` başarılı olur.
- Login, rezervasyon listeleme, yeni rezervasyon, folyo görüntüleme ve rapor açma smoke testleri yapılır.
- İlk 30 dakika API 5xx, 401/403/429 artışı, DB bağlantıları, CPU, bellek ve disk izlenir.

## 4. Geri alma kararı

- Migration geriye uyumluysa önce uygulama sürümü geri alınır.
- Veri kaybı veya şema uyumsuzluğu varsa yazma trafiği durdurulur ve olay müdahale planı uygulanır.
- Production veritabanına doğrulanmamış ters SQL uygulanmaz.
- Geri yükleme yalnız son doğrulanmış yedek ve belirlenmiş recovery point kullanılarak yapılır.
