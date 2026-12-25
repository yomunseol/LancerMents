import { redirect } from "next/navigation";

// Legacy route: Timer now lives at /dashboard/timer.
export default function TimePage() {
  redirect("/dashboard/timer");
}
