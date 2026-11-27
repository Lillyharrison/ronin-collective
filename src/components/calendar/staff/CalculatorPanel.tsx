import type { RosterStats } from "./types";
import { formatLeaveDays } from "./leaveMath";

export function CalculatorPanel({
  personName,
  stats,
}: {
  personName: string;
  stats: RosterStats;
}) {
  const leaveRemaining = stats.leaveAllowance == null ? null : Math.max(0, stats.leaveAllowance - stats.leaveTakenYTD);
  const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
    <div className="flex-1 min-w-[120px] rounded-lg border border-border bg-card px-3 py-2">
      <p className="text-[0.5625rem] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
      <p className="text-sm font-bold text-foreground mt-0.5">{value}</p>
      {sub && <p className="text-[0.625rem] text-muted-foreground leading-tight">{sub}</p>}
    </div>
  );
  return (
    <div className="rounded-2xl border border-border bg-muted/10 px-3 py-2.5 mb-2">
      <p className="text-[0.625rem] uppercase tracking-widest text-muted-foreground font-semibold mb-2">
        {personName} · This month
      </p>
      <div className="flex flex-wrap gap-2">
        <Stat
          label="Days worked"
          value={`${stats.daysWorked} / ${stats.daysExpected ?? "not set"}`}
          sub={stats.daysExpected != null && stats.daysExpected > 0 ? `${Math.round((stats.daysWorked / stats.daysExpected) * 100)}%` : undefined}
        />
        <Stat
          label="Hours worked"
          value={`${stats.hoursWorked.toFixed(1)} / ${stats.hoursExpected != null ? stats.hoursExpected.toFixed(0) : "not set"}`}
        />
        <Stat
          label="Annual leave"
          value={leaveRemaining == null ? "not set" : `${formatLeaveDays(leaveRemaining)} left`}
          sub={stats.leaveAllowance == null ? `${formatLeaveDays(stats.leaveTakenYTD)} taken` : `${formatLeaveDays(stats.leaveTakenYTD)} taken of ${formatLeaveDays(stats.leaveAllowance)}`}
        />
      </div>
    </div>
  );
}
