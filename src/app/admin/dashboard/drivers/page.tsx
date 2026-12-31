import DashboardBreakdown from "@/components/admin/dashboard/DashboardBreakdown";
import { DashboardSection } from "@/types/reportingEnums";

export default function DashboardDriversPage() {
  return <DashboardBreakdown section={DashboardSection.Drivers} />;
}
