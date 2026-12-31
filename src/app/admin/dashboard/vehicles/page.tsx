import DashboardBreakdown from "@/components/admin/dashboard/DashboardBreakdown";
import { DashboardSection } from "@/types/reportingEnums";

export default function DashboardVehiclesPage() {
  return <DashboardBreakdown section={DashboardSection.Vehicles} />;
}
