# OtelPanel Manuel Kabul Kontrol Listesi

Bu belge, OtelPanel'in manuel kabul ve regresyon testlerini takip etmek için kullanılan uygulama listesidir. İş kuralları, ayrıntılı test adımları ve beklenen sonuçlar için tek kaynak [`calisma-sistemi.md`](./calisma-sistemi.md) belgesidir. Buradaki bir maddeyi yalnızca ilgili senaryonun bütün adımları tamamlandığında işaretleyin.

## Test kaydı

| Bilgi | Değer |
| --- | --- |
| Sürüm / commit |  |
| Ortam |  |
| Test tarihi |  |
| Testi yapan |  |
| Kullanılan tesis |  |
| Genel sonuç |  |

## Test verisi hazırlığı

- [ ] Birbirinden ayrılabilen test odaları ve oda tipleri hazır.
- [ ] İşletme sahibi, yönetici, resepsiyon ve kat hizmetleri rolleri için test kullanıcıları hazır.
- [ ] Geçmiş, güncel ve gelecek tarihli senaryolarda kullanılabilecek rezervasyon verileri hazır.
- [ ] Çok odalı rezervasyon, dolu folyo ve farklı ödeme yöntemleri için test kayıtları hazır.
- [ ] Test sırasında değiştirilecek tesis ayarlarının önceki değerleri not edildi.

## Hızlı yüzey kontrolü

Geliştirme sırasında kısa kontrol için aşağıdaki kritik akışlar kullanılabilir. Bu bölüm tam regresyonun yerine geçmez.

- [ ] `CS-YET-004` — Kullanıcı adıyla giriş ve parola değiştirme
- [ ] `CS-RES-001` — Rezervasyon durum geçişleri
- [ ] `CS-RES-002` — Check-in tarihi ve kimlik koşulu
- [ ] `CS-RES-003` — Check-out sonuçları
- [ ] `CS-ODA-001` — Envanteri bloke eden rezervasyonlar
- [ ] `CS-FOL-001` — Folyo hareketleri ve kapanış
- [ ] `CS-KASA-001` — Günlük kasa özeti
- [ ] `CS-KAT-001` — Temizlik ve satış durumunun ayrılması
- [ ] `CS-KAT-002` — Aynı gün oda dönüşü önceliği

## Tam regresyon

### 1. Tesis, kullanıcı ve erişim

- [ ] `CS-TES-001` — İşletme günü kapanış saati
- [ ] `CS-YET-001` — Tesis kullanıcılarını görüntüleme
- [ ] `CS-YET-002` — Tesis kullanıcısı oluşturma
- [ ] `CS-YET-003` — Kullanıcı rolü ve tesis erişimi
- [ ] `CS-YET-004` — Kullanıcı adıyla giriş ve parola değiştirme
- [ ] `CS-YET-005` — Personel parolasını değiştirme

### 2. Oda envanteri ve kat hizmetleri

- [ ] `CS-ODA-004` — Odayı pasife alma
- [ ] `CS-ODA-005` — Tarih aralığında satış dışı oda
- [ ] `CS-KAT-001` — Temizlik ve satış durumunun ayrılması
- [ ] `CS-KAT-002` — Aynı gün oda dönüşü önceliği

### 3. Rezervasyon oluşturma ve müsaitlik

- [ ] `CS-ODA-001` — Envanteri bloke eden rezervasyonlar
- [ ] `CS-ODA-002` — Çok odalı rezervasyonda müsaitlik
- [ ] `CS-ODA-003` — Çok odalı rezervasyonun iptali
- [ ] `CS-RES-006` — Rezervasyon listesi ve arama
- [ ] `CS-RES-007` — Yaklaşan rezervasyon özeti
- [ ] `CS-RES-008` — Yaklaşan çıkış ve oda dönüşü özeti
- [ ] `CS-RES-009` — Operasyonel rezervasyon notları
- [ ] `CS-RES-010` — Günlük geliş ve çıkış listesi çıktısı

### 4. Giriş, konaklama ve çıkış operasyonu

- [ ] `CS-RES-001` — Rezervasyon durum geçişleri
- [ ] `CS-RES-002` — Check-in tarihi ve kimlik koşulu
- [ ] `CS-RES-003` — Check-out sonuçları
- [ ] `CS-RES-004` — Gelmedi işlemi
- [ ] `CS-RES-005` — Günlük operasyon özeti
- [ ] `CS-DUZ-001` — Düzenlenebilir rezervasyonlar
- [ ] `CS-DUZ-002` — Konaklama uzatma
- [ ] `CS-DUZ-003` — Konaklama sırasında oda değişikliği
- [ ] `CS-DUZ-004` — Konaklama süresini kısaltma
- [ ] `CS-DUZ-005` — Rezervasyon işlem geçmişi

### 5. Folyo ve kasa

- [ ] `CS-FOL-001` — Folyo hareketleri ve kapanış
- [ ] `CS-FOL-002` — Manuel ekstra ücret iptali
- [ ] `CS-FOL-003` — Yazdırılabilir hesap dökümü
- [ ] `CS-KASA-001` — Günlük kasa özeti

### 6. Misafir kayıtları ve denetim

- [ ] `CS-MUS-001` — Misafir arşivleme
- [ ] `CS-DEN-001` — Son tesis işlemlerini görüntüleme

### 7. Yönetim raporları

- [ ] `CS-RAP-001` — Yedi günlük beklenen doluluk
- [ ] `CS-RAP-002` — Açık bakiyeler

## Test sonucu

- [ ] Bütün senaryolar tamamlandı.
- [ ] Başarısız maddeler hata kaydına dönüştürüldü.
- [ ] Düzeltilen hataların ilgili senaryoları yeniden test edildi.
- [ ] Test sırasında doğrulanan davranış değişiklikleri `calisma-sistemi.md` belgesine işlendi.
- [ ] Kritik akışları engelleyen açık hata bulunmuyor.

## Hata kaydı şablonu

| Senaryo | Adım | Beklenen | Gerçekleşen | Önem | Yeniden test |
| --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |
