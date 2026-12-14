/** Defense layers around identity, secrets, and data. */
export function SecurityDiagram({ title }: { title: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 720 300"
      className="h-auto w-full"
      role="img"
      aria-label={title}
    >
      {/* Outer shield ring */}
      <ellipse
        cx="360"
        cy="150"
        rx="300"
        ry="118"
        fill="var(--muted)"
        opacity="0.35"
      />
      <ellipse
        cx="360"
        cy="150"
        rx="220"
        ry="86"
        fill="var(--card)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      <ellipse
        cx="360"
        cy="150"
        rx="120"
        ry="48"
        fill="var(--muted)"
        opacity="0.55"
      />

      {/* Hub */}
      <circle cx="360" cy="150" r="34" fill="var(--card)" stroke="var(--foreground)" strokeWidth="1.5" />
      <path
        d="M360 132 v10 M348 148 h24 M352 158 h16"
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <text x="360" y="198" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--foreground)">
        kiki-api
      </text>

      {/* Surrounding controls */}
      {[
        { x: 96, y: 56, title: "Clerk sessions", body: "Bearer tokens · MFA optional" },
        { x: 456, y: 56, title: "OIDC deploys", body: "No long-lived GCP keys" },
        { x: 96, y: 196, title: "Secret Manager", body: "Values never in Terraform" },
        { x: 456, y: 196, title: "Private R2", body: "API-mediated object access" },
      ].map((card) => (
        <g key={card.title}>
          <rect
            x={card.x}
            y={card.y}
            width="168"
            height="56"
            rx="14"
            fill="var(--card)"
            stroke="var(--border)"
            strokeWidth="1.5"
          />
          <text x={card.x + 16} y={card.y + 24} fontSize="13" fontWeight="600" fill="var(--foreground)">
            {card.title}
          </text>
          <text x={card.x + 16} y={card.y + 42} fontSize="12" fill="var(--muted-foreground)">
            {card.body}
          </text>
        </g>
      ))}

      {/* Thin connectors toward hub */}
      <path d="M264 84 C300 84 320 120 336 136" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.25" opacity="0.7" />
      <path d="M456 84 C420 84 400 120 384 136" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.25" opacity="0.7" />
      <path d="M264 224 C300 224 320 180 336 164" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.25" opacity="0.7" />
      <path d="M456 224 C420 224 400 180 384 164" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.25" opacity="0.7" />

      <text x="360" y="286" textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">
        Separate staging &amp; production projects · signed webhooks · locked CORS
      </text>
    </svg>
  );
}
