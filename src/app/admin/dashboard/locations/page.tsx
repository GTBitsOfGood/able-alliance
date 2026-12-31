import DashboardBreakdown from "@/components/admin/dashboard/DashboardBreakdown";
import { DashboardSection } from "@/types/reportingEnums";

export default function DashboardLocationsPage() {
  return <DashboardBreakdown section={DashboardSection.Locations} />;
}
