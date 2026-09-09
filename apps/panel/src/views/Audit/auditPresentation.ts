const actionLabels: Record<string, string> = {
  "booking.created": "Rezervasyon oluşturuldu",
  "booking.updated": "Rezervasyon güncellendi",
  "booking.checked_in": "Check-in yapıldı",
  "booking.checked_out": "Check-out yapıldı",
  "booking.cancelled": "Rezervasyon iptal edildi",
  "booking.no_show": "Rezervasyon gelmedi olarak işaretlendi",
  "booking.stay_extended": "Konaklama uzatıldı",
  "booking.stay_shortened": "Konaklama kısaltıldı",
  "booking.room_moved": "Oda değiştirildi",
  "booking_guest.identity_revealed": "Konaklayan kimlik bilgisi görüntülendi",
  "customer.created": "Misafir oluşturuldu",
  "customer.updated": "Misafir güncellendi",
  "customer.archived": "Misafir arşivlendi",
  "customer.restored": "Misafir arşivden çıkarıldı",
  "customer.identity_revealed": "Misafir kimlik bilgisi görüntülendi",
  "folio.extra_added": "Ekstra ücret eklendi",
  "folio.payment_added": "Tahsilat kaydedildi",
  "folio.refund_added": "Ödeme iadesi kaydedildi",
  "folio.entry_reversed": "Ekstra ücret iptal edildi",
  "room.updated": "Oda güncellendi",
  "room.activated": "Oda aktifleştirildi",
  "room.deactivated": "Oda pasife alındı",
  "room.out_of_service.created": "Oda satış dışına alındı",
  "room.out_of_service.cancelled": "Satış dışı dönemi iptal edildi",
  "room_type.updated": "Oda tipi güncellendi",
  "property.operations_updated": "İşletme günü ayarı değiştirildi",
  "property_member.created": "Tesis kullanıcısı oluşturuldu",
  "property_member.role_updated": "Kullanıcı rolü değiştirildi",
  "property_member.activated": "Kullanıcı erişimi aktifleştirildi",
  "property_member.deactivated": "Kullanıcı erişimi pasife alındı",
  "property_member.password_reset": "Personel parolası değiştirildi",
  "user.password_changed": "Kullanıcı kendi parolasını değiştirdi",
};

const entityLabels: Record<string, string> = {
  booking: "Rezervasyon",
  booking_guest: "Konaklayan",
  customer: "Misafir",
  folio: "Folyo",
  property: "Tesis",
  room: "Oda",
  room_type: "Oda tipi",
  user: "Kullanıcı",
};

export const getAuditActionLabel = (action: string) => actionLabels[action] ?? "Sistem işlemi";

export const getAuditEntityLabel = (entityType: string) => entityLabels[entityType] ?? "Kayıt";

export const formatAuditDateTime = (createdAt: string, timeZone: string) => new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
}).format(new Date(createdAt));
