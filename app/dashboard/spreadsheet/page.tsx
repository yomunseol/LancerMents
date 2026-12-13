import { redirect } from "next/navigation";

// Legacy route: Spreadsheet was rebranded to Organizer.
export default function SpreadsheetPage() {
  redirect("/dashboard/organizer");
}
