import { cookies } from "next/headers";
import type { Locale } from "@propview/shared";

export const LOCALE_COOKIE = "propview_locale";

export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  const val = jar.get(LOCALE_COOKIE)?.value;
  return val === "bn" ? "bn" : "en";
}
