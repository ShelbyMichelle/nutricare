import { redirect } from "next/navigation";

/** OfficialCare is free (see src/lib/free.ts): plans and payments are switched off, so this page opens Support OfficialCare. */
export default function Page() {
  redirect("/support");
}
