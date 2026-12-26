import type { ComponentType } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { useAfterFirstFrame } from "@/utils/useAfterFirstFrame";
import { AppText } from "./AppText";
import { ScreenHeader } from "./ScreenHeader";
import { Skeleton, type SkeletonShape } from "./Skeleton";

type Params = Record<string, string | string[] | undefined>;

type Options = {
  // The header's title (an i18n key); empty when it's only known from the data.
  title?: string | ((params: Params) => string | undefined);
  left?: "menu" | "back";
  // Transactions: the title in the middle with a line under it.
  centered?: boolean;
  // The header carries an Expenses / Income switch: its empty track is drawn, so nothing moves when the screen arrives.
  track?: "normal" | "compact";
  shape: SkeletonShape;
};

// Every screen but Home is exported through this. A tap opens the screen at once, as its header and grey outlines;
// the screen itself is drawn right after, instead of the previous one staying in view until everything is ready.
export function withSkeleton(Screen: ComponentType, { title, left = "back", centered, track, shape }: Options) {
  function ScreenWithSkeleton() {
    const { colors } = useTheme();
    const { t } = useI18n();
    const params = useLocalSearchParams() as Params;
    const ready = useAfterFirstFrame();
    if (ready) return <Screen />;

    const key = typeof title === "function" ? title(params) : title;
    const text = key ? t(key) : "";
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScreenHeader
          left={left}
          title={text}
          center={
            centered ? (
              <View style={{ alignItems: "center" }}>
                <AppText variant="title">{text}</AppText>
                <AppText variant="heading"> </AppText>
              </View>
            ) : undefined
          }
        >
          {track && (
            <View
              style={{
                marginHorizontal: spacing.md,
                marginTop: track === "compact" ? 0 : spacing.xs,
                padding: spacing.xs,
                borderRadius: radius.md,
                backgroundColor: colors.background,
              }}
            >
              <AppText variant="label" style={{ marginVertical: track === "compact" ? 6 : spacing.sm }}>
                {" "}
              </AppText>
            </View>
          )}
        </ScreenHeader>
        <Skeleton shape={shape} />
      </View>
    );
  }
  ScreenWithSkeleton.displayName = `withSkeleton(${Screen.displayName ?? Screen.name})`;
  return ScreenWithSkeleton;
}
