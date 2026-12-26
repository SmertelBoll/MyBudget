// Making an Intl object is slow on the phone's engine (Hermes), and a list asks for one per amount and date: each is
// made once per language and format and kept. The time zone is part of the key, as a formatter keeps the zone it was
// made in. Like the constructors, these throw on a language or option the engine doesn't know.
const dates = new Map<string, Intl.DateTimeFormat>();
const numbers = new Map<string, Intl.NumberFormat>();
const plurals = new Map<string, Intl.PluralRules>();
const collators = new Map<string, Intl.Collator>();

const kept = <T>(cache: Map<string, T>, key: string, make: () => T): T => {
  let found = cache.get(key);
  if (!found) cache.set(key, (found = make()));
  return found;
};

export const dateFormatter = (lang: string, options: Intl.DateTimeFormatOptions) =>
  kept(dates, `${lang}|${new Date().getTimezoneOffset()}|${JSON.stringify(options)}`, () => new Intl.DateTimeFormat(lang, options));

// Amounts with the narrow currency sign and exactly `digits` decimals.
export const currencyFormatter = (lang: string, currency: string, digits: number) =>
  kept(
    numbers,
    `${lang}|${currency}|${digits}`,
    () =>
      new Intl.NumberFormat(lang, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
  );

export const pluralRules = (lang: string) => kept(plurals, lang, () => new Intl.PluralRules(lang));

// Without a language: the phone's own order.
export const collatorFor = (lang?: string) => kept(collators, lang ?? "", () => new Intl.Collator(lang));
