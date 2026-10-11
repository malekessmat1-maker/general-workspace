import type { Metadata } from "next";
import { UploadStudio } from "@/components/upload/UploadStudio";
import { Eyebrow } from "@/components/ui/Eyebrow";

export const metadata: Metadata = {
  title: "Upload footage",
  description: "Drag and drop your raw clips — MP4, MOV, WebM or MKV. Your saved style brief is attached automatically.",
  alternates: { canonical: "/upload" },
};

export default function UploadPage() {
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <header className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow code="03">Upload</Eyebrow>
          <h1 className="t-h1 mt-5">Drop your footage. We’ll take it from here.</h1>
        </div>
        <p className="t-lead lg:col-span-5">
          Upload raw clips at the best quality you have. Files go straight to secure storage, and your style brief travels with
          them.
        </p>
      </header>
      <UploadStudio />
    </div>
  );
}
