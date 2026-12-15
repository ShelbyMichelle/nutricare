import { redirect } from "next/navigation";

/** Food composition practice was removed; keep the route for old bookmarks. */
export default function Page() {
  redirect("/learning");
}
