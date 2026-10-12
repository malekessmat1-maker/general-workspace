import { CaptionMotionDemo } from "@/components/demo/CaptionMotionDemo";
import { SectionHeader } from "@/components/ui/SectionHeader";

export function DemoSection() {
  return (
    <section id="demo" aria-labelledby="demo-title" className="stage-dark section-y scroll-mt-16 bg-bg text-ink">
      <div className="container-era">
        <SectionHeader
          id="demo-title"
          code="03"
          eyebrow="Try it"
          title={
            <>
              Change the captions. <em className="italic text-champagne">Stack the motion.</em>
            </>
          }
          lead="One podcast clip, re-styled live. Switch caption styles and animations, turn motion types on and off, and watch the edit plan follow the video frame by frame."
        />
        <div className="mt-14">
          <CaptionMotionDemo />
        </div>
      </div>
    </section>
  );
}
