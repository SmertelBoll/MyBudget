import { useMemo, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { ApiError } from "@/api/client";
import type { EntryType, Period, UserPatch, UserSettings } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { useLanguageOptions } from "@/i18n/languages";
import { useTheme, type ThemeMode } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { useCurrencyOptions, usePinnedCurrencies } from "@/utils/currency";
import { DATE_FORMATS, DEFAULT_DATE_FORMAT, formatNumericDate, todayLocal, toDateFormat } from "@/utils/dates";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { useDialog } from "@/components/AppDialog";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { SelectField } from "@/components/SelectField";
import { useToast } from "@/components/Toast";
import { ToggleRow } from "@/components/ToggleRow";
import { DataSection } from "@/components/settings/DataSection";
import { AccountSettingField, ChoiceField } from "@/components/settings/PickerFields";
import { SettingsCard, SettingsLink } from "@/components/settings/SettingsCard";
import { dateFormatter } from "@/utils/intl";
import { withSkeleton } from "@/components/withSkeleton";

const THEMES: ThemeMode[] = ["system", "light", "dark"];
const PERIODS: Period[] = ["day", "week", "month", "year"];
// "Reset settings": everything on this screen back to how a new account starts. The language and the main
// currency stay (they were chosen at the first launch), and so does the data.
const DEFAULT_SETTINGS: UserSettings = {
  homeAccount: "total",
  defaultPeriod: "week",
  defaultAccountId: null,
  showComment: true,
  showPhotos: true,
  firstDayOfWeek: 1,
  decimalSeparator: ".",
  dateFormat: DEFAULT_DATE_FORMAT,
  showCents: false,
  centsInEntries: true,
  centsInHome: false,
  centsInAccounts: false,
  centsInTotals: false,
  centsInWidgets: true,
  focus: "expense",
  hideBalance: false,
  receiptComments: false,
};

// Monday first, as in the calendar.
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

const weekdayLong = (day: number, lang: string) => {
  try {
    // 2023-01-01 was a Sunday.
    return dateFormatter(lang, { weekday: "long" }).format(new Date(2023, 0, 1 + day, 12));
  } catch {
    return String(day);
  }
};

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label">{label}</AppText>
      {children}
    </View>
  );
}

// Screen 13: Personalisation, Appearance, Advanced, Data and storage, Security and sessions.
function SettingsScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const toast = useToast();
  const dialog = useDialog();
  const bottomSpace = useBottomSpace();
  const { user, updateMe } = useAuth();
  const currencyOptions = useCurrencyOptions();
  const pinnedCurrencies = usePinnedCurrencies();
  const languageOptions = useLanguageOptions(user?.language);

  const dateFormatOptions = useMemo(() => {
    const today = todayLocal();
    return DATE_FORMATS.map((format) => ({ value: format, label: `${format.toUpperCase()}  (${formatNumericDate(today, format)})` }));
  }, []);
  const weekdayOptions = useMemo(() => WEEKDAYS.map((day) => ({ value: String(day), label: weekdayLong(day, lang) })), [lang]);

  if (!user) return null;
  const { settings } = user;

  const save = (patch: UserPatch) =>
    updateMe(patch).catch((error) => toast.show(t(error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" }));
  const resetAll = async () => {
    const ok = await dialog.confirm({
      title: t("settings.resetTitle"),
      message: t("settings.resetMessage"),
      confirmText: t("settings.reset"),
      destructive: true,
    });
    if (!ok) return;
    await save({ theme: "system", settings: DEFAULT_SETTINGS });
    toast.show(t("settings.resetDone"));
  };
  const setSetting = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => save({ settings: { [key]: value } });


  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.settings")} />
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.lg, paddingBottom: bottomSpace }}>
        <SettingsCard title={t("settings.personalisation")}>
          <AccountSettingField
            label={t("settings.homeAccount")}
            value={settings.homeAccount}
            empty="total"
            onChange={(id) => setSetting("homeAccount", id ?? "total")}
          />
          <ToggleRow label={t("settings.hideBalance")} value={settings.hideBalance === true} onChange={(value) => setSetting("hideBalance", value)} />
          <Labeled label={t("settings.defaultPeriod")}>
            <SegmentedSwitch
              options={PERIODS.map((value) => ({ value, label: t(`periods.${value}`) }))}
              value={settings.defaultPeriod}
              onChange={(value) => setSetting("defaultPeriod", value)}
            />
          </Labeled>
          <AccountSettingField
            label={t("settings.entryAccount")}
            value={settings.defaultAccountId}
            empty="none"
            onChange={(id) => setSetting("defaultAccountId", id)}
          />
          <SelectField
            label={t("settings.baseCurrency")}
            value={user.baseCurrency}
            options={currencyOptions}
            pinned={pinnedCurrencies}
            onChange={(baseCurrency) => save({ baseCurrency })}
          />
          <View>
            <ToggleRow label={t("settings.showComment")} value={settings.showComment} onChange={(value) => setSetting("showComment", value)} />
            <ToggleRow label={t("settings.showPhotos")} value={settings.showPhotos} onChange={(value) => setSetting("showPhotos", value)} />
            <ToggleRow
              label={t("settings.receiptComments")}
              value={settings.receiptComments === true}
              onChange={(value) => setSetting("receiptComments", value)}
            />
            <AppText variant="caption" secondary>
              {t("settings.fieldsHint")}
            </AppText>
          </View>
        </SettingsCard>

        <SettingsCard title={t("settings.appearance")}>
          <SelectField label={t("settings.language")} value={user.language} options={languageOptions} onChange={(language) => save({ language })} />
          <Labeled label={t("settings.theme")}>
            <SegmentedSwitch
              options={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
              value={user.theme}
              onChange={(theme) => save({ theme })}
            />
          </Labeled>
        </SettingsCard>

        <SettingsCard title={t("settings.advanced")}>
          <ChoiceField
            label={t("settings.firstDay")}
            value={String(settings.firstDayOfWeek)}
            options={weekdayOptions}
            onChange={(value) => setSetting("firstDayOfWeek", Number(value))}
          />
          <ChoiceField
            label={t("settings.dateFormat")}
            value={toDateFormat(settings.dateFormat)}
            options={dateFormatOptions}
            onChange={(value) => setSetting("dateFormat", toDateFormat(value))}
          />
          <Labeled label={t("settings.decimalSeparator")}>
            <SegmentedSwitch<"." | ",">
              options={[
                { value: ".", label: t("settings.decimalDot") },
                { value: ",", label: t("settings.decimalComma") },
              ]}
              value={settings.decimalSeparator}
              onChange={(value) => setSetting("decimalSeparator", value)}
            />
          </Labeled>
          {/* Four switches, one per place, on their own screen. */}
          <View style={{ marginHorizontal: -spacing.md }}>
            <SettingsLink icon="decimal" label={t("cents.title")} hint={t("cents.linkHint")} onPress={() => router.push("/cents")} />
          </View>
          <Labeled label={t("settings.focus")}>
            <SegmentedSwitch<EntryType>
              options={[
                { value: "expense", label: t("entries.expenses") },
                { value: "income", label: t("entries.income") },
              ]}
              value={settings.focus}
              onChange={(value) => setSetting("focus", value)}
            />
          </Labeled>
        </SettingsCard>

        <DataSection />

        <SettingsCard title={t("settings.security")} flush>
          <SettingsLink
            icon="lock-reset"
            label={t(user.hasPassword === false ? "password.setTitle" : "password.title")}
            hint={t("password.linkHint")}
            onPress={() => router.push("/password")}
          />
          <SettingsLink icon="cellphone-link" label={t("sessions.title")} hint={t("sessions.hint")} onPress={() => router.push("/sessions")} />
        </SettingsCard>

        <Button title={t("settings.reset")} icon="restore" variant="secondary" onPress={resetAll} />
      </ScrollView>
    </View>
  );
}

export default withSkeleton(SettingsScreen, { title: "nav.settings", left: "menu", shape: "cards" });
