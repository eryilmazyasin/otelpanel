import { LogIn, LogOut } from "lucide-react";

import type { BookingOperation } from "@otelpanel/contracts";

export const bookingOperationKindInfo = {
  arrival_today: { label: "Bugün giriş", style: "bg-amber-50 text-amber-800", icon: LogIn },
  arrival_overdue: { label: "Gecikmiş giriş", style: "bg-orange-50 text-orange-800", icon: LogIn },
  departure_today: { label: "Bugün çıkış", style: "bg-sky-50 text-sky-800", icon: LogOut },
  departure_overdue: { label: "Gecikmiş çıkış", style: "bg-rose-50 text-rose-800", icon: LogOut },
} satisfies Record<BookingOperation["kind"], { label: string; style: string; icon: typeof LogIn }>;

export const formatBookingOperationDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
