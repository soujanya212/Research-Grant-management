// /admin → permanent redirect to /audit
// This route is preserved for backward compatibility with any external links.
import { redirect } from "next/navigation";

export default function AdminPage() {
  redirect("/audit");
}
