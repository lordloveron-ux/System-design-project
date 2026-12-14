import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AuthPortal from "@/components/AuthPortal";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }
  return <AuthPortal />;
}
