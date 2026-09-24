import { CalendarRange, Plus } from "lucide-react";

import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import type { CalendarHeaderProps } from "./Calendar.types.js";

export function CalendarHeader({ onNew, newReservationDisabled }: CalendarHeaderProps) {
  return <PageHeader className="mb-5" title="Takvim" description="Takvim, oda durumu ve günlük konaklama operasyonları" icon={<CalendarRange size={21} />} actions={<Button onClick={onNew} disabled={newReservationDisabled}><Plus size={16} /> Yeni rezervasyon</Button>} />;
}
