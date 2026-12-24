import React from "react";
import { Text, View } from "react-native";
import { styles } from "../styles";
import { COLORS } from "../theme";
import { formatScreenTime } from "../core/format";

export const MainNavIcon = ({ type, active }) => {
  const strokeColor = active ? COLORS.background : COLORS.muted;
  const fillColor = active ? COLORS.background : "transparent";
  if (type === "home") {
    return (
      <View style={styles.mainNavIconWrapper}>
        <View style={styles.navIconTrophyRow}>
          <View
            style={[
              styles.navIconTrophyHandle,
              { borderColor: strokeColor },
            ]}
          />
          <View
            style={[
              styles.navIconTrophyCup,
              { borderColor: strokeColor },
            ]}
          />
          <View
            style={[
              styles.navIconTrophyHandle,
              { borderColor: strokeColor },
            ]}
          />
        </View>
        <View
          style={[
            styles.navIconTrophyStem,
            { backgroundColor: strokeColor },
          ]}
        />
        <View
          style={[
            styles.navIconTrophyBase,
            { backgroundColor: strokeColor },
          ]}
        />
      </View>
    );
  }
  if (type === "workout") {
    return (
      <View style={styles.mainNavIconWrapper}>
        <View style={[styles.navIconDumbbellBar, { backgroundColor: strokeColor }]} />
        <View style={styles.navIconDumbbellEnds}>
          <View style={[styles.navIconCircle, { borderColor: strokeColor }]} />
          <View style={[styles.navIconCircle, { borderColor: strokeColor }]} />
        </View>
      </View>
    );
  }
  if (type === "stats") {
    return (
      <View style={styles.mainNavIconWrapper}>
        <View style={styles.navIconBars}>
          <View style={[styles.navIconBar, { height: 12, backgroundColor: strokeColor }]} />
          <View style={[styles.navIconBar, { height: 16, backgroundColor: strokeColor }]} />
          <View style={[styles.navIconBar, { height: 8, backgroundColor: strokeColor }]} />
        </View>
      </View>
    );
  }
  // settings or default
  return (
    <View style={styles.mainNavIconWrapper}>
      <View style={styles.navIconGearTeeth}>
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <View
            key={angle}
            style={[
              styles.navIconGearTooth,
              {
                backgroundColor: strokeColor,
                transform: [{ rotate: `${angle}deg` }, { translateY: -11 }],
              },
            ]}
          />
        ))}
      </View>
      <View
        style={[
          styles.navIconGear,
          { borderColor: strokeColor, backgroundColor: fillColor },
        ]}
      />
      <View
        style={[
          styles.navIconGearCenter,
          { backgroundColor: strokeColor },
        ]}
      />
    </View>
  );
};

export const ActionGlyph = ({ type, color = COLORS.muted }) => {
  if (type === "stats") {
    return (
      <View style={styles.actionGlyphBars}>
        {[10, 14, 8].map((height, index) => (
          <View
            key={index}
            style={[styles.actionGlyphBar, { height, backgroundColor: color }]}
          />
        ))}
      </View>
    );
  }
  if (type === "edit") {
    return (
      <View style={styles.actionGlyphPencil}>
        <View
          style={[styles.actionGlyphPencilCap, { backgroundColor: color }]}
        />
        <View
          style={[styles.actionGlyphPencilBody, { backgroundColor: color }]}
        />
        <View
          style={[styles.actionGlyphPencilTip, { borderTopColor: color }]}
        />
      </View>
    );
  }
  if (type === "hide") {
    return (
      <View style={[styles.actionGlyphEye, { borderColor: color }]}>
        <View style={[styles.actionGlyphEyePupil, { backgroundColor: color }]} />
      </View>
    );
  }
  if (type === "delete") {
    return (
      <View style={styles.actionGlyphCross}>
        <View
          style={[
            styles.actionGlyphCrossLine,
            { backgroundColor: color, transform: [{ rotate: "45deg" }] },
          ]}
        />
        <View
          style={[
            styles.actionGlyphCrossLine,
            { backgroundColor: color, transform: [{ rotate: "-45deg" }] },
          ]}
        />
      </View>
    );
  }
  return null;
};

export const WidgetGlyph = ({ color = COLORS.text }) => (
  <View style={styles.widgetGlyphGrid}>
    {Array.from({ length: 4 }).map((_, index) => (
      <View
        key={index}
        style={[
          styles.widgetGlyphSquare,
          { backgroundColor: color },
        ]}
      />
    ))}
  </View>
);

export const ScreenTimeBadge = ({ seconds, style }) => (
  <View style={[styles.screenTimeBadge, style]}>
    <Text style={styles.screenTimeBadgeText}>
      {"+ "}
      {formatScreenTime(seconds || 0)}
    </Text>
  </View>
);

export const InfoGlyph = ({ type, color = COLORS.text }) => {
  if (type === "earned") {
    return (
      <View style={styles.infoGlyph}>
        <View style={[styles.infoGlyphStopwatch, { borderColor: color }]} />
        <View
          style={[styles.infoGlyphStopwatchKnob, { backgroundColor: color }]}
        />
      </View>
    );
  }
  if (type === "remaining") {
    return (
      <View style={[styles.infoGlyph, styles.infoGlyphHourglassWrapper]}>
        <View
          style={[
            styles.infoGlyphHourglassTop,
            { borderBottomColor: color },
          ]}
        />
        <View
          style={[
            styles.infoGlyphHourglassBottom,
            { borderTopColor: color },
          ]}
        />
      </View>
    );
  }
  if (type === "carryover") {
    return (
      <View style={styles.infoGlyph}>
        <View
          style={[styles.infoGlyphCarryoverCircle, { borderColor: color }]}
        />
        <View
          style={[
            styles.infoGlyphCarryoverArrow,
            { borderColor: color, transform: [{ rotate: "45deg" }] },
          ]}
        />
        <View
          style={[
            styles.infoGlyphCarryoverArrow,
            { borderColor: color, transform: [{ rotate: "-45deg" }] },
          ]}
        />
      </View>
    );
  }
  return null;
};
