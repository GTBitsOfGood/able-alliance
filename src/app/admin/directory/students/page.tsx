import AdminTableContent from "@/components/admin/directory/AdminTableContent";
import { AdminTableType } from "@/types/admin";

export default function StudentsPage() {
  return <AdminTableContent table={AdminTableType.Students} />;
}
