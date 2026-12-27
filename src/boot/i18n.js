import { computed, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { useLocalStorage, usePreferredLanguages } from '@vueuse/core'
import { default as messages } from '@/i18n'
import { resolveLocale } from '@/i18n/resolveLocale'

const availableLocales = Object.keys(messages)
const preferredLanguages = usePreferredLanguages()
// the language chosen for this browser, null follows the browser's languages
const storedLocale = useLocalStorage('uiLocale', null)
// a stored language the app does not offer (anymore) is ignored
const activeLocale = computed(() =>
  availableLocales.includes(storedLocale.value) ? storedLocale.value : resolveLocale(preferredLanguages.value, availableLocales, 'en-US')
)

const i18n = createI18n({
  locale: activeLocale.value,
  fallbackLocale: 'en-US',
  legacy: false, // comment this out if not using Composition API
  fallbackWarn: false,
  missingWarn: false,
  messages,
})
watch(activeLocale, locale => (i18n.global.locale.value = locale))

const getLanguageName = locale => {
  const localeName = new Intl.DisplayNames([locale], {
    type: 'language',
    languageDisplay: 'standard',
  })
  return localeName.of(locale)
}

export default ({ app }) => {
  console.log(
    `preferred languages configured in the browser: ${preferredLanguages.value.join(', ')}; chosen for this browser: ${storedLocale.value ?? 'none'}; using ${i18n.global.locale.value}`
  )

  // Tell app to use the I18n instance
  app.use(i18n)
}
export { i18n, getLanguageName, preferredLanguages, storedLocale, availableLocales }
