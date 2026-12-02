import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function PresentationTechnologyRail({ ro, children }: { ro: boolean; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);

  const move = (direction: -1 | 1) => {
    const lane = track.current;
    const card = lane?.firstElementChild;
    if (!lane || !card) return;
    const gap = parseFloat(getComputedStyle(lane).columnGap) || 0;
    lane.scrollBy({
      left: direction * (card.getBoundingClientRect().width + gap),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <div className="mt-6">
      <div className="presentation-technology-controls">
        <button type="button" aria-controls="presentation-technology-track" onClick={() => move(-1)}
          aria-label={ro ? "Tehnologia anterioară" : "Previous technology"}><ChevronLeft size={20} aria-hidden /></button>
        <button type="button" aria-controls="presentation-technology-track" onClick={() => move(1)}
          aria-label={ro ? "Tehnologia următoare" : "Next technology"}><ChevronRight size={20} aria-hidden /></button>
      </div>
      <div className="presentation-technology" id="presentation-technology-track" ref={track} tabIndex={0}
        role="region" aria-label={ro ? "Categorii de tehnologii" : "Technology categories"}>
        {children}
      </div>
    </div>
  );
}
