import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const ACCENTS = {
  indigo: "grad-indigo",
  emerald: "grad-emerald",
  sky: "grad-sky",
  fuchsia: "grad-fuchsia",
  amber: "grad-amber",
  violet: "grad-violet",
} as const;

type PageHeroProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: keyof typeof ACCENTS;
  children?: ReactNode;
};

/** Gradient banner shown at the top of every page. */
export default function PageHero({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  accent = "indigo",
  children,
}: PageHeroProps) {
  return <section className={"fp-page-heading fp-heading-"+accent}>
    <div className="fp-heading-content"><span className="fp-heading-icon"><Icon size={26}/></span><div><span className="fp-overline">{eyebrow}</span><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div></div>
    {children&&<div className="fp-heading-actions">{children}</div>}
  </section>;
}

export const heroPrimary="fp-action";
export const heroSecondary="fp-action fp-action-secondary";
