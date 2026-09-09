import { LogIn, LogOut } from "lucide-react";

import type { BookingOperation } from "@otelpanel/contracts";

export const bookingOperationKindInfo = {
  arrival_today: { label: "Bugün giriş", style: "bg-violet-50 text-violet-800", icon: LogIn },
  arrival_overdue: { label: "Gecikmiş giriş", style: "bg-orange-50 text-orange-800", icon: LogIn },
  departure_today: { label: "Bugün çıkış", style: "bg-teal-50 text-teal-800", icon: LogOut },
  departure_overdue: { label: "Gecikmiş çıkış", style: "bg-orange-100 text-orange-800", icon: LogOut },
} satisfies Record<BookingOperation["kind"], { label: string; style: string; icon: typeof LogIn }>;

export const formatBookingOperationDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("tr-TR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
