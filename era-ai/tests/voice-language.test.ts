import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLanguage, mentionsVoiceover } from "../src/lib/voice/language.ts";

test("voiceover scripts are read by the engine for their language", () => {
  assert.equal(detectLanguage("This is how your next video sounds. Clear, natural, and ready in seconds."), "en");
  assert.equal(detectLanguage("Así es como suena tu próximo video. Claro, natural y listo en segundos."), "es");
  assert.equal(detectLanguage("Voici comment votre prochaine vidéo sonne. Claire, naturelle et prête en quelques secondes."), "fr");
  assert.equal(detectLanguage("So klingt dein nächstes Video. Klar, natürlich und in Sekunden fertig."), "de");
  assert.equal(detectLanguage("É assim que o seu próximo vídeo vai soar. Claro, natural e pronto em segundos, não é?"), "pt");
  assert.equal(detectLanguage("هكذا سيبدو الفيديو القادم."), "ar");
  assert.equal(detectLanguage("これがあなたの次の動画の音です。"), "ja");
  assert.equal(detectLanguage("Вот как звучит ваше следующее видео."), "ru");
  assert.equal(detectLanguage(""), "en");
  assert.equal(detectLanguage("Golden hour hits different."), "en");
});

test("a chat prompt asking for a voiceover warms the speech worker", () => {
  assert.ok(mentionsVoiceover("add a voiceover in Spanish"));
  assert.ok(mentionsVoiceover("narrate this with a deep voice"));
  assert.ok(!mentionsVoiceover("make it punchy with captions"));
});
