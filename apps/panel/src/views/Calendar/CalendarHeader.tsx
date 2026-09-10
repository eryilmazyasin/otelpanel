import { CalendarRange, Plus } from "lucide-react";

import { PageHeader } from "../../components/layout/PageHeader.js";
import { Button } from "../../components/ui/Button.js";
import type { CalendarHeaderProps } from "./Calendar.types.js";

export function CalendarHeader({ onNew }: CalendarHeaderProps) {
  return <PageHeader className="mb-5" eyebrow="Ön büro" title="Takvim" description="Takvim, oda durumu ve günlük konaklama operasyonları" icon={<CalendarRange size={21} />} actions={<Button onClick={onNew}><Plus size={16} /> Yeni rezervasyon</Button>} />;
}
