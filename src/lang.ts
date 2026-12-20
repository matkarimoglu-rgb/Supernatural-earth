import { getLang } from './i18n'

// Один текст на выбранном языке. Компонент должен вызывать useLang(), чтобы перерисовываться.
export const tx = (ru: string, en: string) => (getLang() === 'en' ? en : ru)
