import { redirect } from "next/navigation";

/** Uploading footage lives on the Edit page. */
export default function UploadPage() {
  redirect("/edit");
}
