import type { HTMLAttributes, TableHTMLAttributes } from "react";

/** Dense mono-header table used by Cases and API keys. */
export function Table({ className = "", ...rest }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={`t ${className}`} {...rest} />;
}

/** Bordered operator table used by Subjects and Check-backs. */
export function OpTable({ className = "", children, ...rest }: TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="tbwrap">
      <table className={`tb ${className}`} {...rest}>
        {children}
      </table>
    </div>
  );
}

/** A clickable row that opens a slide-over. Enter and Space open it too. */
export function LinkRow({ onOpen, className = "", ...rest }: HTMLAttributes<HTMLTableRowElement> & { onOpen: () => void }) {
  return (
    <tr
      tabIndex={0}
      className={`is-link ${className}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      {...rest}
    />
  );
}
