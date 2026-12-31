import AdminTableContent from "@/components/admin/directory/AdminTableContent";
import { AdminTableType } from "@/types/admin";

export default function LocationsPage() {
  return <AdminTableContent table={AdminTableType.Locations} />;
}
