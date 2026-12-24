import assert from "node:assert/strict";
import { test } from "node:test";
import { isArabic } from "../src/components/genesis/studio/language.ts";

test("the conversation is in the language somebody writes", () => {
  for (const said of ["خلي الكابشن دهبي", "غير العنوان إلى \"My first shop\"", "\"بداية\"", "كبر الـ captions"]) assert.equal(isArabic(said), true, said);
  for (const said of ["Make it fire", "change the title to \"أول محل\"", "end with the words «تابعوني»", "0:31", ""]) assert.equal(isArabic(said), false, said);
});
