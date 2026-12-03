"use client";

interface Props {
  isBn: boolean;
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  maxTo?: string;
  size?: "sm" | "md";
}

// The "from ... to ..." pair of native date inputs used wherever a date-range
// filter offers a custom/specific-date option alongside its preset pills —
// pulled out once this exact JSX started showing up in more than one place
// (admin Dashboard's filter, Analytics' Home Snapshot card) so both stay in
// sync instead of silently drifting apart.
export default function CustomDateRangeInputs({ isBn, from, to, onFromChange, onToChange, maxTo, size = "md" }: Props) {
  const inputClass =
    size === "sm"
      ? "px-2 py-1 rounded-lg border border-border text-xs bg-surface text-body focus:outline-none focus:border-amber-500"
      : "px-3 py-2 rounded-xl border border-border text-sm bg-surface text-body focus:outline-none focus:border-amber-500";

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="date"
        value={from}
        onChange={e => onFromChange(e.target.value)}
        max={to || undefined}
        className={inputClass}
      />
      <span className={size === "sm" ? "text-xs text-muted" : "text-sm text-muted"}>{isBn ? "থেকে" : "to"}</span>
      <input
        type="date"
        value={to}
        onChange={e => onToChange(e.target.value)}
        min={from || undefined}
        max={maxTo}
        className={inputClass}
      />
    </div>
  );
}
