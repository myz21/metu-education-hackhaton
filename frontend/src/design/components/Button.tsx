import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import styles from "./Button.module.css";

interface Common {
  variant?: "primary" | "tid" | "secondary" | "quiet";
  size?: "md" | "large";
  block?: boolean;
  children: ReactNode;
}

function classes({ variant = "primary", size = "md", block }: Common) {
  return [styles.button, styles[variant], size === "large" ? styles.large : "", block ? styles.block : ""].join(" ");
}

export function Button(props: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { variant, size, block, children, className, ...rest } = props;
  return (
    <button type="button" className={`${classes({ variant, size, block, children })} ${className ?? ""}`} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink(props: Common & { to: string; className?: string; state?: unknown }) {
  const { variant, size, block, children, to, className, state } = props;
  return (
    <Link to={to} state={state} className={`${classes({ variant, size, block, children })} ${className ?? ""}`}>
      {children}
    </Link>
  );
}
