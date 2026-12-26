import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { forgetLogin, getSavedLogins, saveLogin, updateSavedPassword, type SavedLogin } from "@/auth/savedLogin";
import { pendingChangesOfOtherAccount } from "@/data/DataProvider";
import { useDialog } from "@/components/AppDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, spacing } from "@/theme/tokens";
import { AppText } from "@/components/AppText";
import { Button } from "@/components/Button";
import { LogoText } from "@/components/Logo";
import { TextField, type TextInputHandle } from "@/components/TextField";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

type Mode = "signIn" | "signUp";

// Screen 1. Email + password; the Google button comes later (see TODO.md).
export default function LoginScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { signIn, signUp, endedReason } = useAuth();
  const dialog = useDialog();
  const passwordRef = useRef<TextInputHandle>(null);
  const confirmRef = useRef<TextInputHandle>(null);

  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saved, setSaved] = useState<SavedLogin[]>([]);
  // The field the saved accounts are offered under: the one focused last, none once an account is picked.
  const [offerAt, setOfferAt] = useState<"email" | "password" | null>(null);
  const [remember, setRemember] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false, confirm: false });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSavedLogins().then((logins) => {
      if (active) setSaved(logins);
    });
    return () => {
      active = false;
    };
  }, []);

  // Typing an email narrows the offer to the accounts it could be.
  const typed = email.trim().toLowerCase();
  const offered = mode === "signIn" ? saved.filter((login) => login.email.toLowerCase().startsWith(typed)) : [];
  const pick = (login: SavedLogin) => {
    setEmail(login.email);
    setPassword(login.password);
    setServerError(null);
    setOfferAt(null);
    Keyboard.dismiss();
  };
  const forget = (login: SavedLogin) => {
    setSaved((current) => current.filter((item) => item !== login));
    forgetLogin(login.email);
  };
  const offer = offered.length > 0 && <SavedAccounts logins={offered} onPick={pick} onForget={forget} />;

  const emailError = !email.trim() ? "auth.emailRequired" : !EMAIL_PATTERN.test(email.trim()) ? "auth.emailInvalid" : null;
  const passwordError = !password
    ? "auth.passwordRequired"
    : mode === "signUp" && password.length < MIN_PASSWORD
      ? "auth.passwordTooShort"
      : null;
  // Registration only: a typo in a password nobody has seen would lock the user out.
  const confirmError =
    mode !== "signUp" ? null : !confirm ? "auth.confirmRequired" : confirm !== password ? "auth.passwordsDontMatch" : null;
  // Spec 2.7: errors only after leaving a field or trying to submit.
  const showEmailError = (touched.email || submitted) && emailError;
  const showPasswordError = (touched.password || submitted) && passwordError;
  const showConfirmError = (touched.confirm || submitted) && confirmError;
  const invalid = Boolean(emailError || passwordError || confirmError);

  const submit = async () => {
    setSubmitted(true);
    setServerError(null);
    if (invalid) return;

    // Spec 3.3: changes another account made offline would be erased by signing in here. Ask first.
    const unsent = await pendingChangesOfOtherAccount(email);
    if (unsent > 0) {
      const ok = await dialog.confirm({
        title: t("auth.otherAccountTitle"),
        message: t("auth.otherAccountMessage", { count: unsent }),
        confirmText: t("auth.continueAnyway"),
        destructive: true,
      });
      if (!ok) return;
    }

    setLoading(true);
    try {
      await (mode === "signIn" ? signIn : signUp)(email.trim(), password);
      // Without the tick nothing new is saved; an account saved earlier keeps the password that works.
      await (remember ? saveLogin({ email: email.trim(), password }) : updateSavedPassword(email.trim(), password));
    } catch (error) {
      setServerError(error instanceof ApiError ? error.code : "common.serverError");
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode((current) => (current === "signIn" ? "signUp" : "signIn"));
    setConfirm("");
    setTouched((value) => ({ ...value, confirm: false }));
    setSubmitted(false);
    setServerError(null);
  };

  const notice = serverError ?? endedReason;

  return (
    <KeyboardAwareScrollView bottomOffset={KEYBOARD_GAP}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: spacing.lg,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
          gap: spacing.lg,
        }}
      >
        <View style={{ alignItems: "center", gap: spacing.md }}>
          <LogoText size={32} />
          <AppText secondary style={{ textAlign: "center" }}>
            {t("app.tagline")}
          </AppText>
        </View>

        <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="title">{t(mode === "signIn" ? "auth.signIn" : "auth.signUp")}</AppText>

          {notice && (
            <View style={{ backgroundColor: colors.danger, borderRadius: radius.md, padding: spacing.md }}>
              <AppText color={colors.onDanger}>{t(notice)}</AppText>
            </View>
          )}

          <TextField
            label={t("auth.email")}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setOfferAt("email")}
            onBlur={() => setTouched((value) => ({ ...value, email: true }))}
            error={showEmailError ? t(showEmailError) : undefined}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          {offerAt === "email" && offer}
          <TextField
            ref={passwordRef}
            label={t("auth.password")}
            value={password}
            onChangeText={setPassword}
            onFocus={() => setOfferAt("password")}
            onBlur={() => setTouched((value) => ({ ...value, password: true }))}
            error={showPasswordError ? t(showPasswordError) : undefined}
            hint={mode === "signUp" ? t("auth.passwordHint") : undefined}
            secure
            autoCapitalize="none"
            autoComplete={mode === "signIn" ? "current-password" : "new-password"}
            textContentType={mode === "signIn" ? "password" : "newPassword"}
            returnKeyType={mode === "signIn" ? "go" : "next"}
            onSubmitEditing={mode === "signIn" ? submit : () => confirmRef.current?.focus()}
          />
          {offerAt === "password" && offer}
          {mode === "signUp" && (
            <TextField
              ref={confirmRef}
              label={t("auth.confirmPassword")}
              value={confirm}
              onChangeText={setConfirm}
              onBlur={() => setTouched((value) => ({ ...value, confirm: true }))}
              error={showConfirmError ? t(showConfirmError) : undefined}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          )}

          <Pressable
            onPress={() => setRemember((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: remember }}
            hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.sm }}
          >
            <MaterialCommunityIcons
              name={remember ? "checkbox-marked" : "checkbox-blank-outline"}
              size={24}
              color={remember ? colors.mark : colors.textSecondary}
            />
            <AppText style={{ flexShrink: 1 }}>{t("auth.savePassword")}</AppText>
          </Pressable>

          <Button
            title={t(mode === "signIn" ? "auth.signIn" : "auth.signUp")}
            onPress={submit}
            loading={loading}
            muted={invalid}
          />

          <Pressable onPress={switchMode} hitSlop={8} style={{ alignSelf: "center", padding: spacing.sm }}>
            <AppText variant="label" secondary>
              {t(mode === "signIn" ? "auth.toSignUp" : "auth.toSignIn")}
            </AppText>
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
  );
}

// Accounts saved on this phone: a tap fills in both fields, the cross forgets the account.
function SavedAccounts({ logins, onPick, onForget }: { logins: SavedLogin[]; onPick: (login: SavedLogin) => void; onForget: (login: SavedLogin) => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: colors.tonal, overflow: "hidden" }}>
      {logins.map((login) => (
        <View key={login.email} style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable
            onPress={() => onPick(login)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
              padding: spacing.md,
              backgroundColor: pressed ? colors.selected : "transparent",
            })}
          >
            <MaterialCommunityIcons name="account-key-outline" size={24} color={colors.text} />
            <View style={{ flex: 1 }}>
              <AppText numberOfLines={1}>{login.email}</AppText>
              <AppText variant="caption" secondary>
                ••••••••
              </AppText>
            </View>
          </Pressable>
          <Pressable
            onPress={() => onForget(login)}
            accessibilityRole="button"
            accessibilityLabel={`${t("common.delete")}: ${login.email}`}
            style={{ padding: spacing.md }}
          >
            <MaterialCommunityIcons name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}
