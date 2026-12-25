import { redirect } from "next/navigation";

// Legacy route: Spreadsheet is retired; send it to the dashboard.
export default function SpreadsheetPage() {
  redirect("/dashboard");
}
