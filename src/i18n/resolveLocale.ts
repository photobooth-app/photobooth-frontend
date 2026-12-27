// The browser languages are tried in order of preference, each one first as exact
// match, then by its base language (de-AT -> de-DE).
export function resolveLocale(preferred: readonly string[], available: readonly string[], fallback: string): string {
  // browsers may report the macrolanguage "no", the Norwegian texts are Bokmål
  const baseOf = (tag: string) => tag.toLowerCase().replace(/-.*/, '').replace(/^no$/, 'nb')

  for (const tag of preferred) {
    const match = available.find(locale => locale.toLowerCase() === tag.toLowerCase()) ?? available.find(locale => baseOf(locale) === baseOf(tag))
    if (match) return match
  }

  return fallback
}
