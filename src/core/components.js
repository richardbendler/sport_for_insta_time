import { Text, View } from "react-native";
import { styles } from "../styles";
import React, { useCallback, useMemo, useState } from "react";
import { DEFAULT_ICON } from "./config";
import { addWordBreaks } from "./sports";

export const SportTitleSlots = ({ sport, sportLabel, matchedLabel }) => {
  const [leftWidth, setLeftWidth] = useState(0);
  const [rightWidth, setRightWidth] = useState(0);
  const slotWidth = Math.max(leftWidth, rightWidth);
  const slotStyle = slotWidth ? { width: slotWidth } : undefined;
  const displayLabel = useMemo(
    () => addWordBreaks(sportLabel),
    [sportLabel]
  );

  const handleLeftLayout = useCallback(
    (event) => setLeftWidth(event.nativeEvent.layout.width),
    []
  );
  const handleRightLayout = useCallback(
    (event) => setRightWidth(event.nativeEvent.layout.width),
    []
  );

  return (
    <View style={styles.sportTitleCenterRow}>
      <View style={[styles.titleSideSlot, slotStyle]} onLayout={handleLeftLayout}>
        <Text style={styles.sportIcon}>{sport.icon || DEFAULT_ICON}</Text>
      </View>
      <View style={styles.sportTitleTextColumn}>
        <View style={styles.sportTitleTextRow}>
          <Text style={styles.sportName} numberOfLines={2} ellipsizeMode="tail">
            {displayLabel}
          </Text>
        </View>
        {matchedLabel ? (
          <Text
            style={styles.sportNameMatchedHint}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {matchedLabel}
          </Text>
        ) : null}
      </View>
      <View
        style={[styles.titleSideSlot, slotStyle]}
        onLayout={handleRightLayout}
      />
    </View>
  );
};

export const ChartBars = ({ labels, normalizedValues, valueLabels, color, style }) => {
  return (
    <View style={[styles.chartCard, style]}>
      <View style={styles.chartBarsRow}>
        {normalizedValues.map((value, index) => (
          <View key={`bar-${index}`} style={styles.chartBarColumn}>
            <View
              style={[
                styles.chartBar,
                {
                  height: Math.max(4, value * 120),
                  backgroundColor: color,
                },
              ]}
            />
            <Text style={styles.chartAxisLabel}>{labels[index]}</Text>
            {valueLabels ? (
              <Text style={styles.chartValueLabel}>{valueLabels[index]}</Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
};

export const ChartLines = ({ labels, series, style, yAxisTicks = null }) => {
  const [layoutWidth, setLayoutWidth] = useState(0);
  const plotHeight = 140;
  const usableWidth = Math.max(layoutWidth - 8, 0);
  const pointCount = labels.length;
  const stepX = pointCount > 1 ? usableWidth / (pointCount - 1) : 0;
  return (
    <View style={[styles.chartCard, style]}>
      <View style={styles.chartMainRow}>
        {yAxisTicks?.length ? (
          <View style={[styles.chartYAxisColumn, { height: plotHeight }]}>
            {yAxisTicks.map((tick, index) => (
              <Text
                key={`y-${index}-${tick.label}`}
                style={[
                  styles.chartYAxisLabel,
                  {
                    top: Math.max(
                      -2,
                      Math.min(plotHeight - 12, (1 - tick.normalized) * plotHeight - 6)
                    ),
                  },
                ]}
              >
                {tick.label}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.chartMainColumn}>
          <View
            style={styles.chartPlot}
            onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}
          >
            {series.map((line) =>
              line.normalized.map((value, index) => {
                const x = stepX * index;
                const y = (1 - value) * plotHeight;
                const nextValue = line.normalized[index + 1];
                const nextX = stepX * (index + 1);
                const nextY = nextValue != null ? (1 - nextValue) * plotHeight : y;
                const dx = nextX - x;
                const dy = nextY - y;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx);
                return (
                  <View key={`${line.sportId}-${index}`}>
                    {nextValue != null ? (
                      <View
                        style={[
                          styles.chartLineSegment,
                          {
                            backgroundColor: line.color,
                            width: length,
                            left: x,
                            top: y,
                            transform: [{ rotate: `${angle}rad` }],
                          },
                        ]}
                      />
                    ) : null}
                    <View
                      style={[
                        styles.chartLineDot,
                        {
                          backgroundColor: line.color,
                          left: x - 3,
                          top: y - 3,
                        },
                      ]}
                    />
                  </View>
                );
              })
            )}
          </View>
          <View style={styles.chartAxisRow}>
            {labels.map((label, index) => (
              <Text key={`${label}-${index}`} style={styles.chartAxisLabel}>
                {label}
              </Text>
            ))}
          </View>
        </View>
      </View>
      <View style={styles.chartLegendRow}>
        {series.map((line) => (
          <View key={line.sportId} style={styles.chartLegendItem}>
            <View
              style={[styles.chartLegendSwatch, { backgroundColor: line.color }]}
            />
            <Text style={styles.chartLegendText} numberOfLines={1}>
              {line.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};
