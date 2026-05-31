import { redirect } from "next/navigation";

/** /admin 진입 시 발신번호 처리 화면으로 보낸다. */
export default function AdminPage() {
  redirect("/admin/senders");
}
