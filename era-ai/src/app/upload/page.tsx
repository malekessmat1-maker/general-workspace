import { redirect } from "next/navigation";

/** Uploading now lives in the composer's "Edit my footage" mode. */
export default function UploadPage() {
  redirect("/create?mode=edit");
}
