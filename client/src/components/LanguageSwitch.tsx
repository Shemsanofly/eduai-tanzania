import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/i18n';

export function LanguageSwitch() {
  const { t, language } = useI18n();
  const { changeLanguage } = useAuth();
  return (
    <div role="group" aria-label={t('common.language')} className="flex rounded-full bg-navy/7 p-1 text-sm">
      {(['EN', 'SW'] as const).map((code) => {
        const active = language === code;
        return (
          <button key={code} type="button" lang={code.toLowerCase()} aria-pressed={active} aria-label={code === 'EN' ? 'English' : 'Kiswahili'} onClick={() => changeLanguage(code)}
            className={`min-h-8 rounded-full px-3 font-semibold transition-colors ${active ? 'bg-white text-navy shadow-soft' : 'text-muted hover:text-navy'}`}>
            {code}
          </button>
        );
      })}
    </div>
  );
}
