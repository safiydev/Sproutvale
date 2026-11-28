import React from 'react';

interface TitleOverlayProps {
  onStart: () => void;
  onStartStudio: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart, onStartStudio }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-start pointer-events-auto">
      {/* Measured warm pastoral scrim on the left side — leaves 55%+ of live sunlit valley visible */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(32, 22, 14, 0.86) 0%, rgba(36, 25, 16, 0.68) 42%, rgba(36, 25, 16, 0.14) 76%, rgba(36, 25, 16, 0) 100%)',
        }}
      />

      <div className="relative z-10 max-w-xl px-10 md:px-16 py-12 flex flex-col items-start gap-7">
        {/* Bespoke inline SVG Title Lockup in Sprout Lands cozy wood & leaf palette */}
        <div className="flex flex-col items-start gap-3">
          <svg
            width="360"
            height="92"
            viewBox="0 0 360 92"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Sproutvale"
            className="max-w-full h-auto"
          >
            {/* Handcrafted sprout & cedar crest */}
            <rect x="4" y="16" width="54" height="54" rx="10" fill="#5B9349" stroke="#FBF3E2" strokeWidth="3" />
            <rect x="9" y="21" width="44" height="44" rx="6" fill="#447536" />
            {/* Pixel-inspired sprout leaves */}
            <path d="M31 54V36" stroke="#FBF3E2" strokeWidth="4" strokeLinecap="round" />
            <path d="M31 40C31 32 39 27 46 28C46 36 40 42 31 42Z" fill="#B5E584" />
            <path d="M31 44C31 37 24 32 17 33C17 40 23 46 31 46Z" fill="#8CD265" />
            <circle cx="31" cy="56" r="4" fill="#E4C38C" />

            {/* Wordmark */}
            <text
              x="74"
              y="55"
              fill="#FBF3E2"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="44"
              letterSpacing="-0.02em"
            >
              Sproutvale
            </text>
            <text
              x="76"
              y="76"
              fill="#E7CFA3"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="500"
              fontSize="13.5"
              letterSpacing="0.06em"
            >
              COZY LIVING VALLEY &amp; VISUAL WORLD ENGINE
            </text>
          </svg>

          <p className="text-[#f2e4cb] text-base leading-relaxed max-w-md font-normal">
            Explore a 96×72 sunlit valley filled with farmable plots, grazing animals, and autonomous AI-ready villagers — or open the World Studio to sculpt terrain, wire visual scripts, and edit lightweight JSON blueprints.
          </p>
        </div>

        {/* Clean unboxed valley highlights */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#dfc69c] font-medium">
          <span>8 Interconnected Districts</span>
          <span aria-hidden="true">·</span>
          <span>6 Autonomous NPCs</span>
          <span aria-hidden="true">·</span>
          <span>Event-Driven Dialogue &amp; LLM Hook</span>
          <span aria-hidden="true">·</span>
          <span>Visual Scripting</span>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onStart}
            className="wood-button-primary px-7 py-3 rounded-lg text-base font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d26a]"
          >
            Enter World
          </button>
          <button
            type="button"
            onClick={onStartStudio}
            className="wood-button px-5 py-3 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d26a]"
          >
            Open World Studio
          </button>
        </div>

        {/* Single flat control-hint line */}
        <p className="text-xs text-[#d6be96]/90 tracking-wide pt-2">
          WASD Move · E Interact · 1–6 Tools · Scroll Zoom · Tab World Studio · Esc Pause
        </p>
      </div>
    </div>
  );
};
