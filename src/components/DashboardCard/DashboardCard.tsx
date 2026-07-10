import type { ReactNode } from "react";

type DashboardCardProps = {
  label: string;
  value: string;
  detail?: string;
  children?: ReactNode;
};

export function DashboardCard({ children, detail, label, value }: DashboardCardProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-lg font-semibold text-white">{value}</p>
      {detail ? <p className="mt-2 text-sm text-slate-500">{detail}</p> : null}
      {children}
    </section>
  );
}
