import AdminTableContent from "@/components/admin/directory/AdminTableContent";
import { AdminTableType } from "@/types/admin";

export default function VehiclesPage() {
  return <AdminTableContent table={AdminTableType.Vehicles} />;
}
