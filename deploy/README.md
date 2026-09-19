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

## API güvenlik sınırları

- API request body sınırı 1 MB, request timeout 30 saniye ve bağlantı timeout 10 saniyedir. Reverse proxy sınırları bunlardan daha gevşek olmamalıdır.
- Production yanıtlarında HSTS, CSP, frame, referrer, permissions ve content-type koruma header'ları uygulanır.
- Swagger/API Docs production ortamında yayınlanmaz.
- Login, refresh ve parola değiştirme endpoint'lerinde ayrı rate limit'ler bulunur. Varsayılan rate-limit deposu process belleğidir; birden fazla API instance çalıştırıldığında merkezi Redis uyumlu bir store yapılandırılmadan yatay ölçekleme yapılmamalıdır.
- Her production sürümünden önce `pnpm audit --prod --audit-level high`, `pnpm test:integration` ve `pnpm test:db-integration` kontrolleri başarılı olmalıdır.
