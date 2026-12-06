import { Calendar } from "lucide-react";
import type { DatePreset } from "../types";

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "Last 7 Days" },
  { id: "last_30_days", label: "Last 30 Days" },
  { id: "current_month", label: "Current Month" },
  { id: "previous_month", label: "Previous Month" },
  { id: "custom", label: "Custom Range" },
];

interface Props {
  preset: DatePreset;
  startDate: string;
  endDate: string;
  onPresetChange: (preset: DatePreset) => void;
  onCustomChange: (start: string, end: string) => void;
}

export function DateFilterBar({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onCustomChange,
}: Props) {
  return (
    <div className="date-bar">
      <div className="chip-row">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`chip ${preset === p.id ? "active" : ""}`}
            onClick={() => onPresetChange(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {preset === "custom" && (
        <div className="custom-date-row">
          <Calendar size={16} color="#94a3b8" />
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <input
              className="input"
              style={{ width: "auto" }}
              type="date"
              value={startDate}
              onChange={(e) => onCustomChange(e.target.value, endDate)}
            />
            <span style={{ color: "var(--text-muted)", fontSize: "0.84rem" }}>to</span>
            <input
              className="input"
              style={{ width: "auto" }}
              type="date"
              value={endDate}
              onChange={(e) => onCustomChange(startDate, e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
