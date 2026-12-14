/** Latency-minded choices across edge, API, and data. */
export function PerformanceDiagram({ title }: { title: string }) {
  const steps = [
    { x: 40, label: "CDN edge", caption: "UI close to users" },
    { x: 210, label: "Warm API", caption: "CPU kept for background" },
    { x: 380, label: "Pooled DB", caption: "Neon pooler for requests" },
    { x: 550, label: "Direct files", caption: "Presigned R2 when enabled" },
  ] as const;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 220"
      className="h-auto w-full"
      role="img"
      aria-label={title}
    >
      <defs>
        <marker
          id="perfArrow"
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

      {/* Gold-ish rail using muted foreground for theme safety */}
      <line
        x1="88"
        y1="88"
        x2="632"
        y2="88"
        stroke="var(--border)"
        strokeWidth="2"
      />

      {steps.map((step, index) => (
        <g key={step.label}>
          <rect
            x={step.x}
            y="48"
            width="128"
            height="80"
            rx="16"
            fill="var(--card)"
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          <circle
            cx={step.x + 64}
            cy="88"
            r="18"
            fill="var(--muted)"
            stroke="var(--foreground)"
            strokeWidth="1.5"
          />
          <text
            x={step.x + 64}
            y="93"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="var(--foreground)"
            fontFamily="ui-monospace, monospace"
          >
            {String(index + 1).padStart(2, "0")}
          </text>
          <text
            x={step.x + 64}
            y="150"
            textAnchor="middle"
            fontSize="13"
            fontWeight="600"
            fill="var(--foreground)"
          >
            {step.label}
          </text>
          <text
            x={step.x + 64}
            y="168"
            textAnchor="middle"
            fontSize="12"
            fill="var(--muted-foreground)"
          >
            {step.caption}
          </text>
          {index < steps.length - 1 ? (
            <path
              d={`M${step.x + 128} 88 H${steps[index + 1]!.x}`}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth="1.5"
              markerEnd="url(#perfArrow)"
              opacity="0.75"
            />
          ) : null}
        </g>
      ))}

      <text x="360" y="204" textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">
        Concurrency capped · max 3 API instances · UI at the edge
      </text>
    </svg>
  );
}
