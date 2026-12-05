import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "default" | "ink" | "red" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  active?: boolean;
}

/** 28px console button. `ink` is the one primary per view; `icon` needs an aria-label. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "default", active, className = "", type = "button", ...rest },
  ref,
) {
  const v = variant === "ink" ? "btn-ink" : variant === "red" ? "btn-red" : variant === "icon" ? "btn-icon" : "";
  return <button ref={ref} type={type} className={`btn ${v} ${active ? "is-on" : ""} ${className}`} {...rest} />;
});

/** Square ghost button for row menus and close actions. */
export function MoreButton({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { "aria-label": string }) {
  return <button type="button" className={`more ${className}`} {...rest} />;
}
