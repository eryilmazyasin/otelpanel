"use client";

import { useState, type FormEvent } from "react";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || (process.env.NODE_ENV === "development" ? "http://localhost:3000/v1" : "");

export function DemoForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = {
      contactName: String(values.get("contactName") ?? "").trim(),
      hotelName: String(values.get("hotelName") ?? "").trim(),
      email: String(values.get("email") ?? "").trim(),
      phone: String(values.get("phone") ?? "").trim(),
      roomCount: values.get("roomCount") ? Number(values.get("roomCount")) : null,
      message: String(values.get("message") ?? "").trim(),
      website: String(values.get("website") ?? ""),
      contactConsent: values.get("contactConsent") === "on",
    };

    setIsSubmitting(true);
    setFeedback("");
    try {
      const response = await fetch(`${apiBaseUrl}/demo-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Demo talebi şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.");
      form.reset();
      setIsSuccess(true);
      setFeedback("Talebiniz kaydedildi. Sizinle iletişime geçeceğiz.");
    } catch (error) {
      setIsSuccess(false);
      setFeedback(error instanceof Error ? error.message : "Demo talebi gönderilemedi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return <form className="demo-form" onSubmit={handleSubmit}>
    <div className="demo-form-heading"><strong>Demo talebi</strong><span>Kısa form · geri dönüş için</span></div>
    <div className="demo-form-row"><label>Adınız soyadınız <span>*</span><input name="contactName" autoComplete="name" minLength={2} maxLength={120} required placeholder="Adınız soyadınız" /></label><label>Otel adı <span>*</span><input name="hotelName" autoComplete="organization" minLength={2} maxLength={200} required placeholder="Otelinizin adı" /></label></div>
    <div className="demo-form-row"><label>E-posta <span>*</span><input name="email" type="email" autoComplete="email" maxLength={320} required placeholder="ornek@otel.com" /></label><label>Telefon <small>(isteğe bağlı)</small><input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="Telefon numaranız" /></label></div>
    <div className="demo-form-row"><label>Oda sayısı <small>(isteğe bağlı)</small><input name="roomCount" type="number" min={1} max={500} placeholder="Örn. 60" /></label><label>Notunuz <small>(isteğe bağlı)</small><textarea name="message" rows={2} maxLength={1000} placeholder="Kısaca ihtiyacınız" /></label></div>
    <div className="demo-honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <label className="demo-consent"><input name="contactConsent" type="checkbox" required /><span>Demo talebim hakkında benimle iletişime geçilmesini istiyorum.</span></label>
    <button className="button button-light demo-submit" type="submit" disabled={isSubmitting || !apiBaseUrl}>{isSubmitting ? "Gönderiliyor…" : "Demo talebi gönder"}<span aria-hidden="true">↗</span></button>
    {!apiBaseUrl && <p className="demo-form-notice">Form yayın öncesinde API adresi tanımlandığında açılacak.</p>}
    {feedback && <p className={`demo-feedback${isSuccess ? " is-success" : ""}`} role="status" aria-live="polite">{feedback}</p>}
    <small>Bilgileriniz yalnız demo talebiniz için saklanır; otomatik kayıt veya ödeme adımı yok.</small>
  </form>;
}
