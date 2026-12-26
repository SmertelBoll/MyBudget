import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { usePathname } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useCollection } from "@/data/hooks";
import { useRates } from "@/data/rates";
import { useI18n } from "@/i18n/I18nProvider";
import { registerBackgroundSync } from "./background";
import { refreshWidgets } from "./refresh";
import { buildSnapshot } from "./snapshot";

// Working out the widgets goes through every entry and holds up the app for a moment, so it waits until nothing has
// changed and no screen has been opened for this long. Leaving the app redraws them at once: that's when they're seen.
const SETTLE_MS = 3000;

// While the app is open: any change to entries, accounts, categories, rates or settings redraws the widgets (a burst
// of changes, like a sync, makes one redraw). Also schedules the hourly background sync.
export function WidgetUpdater() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const accounts = useCollection("accounts");
  const categories = useCollection("categories");
  const transactions = useCollection("transactions");
  const transfers = useCollection("transfers");
  const recurring = useCollection("recurring");
  const reminders = useCollection("reminders");
  const rates = useRates();
  const pathname = usePathname();
  // The redraw that is due, or null when the widgets are up to date.
  const due = useRef<(() => void) | null>(null);

  const redraw = useCallback(() => {
    const work = due.current;
    due.current = null;
    work?.();
  }, []);

  useEffect(() => {
    registerBackgroundSync().catch((error) => console.warn("background sync not scheduled:", error));
  }, []);

  useEffect(() => {
    if (!user) return;
    due.current = () => {
      const snapshot = buildSnapshot({ user, lang, t, accounts, categories, transactions, transfers, recurring, reminders, rates, now: new Date() });
      refreshWidgets(snapshot).catch((error) => console.warn("widgets not updated:", error));
    };
  }, [user, lang, t, accounts, categories, transactions, transfers, recurring, reminders, rates]);

  // After the effect above: starts the wait over on every change and every opened screen.
  useEffect(() => {
    if (!due.current) return;
    const timer = setTimeout(redraw, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [redraw, pathname, user, lang, t, accounts, categories, transactions, transfers, recurring, reminders, rates]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") redraw();
    });
    return () => subscription.remove();
  }, [redraw]);

  return null;
}
