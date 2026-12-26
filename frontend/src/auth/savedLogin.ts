import { secureStorage } from "@/storage/storage";

// "Save password" on the sign-in screen: the accounts saved on this phone, last used first, kept in the Keychain /
// Keystore. The form stays empty and offers them when a field is focused. Losing or failing to store them is never an
// error for the user: they just type the password again.
const SAVED_LOGIN_KEY = "auth.savedLogin";
const MAX_SAVED = 5;

export type SavedLogin = { email: string; password: string };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export async function getSavedLogins(): Promise<SavedLogin[]> {
  try {
    const raw = await secureStorage.get(SAVED_LOGIN_KEY);
    if (!raw) return [];
    // The first version kept a single account, not a list.
    const stored = JSON.parse(raw) as SavedLogin | SavedLogin[];
    return Array.isArray(stored) ? stored : [stored];
  } catch {
    return [];
  }
}

const write = async (logins: SavedLogin[]) => {
  try {
    if (logins.length) await secureStorage.set(SAVED_LOGIN_KEY, JSON.stringify(logins.slice(0, MAX_SAVED)));
    else await secureStorage.remove(SAVED_LOGIN_KEY);
  } catch {
    // See above.
  }
};

export async function saveLogin(login: SavedLogin): Promise<void> {
  const others = (await getSavedLogins()).filter((item) => !same(item.email, login.email));
  await write([login, ...others]);
}

export async function forgetLogin(email: string): Promise<void> {
  await write((await getSavedLogins()).filter((item) => !same(item.email, email)));
}

// A password that has just worked or been changed: the saved copy follows, if this account is saved.
export async function updateSavedPassword(email: string, password: string): Promise<void> {
  if ((await getSavedLogins()).some((item) => same(item.email, email))) await saveLogin({ email, password });
}
