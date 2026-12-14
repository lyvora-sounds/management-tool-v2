/** Request path from the browser through Kikiboard's production stack. */
export function SystemMapDiagram({ title }: { title: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 320"
      className="h-auto w-full"
      role="img"
      aria-label={title}
    >
      <defs>
        <marker
          id="sysArrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8 5 L 0 8.5 Z" fill="var(--muted-foreground)" />
        </marker>
      </defs>

      {/* Soft stage bands */}
      <rect x="16" y="28" width="160" height="264" rx="20" fill="var(--muted)" opacity="0.45" />
      <rect x="196" y="28" width="160" height="264" rx="20" fill="var(--muted)" opacity="0.28" />
      <rect x="376" y="28" width="160" height="264" rx="20" fill="var(--muted)" opacity="0.45" />
      <rect x="556" y="28" width="148" height="264" rx="20" fill="var(--muted)" opacity="0.28" />

      <text x="96" y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.08em">
        EDGE
      </text>
      <text x="276" y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.08em">
        APP
      </text>
      <text x="456" y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.08em">
        API
      </text>
      <text x="630" y="52" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--muted-foreground)" letterSpacing="0.08em">
        DATA
      </text>

      {/* Browser */}
      <g>
        <rect x="40" y="88" width="112" height="64" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <circle cx="60" cy="108" r="4" fill="var(--muted-foreground)" opacity="0.45" />
        <circle cx="74" cy="108" r="4" fill="var(--muted-foreground)" opacity="0.45" />
        <circle cx="88" cy="108" r="4" fill="var(--muted-foreground)" opacity="0.45" />
        <rect x="56" y="120" width="80" height="18" rx="4" fill="var(--muted)" />
        <text x="96" y="172" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--foreground)">
          Browser
        </text>
      </g>

      {/* Clerk */}
      <g>
        <rect x="40" y="208" width="112" height="52" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <path
          d="M96 222 v8 M86 230 h20 M90 236 h12"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <text x="96" y="250" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
          Clerk
        </text>
      </g>

      {/* Vercel */}
      <g>
        <rect x="220" y="100" width="112" height="72" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <path d="M276 118 L296 154 H256 Z" fill="none" stroke="var(--foreground)" strokeWidth="1.5" strokeLinejoin="round" />
        <text x="276" y="192" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--foreground)">
          Vercel
        </text>
        <text x="276" y="208" textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">
          Next.js UI
        </text>
      </g>

      {/* Cloud Run */}
      <g>
        <rect x="400" y="100" width="112" height="72" rx="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <path
          d="M430 124 h52 M430 136 h52 M430 148 h36"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="486" cy="148" r="5" fill="none" stroke="var(--foreground)" strokeWidth="1.5" />
        <text x="456" y="192" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--foreground)">
          Cloud Run
        </text>
        <text x="456" y="208" textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">
          kiki-api
        </text>
      </g>

      {/* Data plane */}
      <g>
        <rect x="576" y="78" width="108" height="48" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <ellipse cx="630" cy="90" rx="22" ry="7" fill="none" stroke="var(--foreground)" strokeWidth="1.4" />
        <path d="M608 90 v16 c0 4 10 7 22 7 s22-3 22-7 v-16" fill="none" stroke="var(--foreground)" strokeWidth="1.4" />
        <text x="630" y="140" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
          Neon
        </text>
      </g>
      <g>
        <rect x="576" y="158" width="108" height="48" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <path
          d="M612 174 c8-10 28-10 36 0 c6 8 2 20-8 24 h-20 c-10-4-14-16-8-24 z"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <text x="630" y="220" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
          R2
        </text>
      </g>
      <g>
        <rect x="576" y="238" width="108" height="40" rx="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1.5" />
        <text x="630" y="262" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
          Resend
        </text>
      </g>

      {/* Connectors */}
      <path d="M152 120 H220" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.85" />
      <path d="M332 136 H400" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.85" />
      <path d="M512 124 H576" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.85" />
      <path d="M512 136 C540 136 540 182 576 182" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.85" />
      <path d="M512 148 C540 148 540 258 576 258" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.85" />
      <path d="M96 172 V208" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#sysArrow)" opacity="0.7" />
      <path d="M152 234 C190 234 190 160 220 152" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.25" strokeDasharray="4 4" opacity="0.7" />
    </svg>
  );
}
