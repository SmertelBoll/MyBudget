import { requireOptionalNativeModule } from "expo";
import { secureStorage, storage } from "@/storage/storage";

export type SavedLogin = { email: string; password: string };
type PasswordManagerModule = {
  get: () => Promise<SavedLogin | null>;
  save: (email: string, password: string) => Promise<boolean>;
};

// Android's Credential Manager (modules/password-manager): the system's own sheets, and the passwords stay in the
// phone's password manager (usually Google's). Only an installed Android build has it; browsers and iOS offer to
// save passwords by themselves.
const native = requireOptionalNativeModule<PasswordManagerModule>("PasswordManager");

export const hasPasswordManager = Boolean(native);

// The account known to be in the password manager (only its email): changing its password offers to update it there.
const SAVED_EMAIL_KEY = "auth.passwordSavedFor";

// The system sheet with the saved accounts. null: nothing saved, or the user closed it.
export async function pickSavedLogin(): Promise<SavedLogin | null> {
  try {
    const login = (await native?.get()) ?? null;
    if (login) await storage.set(SAVED_EMAIL_KEY, login.email);
    return login;
  } catch {
    return null;
  }
}

// The system asks the user whether to save (or update) the password.
export async function offerToSaveLogin(login: SavedLogin): Promise<void> {
  try {
    if (await native?.save(login.email, login.password)) await storage.set(SAVED_EMAIL_KEY, login.email);
  } catch {
    // Not saved: the user types the password next time.
  }
}

export async function offerToUpdateSavedLogin(login: SavedLogin): Promise<void> {
  const savedFor = await storage.get(SAVED_EMAIL_KEY);
  if (savedFor?.toLowerCase() === login.email.toLowerCase()) await offerToSaveLogin(login);
}

// An earlier version kept the passwords itself: they are erased from the phone's secure storage.
export const removeOldSavedLogins = () => secureStorage.remove("auth.savedLogin").catch(() => {});
