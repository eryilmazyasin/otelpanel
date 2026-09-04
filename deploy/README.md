# Pilot production runbook

## İlk kurulum

1. `.env.production` dosyasını sunucuda, repository dışında yönetilen güçlü secret'larla oluşturun.
2. `otelpanel_app` rol parolasını production secret'ıyla eşleştirin; repository'deki geliştirme parolasını kullanmayın.
3. `docker compose -f compose.production.yml build` çalıştırın.
4. API image'ı ile migration'ı tek seferlik yönetim işi olarak çalıştırın.
5. Servisleri başlatın ve `/health/ready` kontrolünü doğrulayın.

## Yedekleme

- PostgreSQL için şifreli, sunucu dışı ve sürekli WAL destekli bir servis/araç (ör. pgBackRest veya WAL-G) yapılandırılmadan production trafiği açmayın.
- Hedef RPO 15 dakika, RTO 4 saattir.
- Ayda en az bir kez ayrı, geçici bir PostgreSQL instance'ına geri yükleme testi yapın.
- Yedek erişim anahtarlarını uygulama `.env` dosyasında tutmayın.

## Deploy

- Migration öncesi doğrulanmış yedek alın.
- Şema değişikliklerini expand/contract sırasıyla geriye uyumlu yayınlayın.
- Cloudflare origin erişimini yalnız Cloudflare IP aralıkları ve yönetim ağıyla sınırlandırın.
- Disk, PostgreSQL bağlantı sayısı, API 5xx oranı ve container bellek kullanımını alarm üretir şekilde izleyin.
