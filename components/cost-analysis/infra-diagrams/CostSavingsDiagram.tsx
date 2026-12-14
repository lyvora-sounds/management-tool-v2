/** How the stack stays cheap when traffic is quiet. */
export function CostSavingsDiagram({ title }: { title: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 260"
      className="h-auto w-full"
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id="costWave" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--muted-foreground)" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="var(--foreground)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--muted-foreground)" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* Idle vs busy comparison */}
      <rect x="24" y="24" width="320" height="212" rx="20" fill="var(--muted)" opacity="0.35" />
      <rect x="376" y="24" width="320" height="212" rx="20" fill="var(--muted)" opacity="0.55" />

      <text x="184" y="52" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.06em">
        QUIET HOURS
      </text>
      <text x="536" y="52" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.06em">
        BUSY HOURS
      </text>

      {/* Scale-to-zero meter */}
      <g>
        <rect x="56" y="76" width="256" height="56" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <circle cx="88" cy="104" r="14" fill="none" stroke="var(--foreground)" strokeWidth="1.5" />
        <text x="88" y="108" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--foreground)">
          0
        </text>
        <text x="118" y="100" fontSize="13" fontWeight="600" fill="var(--foreground)">
          Cloud Run scales to zero
        </text>
        <text x="118" y="118" fontSize="12" fill="var(--muted-foreground)">
          No idle API bill while the product sleeps
        </text>
      </g>

      <g>
        <rect x="56" y="148" width="256" height="56" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <path
          d="M78 176 h24 M90 164 v24"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text x="118" y="172" fontSize="13" fontWeight="600" fill="var(--foreground)">
          UI on Vercel, not Cloud Run
        </text>
        <text x="118" y="190" fontSize="12" fill="var(--muted-foreground)">
          Dropped a redundant frontend container
        </text>
      </g>

      {/* Busy side */}
      <g>
        <rect x="408" y="76" width="256" height="56" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <text x="428" y="100" fontSize="13" fontWeight="600" fill="var(--foreground)">
          Cap at 3 API instances
        </text>
        <text x="428" y="118" fontSize="12" fill="var(--muted-foreground)">
          Hard ceiling if traffic or a loop spikes
        </text>
        <g transform="translate(600 92)">
          <rect width="14" height="24" rx="3" fill="var(--foreground)" opacity="0.85" />
          <rect x="18" width="14" height="24" rx="3" fill="var(--foreground)" opacity="0.55" />
          <rect x="36" width="14" height="24" rx="3" fill="var(--foreground)" opacity="0.3" />
        </g>
      </g>

      <g>
        <rect x="408" y="148" width="256" height="56" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <text x="428" y="172" fontSize="13" fontWeight="600" fill="var(--foreground)">
          R2 with optional presigned URLs
        </text>
        <text x="428" y="190" fontSize="12" fill="var(--muted-foreground)">
          Skip proxy egress for file downloads
        </text>
      </g>

      {/* Decorative demand wave */}
      <path
        d="M56 230 C120 220 160 240 220 228 C280 216 300 236 336 230"
        fill="none"
        stroke="url(#costWave)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M408 230 C460 210 500 248 560 218 C600 200 640 236 664 226"
        fill="none"
        stroke="url(#costWave)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
