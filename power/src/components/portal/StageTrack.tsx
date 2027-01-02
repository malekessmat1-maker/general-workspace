import { STAGE_LABEL, type ProductionStage } from "@/lib/catalog";
import { stageLabel } from "@/lib/portal";

// Main path only; "revision requested" is shown as a loop marker rather than a forward step.
const PATH: ProductionStage[] = ["upload_received", "queued", "analyzing", "in_production", "quality_review", "approved", "delivered"];

export function StageTrack({ stage, compact }: { stage: string; compact?: boolean }) {
  const revision = stage === "revision_requested";
  const idx = revision ? PATH.indexOf("in_production") : PATH.indexOf(stage as ProductionStage);
  return (
    <div>
      <div className="flex items-center gap-1" aria-label={`Stage: ${stageLabel(stage)}`}>
        {PATH.map((s, i) => (
          <span
            key={s}
            title={STAGE_LABEL[s]}
            className={`h-1.5 flex-1 rounded-full transition-colors ${i < idx ? "bg-ink" : i === idx ? (revision ? "bg-crimson" : "bg-crimson") : "bg-mist"}`}
          />
        ))}
      </div>
      {!compact && (
        <p className="mt-2 text-[12px] text-stone">
          {revision ? <span className="font-medium text-crimson">Revision requested</span> : <span className="font-medium text-ink">{stageLabel(stage)}</span>}
          <span className="font-mono"> · step {Math.max(1, idx + 1)}/{PATH.length}</span>
        </p>
      )}
    </div>
  );
}
