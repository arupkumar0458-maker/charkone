import { useCallback } from 'react'
import { DICT, type TextKey } from '@/constants/i18n'
import { useStore } from '@/context/StoreProvider'

/** t('menu') → "Menu" or "মেনু" in the current language. */
export function useT(): (k: TextKey) => string {
  const { lang } = useStore()
  return useCallback((k: TextKey) => (DICT[lang] as Record<string, string>)[k] ?? DICT.en[k] ?? k, [lang])
}
