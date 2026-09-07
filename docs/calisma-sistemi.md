# OtelPanel Çalışma Sistemi

Bu belge OtelPanel'in doğrulanmış iş kurallarını ve bu kurallara ait manuel test senaryolarını kaydeder. Yalnızca mevcut uygulama kodunda karşılığı bulunan veya çalışan sistem üzerinde doğrulanan davranışlar bu belgeye eklenir.

## Belgeyi güncelleme kuralı

- Her davranış benzersiz bir senaryo koduyla kaydedilir.
- Planlanan özellikler, mevcut sistem davranışı gibi yazılmaz.
- Bir iş kuralı değiştirildiğinde ilgili manuel test de aynı değişiklik içinde güncellenir.
- Manuel testte kullanılacak kişi, oda ve tarih değerleri örnektir; önemli olan koşul ve beklenen sonuçtur.

## Rezervasyon durumları

Sistemdeki rezervasyon durumları şunlardır:

- `confirmed`: Onaylandı
- `checked_in`: Konaklıyor
- `checked_out`: Çıkış yaptı
- `cancelled`: İptal
- `no_show`: Gelmedi

### CS-RES-001 — Rezervasyon durum geçişleri

Mevcut davranış:

- Onaylanmış rezervasyon panelden check-in yapılabilir veya iptal edilebilir.
- Backend iş akışı onaylanmış rezervasyonun `no_show` durumuna geçirilmesini destekler; panelde bu işlem için henüz bir buton bulunmaz.
- Check-in yapılmış rezervasyon yalnızca check-out yapılabilir.
- Çıkış yapılmış, iptal edilmiş veya gelmedi olarak işaretlenmiş rezervasyonlar son durumdadır; başka bir duruma geçirilemez.

Manuel test:

1. Onaylanmış bir rezervasyon oluşturun.
2. Rezervasyon üzerinde check-in ve iptal işlemlerinin sunulduğunu kontrol edin.
3. Check-in yaptıktan sonra rezervasyonun iptal edilemediğini ve yalnızca check-out yapılabildiğini kontrol edin.
4. Son durumdaki bir rezervasyonda yeni durum işlemi yapılamadığını kontrol edin.

Beklenen sonuç: Yalnızca yukarıdaki geçişlere izin verilir.

### CS-RES-002 — Check-in tarihi ve kimlik koşulu

Mevcut davranış:

- Rezervasyonun planlanan giriş tarihinden önce check-in yapılamaz.
- Check-in için rezervasyondaki bütün konaklayanların kimlik veya pasaport numarası kayıtlı olmalıdır.
- Giriş tarihi bugün olan onaylı rezervasyon takvimde “Bugün giriş” uyarısı alır.
- Giriş tarihi geçmiş fakat hâlâ onaylı olan rezervasyon “Gecikmiş giriş” uyarısı alır.

Manuel test:

1. Gelecek tarihli bir rezervasyonda check-in yapmayı deneyin.
2. Bugün girişli rezervasyondaki bir konaklayanın kimlik bilgisini boş bırakıp check-in yapmayı deneyin.
3. Bütün kimlik bilgilerini tamamlayıp tekrar check-in yapın.

Beklenen sonuç: İlk iki işlem engellenir; tarih ve kimlik koşulları sağlandığında check-in başarılı olur.

### CS-RES-003 — Check-out sonuçları

Mevcut davranış:

- Check-in yapılmış rezervasyonda planlanan çıkış tarihinden önce de check-out yapılabilir.
- Erken check-out sırasında kullanıcıdan onay istenir.
- Check-out sonrasında rezervasyona bağlı odalar `dirty` durumuna geçirilir.
- Rezervasyonun folyosu kapatılır ve kapalı folyoya yeni finansal hareket eklenemez.

Manuel test:

1. Çıkış tarihi gelecekte olan, check-in yapılmış bir rezervasyonda check-out seçin.
2. Erken çıkış uyarısını onaylayın.
3. Rezervasyon durumunu, oda temizlik durumunu ve folyo durumunu kontrol edin.

Beklenen sonuç: Rezervasyon “Çıkış yaptı”, oda “Kirli” ve folyo kapalı olur.

## Oda müsaitliği ve çok odalı rezervasyonlar

### CS-ODA-001 — Envanteri bloke eden rezervasyonlar

Mevcut davranış:

- Yalnızca `confirmed` ve `checked_in` durumundaki oda tahsisleri müsaitliği bloke eder.
- `cancelled`, `no_show` ve `checked_out` durumundaki kayıtlar geçmiş ve operasyon kaydı olarak saklanır, fakat odayı bloke etmez.
- Satış dışı bırakılmış oda tarih aralıkları rezervasyon oluşturmayı engeller.
- Tarih aralıkları check-out günü hariç `[check-in, check-out)` olarak değerlendirilir. Bir rezervasyonun check-out günü başka bir rezervasyonun check-in günü olabilir.

Manuel test:

1. Bir oda için belirli bir tarih aralığında onaylı rezervasyon oluşturun.
2. Aynı oda ve kesişen tarihler için ikinci rezervasyonu deneyin.
3. İlk rezervasyonu iptal edip ikinci rezervasyonu tekrar deneyin.
4. İlk rezervasyonun check-out gününü ikinci rezervasyonun check-in günü yaparak ardışık rezervasyon oluşturun.

Beklenen sonuç: İkinci adım engellenir; iptalden sonraki ve sınırları kesişmeyen ardışık rezervasyonlar başarılı olur.

### CS-ODA-002 — Çok odalı rezervasyonda müsaitlik

Mevcut davranış:

- Bir rezervasyona birden fazla oda eklenebilir.
- Seçilen odalardan biri bile ilgili tarih aralığında müsait değilse rezervasyonun tamamı oluşturulmaz.
- Hata mesajı müsait olmayan oda veya odaların adını bildirir.
- Konaklayanlar yalnızca rezervasyona eklenmiş odalardan birine atanabilir.
- Odanın yetişkin ve çocuk kapasitesi aşılamaz.

Manuel test:

1. Aynı rezervasyona biri boş, biri dolu iki oda ekleyin.
2. Rezervasyonu kaydetmeyi deneyin.
3. Hata mesajındaki oda adını ve rezervasyonun hiç oluşturulmadığını kontrol edin.
4. Dolu odayı çıkarıp yeniden kaydedin.

Beklenen sonuç: İlk kayıt atomik olarak reddedilir ve dolu oda belirtilir; yalnızca müsait oda seçildiğinde kayıt tamamlanır.

### CS-ODA-003 — Çok odalı rezervasyonun iptali

Mevcut davranış:

- İptal işlemi oda tahsisi üzerinde değil, rezervasyonun tamamı üzerinde çalışır.
- Bir rezervasyonda üç oda varsa takvimde hangi oda kartından rezervasyon açılırsa açılsın “İptal et” işlemi üç odanın tamamını iptal eder ve serbest bırakır.
- İptal onayı, etkilenecek oda sayısını ve oda adlarını işlem tamamlanmadan önce açıkça gösterir.
- İptal nedeni zorunludur. İsteğe bağlı olarak en fazla 500 karakterlik iptal açıklaması girilebilir.
- İptal nedeni, açıklaması, işlem zamanı ve işlemi yapan kullanıcı rezervasyonda saklanır. Neden, açıklama ve zaman iptal edilmiş rezervasyonun detayında gösterilir.
- Takvim, aynı iptal rezervasyonunun her oda tahsisini ilgili oda satırında iptal rengiyle göstermeye devam eder.
- Tek bir odayı rezervasyondan iptal etme şeklinde ayrı bir kısmi iptal işlemi mevcut değildir.

Manuel test:

1. Bir ana misafire üç oda tahsis edilen rezervasyon oluşturun.
2. Takvimde odalardan herhangi birindeki kartı açıp “İptal et” işlemini başlatın.
3. Onay ekranında üç odanın adının gösterildiğini ve neden seçilmeden iptal butonunun etkinleşmediğini kontrol edin.
4. Bir neden ve açıklama girerek rezervasyonu iptal edin.
5. Rezervasyon detayındaki iptal bilgilerini, üç oda satırındaki kartların durumunu ve aynı tarihlerdeki müsaitliği kontrol edin.

Beklenen sonuç: Kapsam onay ekranında doğru gösterilir; neden olmadan işlem yapılamaz; iptal bilgileri rezervasyonda görünür; üç kart da iptal renginde görünür ve üç oda da yeni rezervasyon için müsait olur.

### CS-ODA-004 — Odayı pasife alma

Mevcut davranış:

- Onaylanmış veya check-in yapılmış rezervasyonu bulunan oda pasife alınamaz.
- Pasif oda yeni rezervasyonda seçilemez ve müsait oda listesine girmez.

Manuel test:

1. Aktif rezervasyonu bulunan bir odayı pasife almaya çalışın.
2. Rezervasyonu iptal ettikten veya tamamladıktan sonra odayı yeniden pasife almayı deneyin.

Beklenen sonuç: İlk işlem engellenir; aktif rezervasyon kalmadığında oda pasife alınabilir.

## Rezervasyon düzenleme

### CS-DUZ-001 — Düzenlenebilir rezervasyonlar

Mevcut davranış:

- Onaylanmış rezervasyonda misafir, not, oda, tarih ve fiyat bilgileri düzenlenebilir.
- Check-in yapılmış rezervasyonda misafir bilgileri ve resepsiyon notu düzenlenebilir.
- Check-in sonrasında oda ve konaklama tarihleri rezervasyon ekranından değiştirilemez.
- İptal edilmiş, gelmedi veya çıkış yaptı durumundaki rezervasyonlar düzenlenemez.

Manuel test:

1. Onaylanmış rezervasyonun not, konaklayan, oda ve tarih bilgilerini düzenleyin.
2. Check-in yaptıktan sonra düzenleme ekranında oda ve tarih alanlarının sunulmadığını; misafir ve not alanlarının kaydedilebildiğini kontrol edin.
3. Check-out veya iptal sonrasında düzenleme işleminin sunulmadığını kontrol edin.

Beklenen sonuç: Onaylı rezervasyonun bütün düzenlenebilir alanları değiştirilebilir; check-in sonrasında yalnızca misafir ve not bilgileri değiştirilebilir; son durumlardan sonra düzenleme yapılamaz.

## Müşteri kayıtları

### CS-MUS-001 — Müşteri arşivleme

Mevcut davranış:

- Müşteri arşivleme ve geri yükleme işlemlerini yalnızca tesis sahibi rolü yapabilir.
- Aktif veya yaklaşan rezervasyonu bulunan müşteri arşivlenemez.
- Arşivlenmiş müşteri düzenlenemez ve arşivlenmiş müşteriyle yeni rezervasyon oluşturulamaz.
- Arşivlenmiş müşteri geri yüklenebilir.

Manuel test:

1. Yaklaşan rezervasyonu bulunan müşteriyi arşivlemeyi deneyin.
2. Aktif rezervasyonu kalmayan müşteriyi arşivleyin.
3. Arşivlenmiş müşteriyi düzenlemeyi ve rezervasyona eklemeyi deneyin.
4. Müşteriyi geri yükleyip işlemleri tekrar deneyin.

Beklenen sonuç: Aktif/gelecek rezervasyon varken arşivleme; arşivliyken düzenleme ve rezervasyona ekleme engellenir. Geri yüklemeden sonra müşteri yeniden kullanılabilir.

## Folyo ve finansal hareketler

### CS-FOL-001 — Folyo hareketleri ve kapanış

Mevcut davranış:

- Rezervasyon oluşturulurken rezervasyona bağlı bir folyo oluşturulur.
- Oda ücretleri folyo hareketi olarak kaydedilir.
- Finansal hareketler doğrudan değiştirilmez; düzeltmeler ters kayıt veya iade hareketiyle yapılır.
- Check-out folyonun kapanmasına neden olur.
- Kapalı folyoya ek ücret, ödeme veya iade hareketi eklenemez.

Manuel test:

1. Ücretli bir rezervasyon oluşturup folyosundaki oda ücretini kontrol edin.
2. Folyoya ek ücret ve ödeme ekleyin.
3. Rezervasyona check-out yapın.
4. Kapalı folyoya yeni hareket eklemeyi deneyin.

Beklenen sonuç: Hareketler bakiyeye doğru işaretle yansır; check-out sonrasında folyo kapanır ve yeni hareket reddedilir.
