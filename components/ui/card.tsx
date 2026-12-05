import type { HTMLAttributes, ReactNode } from "react";

export function Card({ className = "", ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={`card ${className}`} {...rest} />;
}

export function CardHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="card-hd">
      <span className="card-t">{title}</span>
      {children ? <span className="ml-auto flex items-center gap-2">{children}</span> : null}
    </div>
  );
}
