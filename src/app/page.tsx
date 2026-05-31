import { redirect } from "next/navigation";

export default function Home() {
  // proxy(미들웨어)가 세션 유무에 따라 /login 또는 /dashboard로 보낸다.
  redirect("/dashboard");
}
