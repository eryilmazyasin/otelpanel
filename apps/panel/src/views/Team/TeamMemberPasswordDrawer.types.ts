import type { PropertyMember } from "@otelpanel/contracts";

export type TeamMemberPasswordDrawerProps = {
  propertyId: string;
  member: PropertyMember;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};
