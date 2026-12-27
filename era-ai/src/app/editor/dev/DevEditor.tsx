"use client";

import { ManualEditorFixture } from "@/components/editor/ManualEditor";
import { devFixtureSpec } from "@/lib/editor/dev-fixture";

export function DevEditor({ footage }: { footage: string | null }) {
  return <ManualEditorFixture spec={devFixtureSpec()} footage={footage} />;
}
