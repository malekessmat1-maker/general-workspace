// Prints the computed timeline (src/timeline.ts, transpiled) as JSON. Used by tooling (srt, stills, reports).
import fs from 'node:fs'; import path from 'node:path'; import ts from 'typescript';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'src/timeline.ts'), 'utf8').replace(/import voMap[^\n]*\n/, '');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const vo = JSON.parse(fs.readFileSync(path.join(root, 'src/data/vo-map.json'), 'utf8'));
const exp = {}; new Function('exports', 'voMap', js)(exp, vo);
console.log(JSON.stringify(exp.TIMELINE));
