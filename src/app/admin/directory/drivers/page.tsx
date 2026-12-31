import AdminTableContent from "@/components/admin/directory/AdminTableContent";
import { AdminTableType } from "@/types/admin";

export default function DriversPage() {
  return <AdminTableContent table={AdminTableType.Drivers} />;
}
