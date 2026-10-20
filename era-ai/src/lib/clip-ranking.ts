/** Transparent heuristic clip discovery from timestamped transcription. Not predictive virality. */
export type SpeechSegment = { start: number; end: number; text: string };
export type RankedClip = { start: number; end: number; title: string; score: number; reasons: string[] };
const HOOK = /\b(?:how|why|stop|never|secret|mistake|before|instead|imagine|actually|here'?s|three|3|first|best|worst|avoid|problem)\b/i;
const PAYOFF = /\b(?:because|therefore|so|that'?s why|the result|in short|finally|means|turns out|here'?s how)\b/i;
const WORD = /[\p{L}\p{N}]+/gu;

/** Scores are useful editorial sorting signals, not measured platform performance. */
export function rankTranscriptClips(segments: SpeechSegment[], targetSeconds = 45, limit = 8): RankedClip[] {
  const valid = segments.filter(s => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start && s.text.trim()).sort((a,b)=>a.start-b.start);
  const options: RankedClip[] = [];
  for(let i=0;i<valid.length;i++) {
    let text = ""; let end = valid[i].start;
    for(let j=i;j<valid.length;j++){
      if(valid[j].start - end > 4 && j>i) break;
      end = valid[j].end;
      const duration=end-valid[i].start;
      if(duration>Math.min(90,targetSeconds*1.7)) break;
      text += (text?" ":"")+valid[j].text.trim();
      if(duration<Math.max(8,targetSeconds*.55)) continue;
      const words=text.match(WORD)?.length??0;
      const first = valid[i].text;
      const hooks=HOOK.test(first), payoff=PAYOFF.test(text);
      const pacing=words/Math.max(1,duration);
      const ideal=1-Math.min(1,Math.abs(duration-targetSeconds)/targetSeconds);
      const score=Math.max(0,Math.min(100,Math.round(35+ideal*27+(hooks?15:0)+(payoff?12:0)+(pacing>=1.7&&pacing<=3.9?11:0))));
      const reasons=[...(hooks?["Opens with a possible hook"]:[]),...(payoff?["Contains an explanation or payoff"]:[]),...(pacing>=1.7&&pacing<=3.9?["Sustained speaking pace"]:[]),...(ideal>.8?["Close to your target duration"]:[])];
      options.push({start:valid[i].start,end,title:text.slice(0,90)+(text.length>90?"…":""),score,reasons:reasons.length?reasons:["Self-contained duration candidate"]});
    }
  }
  const chosen:RankedClip[]=[];
  for(const c of options.sort((a,b)=>b.score-a.score||a.start-b.start)){
    if(chosen.some(x=>Math.max(0,Math.min(x.end,c.end)-Math.max(x.start,c.start))>.35*Math.min(c.end-c.start,x.end-x.start)))continue;
    chosen.push(c);if(chosen.length===limit)break;
  }
  return chosen;
}
