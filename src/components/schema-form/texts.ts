// Titles, descriptions and messages from the backend are translated by their English text. They are not passed through
// vue-i18n, because many of them contain characters like {filename} that its message syntax would interpret.
import { shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const files = import.meta.glob<Record<string, string>>('../../i18n/config/*.json', { import: 'default' })

export function useConfigTexts() {
  const { locale } = useI18n()
  const texts = shallowRef<Record<string, string>>({})

  watch(
    locale,
    async name => {
      const load = files[`../../i18n/config/${name}.json`]
      const loaded = load ? await load() : {}
      if (locale.value === name) texts.value = loaded
    },
    { immediate: true }
  )

  /** unknown texts, e.g. of third party plugins, stay as they are */
  return (text?: string) => (text ? texts.value[text] || text : '')
}
