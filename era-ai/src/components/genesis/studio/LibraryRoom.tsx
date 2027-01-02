"use client";

import { Eyebrow } from "@/components/ui/Eyebrow";
import { MyMedia, useOwnMedia } from "./MyMedia";
import { useSay } from "./Room";

/** All of the customer's own photos and clips. */
export function LibraryRoom() {
  const L = useSay();
  const own = useOwnMedia();
  return (
    <div>
      <Eyebrow code="OWN">{L("Your photos and clips")}</Eyebrow>
      <h1 className="t-h1 mt-5">{L("Show the real thing.")}</h1>
      <p className="t-lead mt-5 max-w-2xl text-muted">
        {L("When you talk about your shop, your edit can show your shop. Add a picture, say what is in it, and Era shows it at the moment you mention it.")}
      </p>
      <div className="mt-10">
        {own.list === "off" ? <p className="text-muted">{L("Adding your own pictures is not switched on.")}</p> : <MyMedia own={own} />}
      </div>
      <p className="mt-8 max-w-prose text-sm text-muted">
        {L("Only you can see these. Where and with what a picture was taken is removed when you add it. If you remove one, finished edits that show it keep their copy.")}
      </p>
    </div>
  );
}
