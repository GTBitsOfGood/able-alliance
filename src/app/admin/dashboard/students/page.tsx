import DashboardBreakdown from "@/components/admin/dashboard/DashboardBreakdown";
import { DashboardSection } from "@/types/reportingEnums";

export default function DashboardStudentsPage() {
  return <DashboardBreakdown section={DashboardSection.Students} />;
}
