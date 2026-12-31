import AdminTableContent from "@/components/admin/directory/AdminTableContent";
import { AdminTableType } from "@/types/admin";

export default function AdminsPage() {
  return <AdminTableContent table={AdminTableType.Admins} />;
}
