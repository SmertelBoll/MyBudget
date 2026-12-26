import { useEffect, type ReactNode } from "react";
import { View, type DimensionValue } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useAfterFirstFrame } from "@/utils/useAfterFirstFrame";

// Grey outlines of what is about to appear. They fade in only after a short wait, so content that is ready almost at
// once replaces nothing visible and doesn't blink. The animation runs on the UI thread: it keeps moving while the
// real content is being worked out.
const SHOW_AFTER_MS = 120;

export type SkeletonShape = "list" | "form" | "cards" | "chart" | "period" | "home" | "grid" | "accounts";

function Bar({ width, height = 14, round }: { width: DimensionValue; height?: number; round?: boolean }) {
  const { colors } = useTheme();
  return <View style={{ width, height, borderRadius: round ? height / 2 : 7, backgroundColor: colors.selected }} />;
}

function Card({ children, height }: { children?: ReactNode; height?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ height, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.md, overflow: "hidden" }}>
      {children}
    </View>
  );
}

function Row({ icon = 40 }: { icon?: number }) {
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Bar width={icon} height={icon} round />
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Bar width="55%" />
          <Bar width="35%" height={10} />
        </View>
        <Bar width={64} />
      </View>
    </Card>
  );
}

const times = (count: number, make: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => make(index));

export const SkeletonRows = ({ count = 8, icon }: { count?: number; icon?: number }) => <>{times(count, (index) => <Row key={index} icon={icon} />)}</>;

const Field = () => (
  <View style={{ gap: spacing.sm }}>
    <Bar width="30%" height={12} />
    <Card height={52} />
  </View>
);

const Grid = ({ count }: { count: number }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
    {times(count, (index) => (
      <View key={index} style={{ width: "25%", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm }}>
        <Bar width={52} height={52} round />
        <Bar width="60%" height={10} />
      </View>
    ))}
  </View>
);

const PeriodCard = ({ children }: { children?: ReactNode }) => (
  <Card>
    <View style={{ flexDirection: "row", justifyContent: "space-around" }}>{times(4, (index) => <Bar key={index} width={48} height={12} />)}</View>
    <View style={{ alignItems: "center" }}>
      <Bar width="45%" height={18} />
    </View>
    {children}
  </Card>
);

const BARS = [90, 140, 60, 170, 110, 150, 80];

const Shape = ({ shape }: { shape: SkeletonShape }) => {
  switch (shape) {
    case "form":
      return (
        <>
          <Card height={84} />
          <Field />
          <Grid count={8} />
          <Field />
          <Field />
        </>
      );
    case "cards":
      return times(4, (index) => (
        <Card key={index}>
          <Bar width="40%" height={18} />
          <Bar width="100%" height={40} />
          <Bar width="100%" height={40} />
        </Card>
      ));
    case "chart":
      return (
        <PeriodCard>
          <View style={{ height: 200, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around" }}>
            {BARS.map((height, index) => (
              <Bar key={index} width={26} height={height} />
            ))}
          </View>
        </PeriodCard>
      );
    case "period":
      return (
        <>
          <PeriodCard />
          <SkeletonRows />
        </>
      );
    case "home":
      return (
        <>
          <PeriodCard>
            <View style={{ alignItems: "center" }}>
              <RingOutline />
            </View>
          </PeriodCard>
          <SkeletonRows count={5} />
        </>
      );
    case "grid":
      return <Grid count={20} />;
    case "accounts":
      return (
        <>
          <View style={{ alignItems: "center", gap: spacing.sm }}>
            <Bar width="20%" height={12} />
            <Bar width="50%" height={32} />
          </View>
          <SkeletonRows icon={44} />
        </>
      );
    case "list":
      return <SkeletonRows />;
  }
};

function RingOutline() {
  const { colors } = useTheme();
  return <View style={{ width: 200, height: 200, borderRadius: 100, borderWidth: 40, borderColor: colors.selected }} />;
}

export function Skeleton({ shape, padded = true }: { shape: SkeletonShape; padded?: boolean }) {
  return (
    <Pulse>
      <View style={{ padding: padded ? spacing.md : 0, gap: spacing.md }}>
        <Shape shape={shape} />
      </View>
    </Pulse>
  );
}

function Pulse({ children }: { children: ReactNode }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(
      withDelay(SHOW_AFTER_MS, withSequence(withTiming(1, { duration: 150 }), withRepeat(withTiming(0.5, { duration: 700 }), -1, true)))
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityState={{ busy: true }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ flexShrink: 1, overflow: "hidden" }, style]}
    >
      {children}
    </Animated.View>
  );
}

// Heavy content of a window or a sheet: the window opens at once with the outlines, the content follows. Started
// again every time it's mounted.
export function Deferred({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return useAfterFirstFrame() ? children : fallback;
}

// The same for a sheet's rows, inside its scrolling list; `count` of them keeps the sheet's height from jumping.
export const DeferredRows = ({ count, children }: { count: number; children: ReactNode }) => (
  <Deferred
    fallback={
      <Pulse>
        <View style={{ gap: spacing.xs }}>
          <SkeletonRows count={Math.min(count, 7)} />
        </View>
      </Pulse>
    }
  >
    {children}
  </Deferred>
);
