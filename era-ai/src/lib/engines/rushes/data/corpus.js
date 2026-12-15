// The editing corpus as the window and the tools read it (4.8): src/data/corpus_330.json, made safe on its way in
// (learn/corpus.js: nothing but numbers and words from fixed lists gets through). `npm run train:corpus` writes
// that file; building the app (node build.mjs, which `npm run dist` runs first) puts what it holds then into the
// app, so an installer built after a training run carries every edit that run saw.
import raw from './corpus_330.json' with { type: 'json' };
import { cleanCorpus, corpusStats } from '../learn/corpus.js';

export const CORPUS = cleanCorpus(raw);
export const CORPUS_STATS = corpusStats(CORPUS);
