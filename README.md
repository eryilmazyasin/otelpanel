# OtelPanel

Butik oteller, pansiyonlar ve apartlar için çok kiracılı PMS MVP'si.

## Yerel geliştirme

1. `.env.example` dosyasını `.env` olarak kopyalayın.
2. `docker compose up -d postgres` ile PostgreSQL'i başlatın.
3. `pnpm install` çalıştırın.
4. `pnpm db:migrate` ve `pnpm db:seed` çalıştırın.
5. `pnpm dev` ile API ve paneli başlatın.

API entegrasyon testleri, geliştirme verisini kullanmadan yerel PostgreSQL üzerinde geçici bir veritabanı oluşturur ve test sonunda kaldırır:

```bash
pnpm test:integration
```

Demo kullanıcı adı ve parolası seed işlemi sonrasında `demo@otelpanel.local` / `Demo1234!` bilgileridir.

## Ürün davranışları

Doğrulanmış iş kuralları ve manuel kabul senaryoları için [OtelPanel Çalışma Sistemi](docs/calisma-sistemi.md) belgesine bakın.

## Mimari ilkeler

- PostgreSQL RLS, uygulama katmanındaki tenant kontrollerinin arkasında ikinci güvenlik sınırıdır.
- Konaklama tarih aralıkları check-out günü hariç olacak şekilde `[check-in, check-out)` yorumlanır.
- Folyo hareketleri değiştirilemez; düzeltmeler ters kayıt veya iade olarak eklenir.
- Redis ilk MVP'nin doğruluk bağımlılığı değildir.
