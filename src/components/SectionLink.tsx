import { useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

/**
 * A link to a section of the overview.
 *
 * HashRouter owns the hash, so a plain `#section` would be parsed as a route
 * and redirected. This navigates to the overview first when the visitor is on a
 * live page, then scrolls to the element.
 */
export function SectionLink({
  id,
  className,
  children,
  ariaLabel,
}: {
  id: string;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const navigate = useNavigate();

  const go = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    const onOverview = !window.location.hash.startsWith("#/live");
    if (onOverview) {
      scroll();
      return;
    }
    navigate("/");
    window.setTimeout(scroll, 80);
  };

  return (
    <a className={className} href={`#/${id}`} aria-label={ariaLabel} onClick={go}>
      {children}
    </a>
  );
}
