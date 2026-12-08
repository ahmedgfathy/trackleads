import type { SVGProps } from "react";

type Variant = "horizontal" | "horizontal-white" | "icon" | "icon-white";

type LogoProps = {
  variant?: Variant;
  withDescriptor?: boolean;
  className?: string;
} & SVGProps<SVGSVGElement>;

/** The Track Leads symbol: a tracking path through connected nodes ending at a target. */
function Symbol({ light = false }: { light?: boolean }) {
  return (
    <g>
      <path
        d="M10 50 L26 36 L38 42 L54 20"
        stroke="url(#tl-grad)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="50" r="3.5" fill={light ? "#FFFFFF" : "#1D70D6"} />
      <circle cx="26" cy="36" r="3.5" fill="#45A5FF" />
      <circle cx="38" cy="42" r="3.5" fill="#45A5FF" />
      <circle cx="54" cy="20" r="9" stroke="#45A5FF" strokeWidth="4" fill="none" />
      <circle cx="54" cy="20" r="3.5" fill="#45A5FF" />
    </g>
  );
}

function Grads() {
  return (
    <defs>
      <linearGradient
        id="tl-grad"
        x1="10"
        y1="50"
        x2="54"
        y2="20"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#1D70D6" />
        <stop offset="1" stopColor="#45A5FF" />
      </linearGradient>
    </defs>
  );
}

export function Logo({
  variant = "horizontal",
  withDescriptor = true,
  className,
  ...props
}: LogoProps) {
  const light = variant === "horizontal-white" || variant === "icon-white";

  if (variant === "icon" || variant === "icon-white") {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        role="img"
        aria-label="Track Leads"
        {...props}
      >
        <Grads />
        <Symbol light={light} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 340 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Track Leads"
      {...props}
    >
      <Grads />
      <g transform="translate(8 18)">
        <Symbol light={light} />
      </g>
      <text
        x="88"
        y="53"
        fontFamily="Roboto, Arial, sans-serif"
        fontSize="36"
        fontWeight="700"
        fill={light ? "#FFFFFF" : "#101D35"}
      >
        Track
        <tspan fill="#45A5FF"> Leads</tspan>
      </text>
      {withDescriptor && (
        <text
          x="90"
          y="76"
          fontFamily="Roboto, Arial, sans-serif"
          fontSize="10"
          fontWeight="500"
          letterSpacing="3"
          fill={light ? "#FFFFFF" : "#5A6B85"}
          fillOpacity={light ? 0.7 : 1}
        >
          LEAD MANAGEMENT PLATFORM
        </text>
      )}
    </svg>
  );
}
