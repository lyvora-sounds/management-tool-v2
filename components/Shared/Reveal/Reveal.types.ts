export type RevealProps = {
  children: React.ReactNode;
  className?: string;
  /** Where it comes from: up from below (default), in from a side, or growing from slightly smaller. */
  position?: "bottom" | "right" | "left" | "scale";
  delay?: number;
};
