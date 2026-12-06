import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from "react-native";
import Svg, {
  G,
  Path,
  Circle,
  Rect,
  Line,
  Polyline,
  Polygon,
  Defs,
  LinearGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import type { CategoryBreakdownItem, TrendPoint } from "../types";
import { COLORS, formatMoney, getCategoryColor } from "../theme";

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function CategoryPieChart({
  data,
  currency,
  totalExpenses,
}: {
  data: CategoryBreakdownItem[];
  currency: string;
  totalExpenses: number;
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (data.length === 0 || totalExpenses <= 0) {
    return <Text style={styles.emptyText}>No expenses recorded in this period</Text>;
  }

  const size = 196;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 72;
  const strokeWidth = 22;

  let currentAngle = 0;
  const slices = data.map((item, idx) => {
    const sweep = Math.max(3, (item.amount / totalExpenses) * 360);
    const startAngle = currentAngle;
    const endAngle = Math.min(359.99, currentAngle + sweep);
    currentAngle += sweep;
    return { item, idx, startAngle, endAngle, isFull: data.length === 1 };
  });

  const activeItem = selectedIndex !== null ? data[selectedIndex] : null;

  return (
    <View style={styles.pieSection}>
      <View style={styles.pieCenterWrap}>
        <Svg width={size} height={size}>
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            stroke={COLORS.surfaceMuted}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <G>
            {slices.map((s) => {
              const isSelected = selectedIndex === s.idx;
              const isDimmed = selectedIndex !== null && !isSelected;
              return s.isFull ? (
                <Circle
                  key={s.item.category}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={getCategoryColor(s.item.category)}
                  strokeWidth={strokeWidth}
                  fill="none"
                  onPress={() => setSelectedIndex(isSelected ? null : s.idx)}
                />
              ) : (
                <Path
                  key={s.item.category}
                  d={describeArc(cx, cy, radius, s.startAngle, s.endAngle - 2.2)}
                  stroke={getCategoryColor(s.item.category)}
                  strokeOpacity={isDimmed ? 0.35 : 1}
                  strokeWidth={isSelected ? strokeWidth + 5 : strokeWidth}
                  strokeLinecap="round"
                  fill="none"
                  onPress={() => setSelectedIndex(isSelected ? null : s.idx)}
                />
              );
            })}
          </G>
        </Svg>

        <View style={styles.pieInnerLabel} pointerEvents="none">
          <Text style={styles.pieInnerTitle} numberOfLines={1}>
            {activeItem ? activeItem.category : "Total Spent"}
          </Text>
          <Text style={styles.pieInnerAmount}>
            {formatMoney(activeItem ? activeItem.amount : totalExpenses, currency)}
          </Text>
          {activeItem ? (
            <Text style={[styles.pieInnerPct, { color: getCategoryColor(activeItem.category) }]}>
              {activeItem.percentage}% of spend
            </Text>
          ) : (
            <Text style={styles.pieInnerHint}>Tap a ring</Text>
          )}
        </View>
      </View>

      <View style={styles.legendWrap}>
        {data.map((item, idx) => {
          const active = selectedIndex === idx;
          return (
            <TouchableOpacity
              key={item.category}
              activeOpacity={0.75}
              style={[
                styles.legendChip,
                active && {
                  backgroundColor: COLORS.surface,
                  borderColor: getCategoryColor(item.category),
                },
              ]}
              onPress={() => setSelectedIndex(active ? null : idx)}
            >
              <View style={[styles.dot, { backgroundColor: getCategoryColor(item.category) }]} />
              <Text style={[styles.legendText, active && { color: COLORS.text, fontWeight: "700" }]} numberOfLines={1}>
                {item.category} · {item.percentage}%
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export function CategoryBarChart({
  data,
  currency,
}: {
  data: CategoryBreakdownItem[];
  currency: string;
}) {
  const { width } = useWindowDimensions();
  const top = data.slice(0, 5);
  if (top.length === 0) {
    return <Text style={styles.emptyText}>No category expenses to compare</Text>;
  }

  const chartW = Math.min(width - 68, 480);
  const chartH = 196;
  const padL = 8;
  const padR = 8;
  const padT = 26;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxVal = Math.max(...top.map((d) => d.amount), 1);
  const colW = plotW / top.length;
  const barW = Math.min(34, colW * 0.52);

  return (
    <View style={{ alignItems: "center", paddingTop: 6 }}>
      <Svg width={chartW} height={chartH}>
        <Line
          x1={padL}
          y1={padT + plotH}
          x2={chartW - padR}
          y2={padT + plotH}
          stroke={COLORS.border}
          strokeWidth={1}
        />
        {top.map((item, i) => {
          const barH = Math.max(8, (item.amount / maxVal) * plotH);
          const x = padL + i * colW + (colW - barW) / 2;
          const y = padT + plotH - barH;
          const shortName = item.category.split(" ")[0].slice(0, 8);
          return (
            <G key={item.category}>
              <Rect
                x={x}
                y={padT}
                width={barW}
                height={plotH}
                rx={10}
                fill={COLORS.surfaceMuted}
              />
              <Rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={10}
                fill={getCategoryColor(item.category)}
              />
              <SvgText
                x={x + barW / 2}
                y={y - 7}
                fill={COLORS.textSecondary}
                fontSize={10}
                fontWeight="700"
                textAnchor="middle"
              >
                {formatMoney(item.amount, currency)}
              </SvgText>
              <SvgText
                x={x + barW / 2}
                y={padT + plotH + 17}
                fill={COLORS.textMuted}
                fontSize={11}
                fontWeight="600"
                textAnchor="middle"
              >
                {shortName}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

export function TrendsLineChart({
  data,
  currency,
}: {
  data: TrendPoint[];
  currency: string;
}) {
  const { width } = useWindowDimensions();
  if (data.length === 0) {
    return <Text style={styles.emptyText}>No activity in this date range</Text>;
  }

  const chartW = Math.min(width - 68, 520);
  const chartH = 186;
  const padL = 40;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxVal = Math.max(...data.flatMap((d) => [d.expenses, d.income]), 100);
  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;

  const expCoords = data.map((d, i) => ({
    x: data.length === 1 ? padL + plotW / 2 : padL + i * stepX,
    y: padT + plotH - (d.expenses / maxVal) * plotH,
  }));

  const incCoords = data.map((d, i) => ({
    x: data.length === 1 ? padL + plotW / 2 : padL + i * stepX,
    y: padT + plotH - (d.income / maxVal) * plotH,
  }));

  const expPoints = expCoords.map((p) => `${p.x},${p.y}`).join(" ");
  const incPoints = incCoords.map((p) => `${p.x},${p.y}`).join(" ");

  const areaPoints =
    expCoords.length > 1
      ? `${expCoords[0].x},${padT + plotH} ${expPoints} ${expCoords[expCoords.length - 1].x},${padT + plotH}`
      : "";

  const labelStep = Math.max(1, Math.ceil(data.length / 5));

  return (
    <View>
      <Svg width={chartW} height={chartH}>
        <Defs>
          <LinearGradient id="spendArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.danger} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={COLORS.danger} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {[0, 0.5, 1].map((ratio) => {
          const y = padT + plotH * (1 - ratio);
          const val = Math.round(maxVal * ratio);
          const lbl = val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : String(val);
          return (
            <G key={ratio}>
              <Line
                x1={padL}
                y1={y}
                x2={chartW - padR}
                y2={y}
                stroke={COLORS.border}
                strokeDasharray={ratio === 0 ? undefined : "3,4"}
                strokeWidth={1}
              />
              <SvgText x={padL - 6} y={y + 3} fill={COLORS.textDim} fontSize={10} textAnchor="end">
                {lbl}
              </SvgText>
            </G>
          );
        })}

        {areaPoints !== "" && <Polygon points={areaPoints} fill="url(#spendArea)" />}

        {data.length > 1 && (
          <>
            <Polyline
              fill="none"
              stroke={COLORS.success}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={incPoints}
            />
            <Polyline
              fill="none"
              stroke={COLORS.danger}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={expPoints}
            />
          </>
        )}

        {data.map((d, i) => {
          const x = expCoords[i].x;
          const showLabel = i % labelStep === 0 || i === data.length - 1;
          return (
            <G key={d.bucket}>
              {d.expenses > 0 && (
                <Circle
                  cx={x}
                  cy={expCoords[i].y}
                  r={3.2}
                  fill="#FFFFFF"
                  stroke={COLORS.danger}
                  strokeWidth={2}
                />
              )}
              {d.income > 0 && (
                <Circle
                  cx={x}
                  cy={incCoords[i].y}
                  r={3.2}
                  fill="#FFFFFF"
                  stroke={COLORS.success}
                  strokeWidth={2}
                />
              )}
              {showLabel && (
                <SvgText
                  x={x}
                  y={padT + plotH + 18}
                  fill={COLORS.textMuted}
                  fontSize={10}
                  textAnchor="middle"
                >
                  {d.label}
                </SvgText>
              )}
            </G>
          );
        })}
      </Svg>

      <View style={styles.trendLegendRow}>
        <View style={styles.trendLegendItem}>
          <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />
          <Text style={styles.trendLegendText}>
            Outflow {formatMoney(data.reduce((s, d) => s + d.expenses, 0), currency)}
          </Text>
        </View>
        <View style={styles.trendLegendItem}>
          <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.trendLegendText}>
            Inflow {formatMoney(data.reduce((s, d) => s + d.income, 0), currency)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyText: {
    color: COLORS.textDim,
    textAlign: "center",
    paddingVertical: 32,
    fontSize: 13,
  },
  pieSection: {
    gap: 14,
  },
  pieCenterWrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  pieInnerLabel: {
    position: "absolute",
    alignItems: "center",
    width: 112,
  },
  pieInnerTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  pieInnerAmount: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  pieInnerPct: {
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1,
  },
  pieInnerHint: {
    color: COLORS.textDim,
    fontSize: 10,
    marginTop: 2,
  },
  legendWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  legendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceTint,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "500",
  },
  trendLegendRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginTop: 6,
  },
  trendLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  trendLegendText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
});
