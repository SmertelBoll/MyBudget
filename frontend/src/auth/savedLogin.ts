import { secureStorage } from "@/storage/storage";

// "Save password" on the sign-in screen: the email and password of the last sign-in, kept in the Keychain / Keystore
// so the form comes filled in after signing out. Losing or failing to store it is never an error for the user:
// they just type the password again.
const SAVED_LOGIN_KEY = "auth.savedLogin";

export type SavedLogin = { email: string; password: string };

export async function getSavedLogin(): Promise<SavedLogin | null> {
  try {
    const raw = await secureStorage.get(SAVED_LOGIN_KEY);
    return raw ? (JSON.parse(raw) as SavedLogin) : null;
  } catch {
    return null;
  }
}

export async function setSavedLogin(login: SavedLogin | null): Promise<void> {
  try {
    if (login) await secureStorage.set(SAVED_LOGIN_KEY, JSON.stringify(login));
    else await secureStorage.remove(SAVED_LOGIN_KEY);
  } catch {
    // See above.
  }
}

// After a password change: the saved copy follows, if there is one for this account.
export async function updateSavedPassword(email: string, password: string): Promise<void> {
  const saved = await getSavedLogin();
  if (saved && saved.email.toLowerCase() === email.toLowerCase()) await setSavedLogin({ email: saved.email, password });
}
