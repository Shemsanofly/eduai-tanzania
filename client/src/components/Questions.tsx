import { Check, X } from 'lucide-react';
import { useId } from 'react';
import { useI18n } from '@/i18n';
import type { Question } from '@/services/types';

type Asked = Pick<Question, 'id' | 'type' | 'text' | 'options' | 'marks'>;

/** One question with the right control for its type. */
export function QuestionInput({ question, number, value, onChange, disabled }: { question: Asked; number: number; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const { t, n } = useI18n();
  const id = useId();
  const choices = question.type === 'MULTIPLE_CHOICE' ? question.options.map((text, i) => ({ value: String(i), text })) : question.type === 'TRUE_FALSE' ? [{ value: 'true', text: t('quiz.true') }, { value: 'false', text: t('quiz.false') }] : null;
  const legend = (
    <>
      <span className="mb-1 flex justify-between gap-4 text-sm text-muted"><span>{t('quiz.questionNumber', { number })}</span><span>{n('count.marks', question.marks)}</span></span>
      <span className="block text-[17px] leading-relaxed font-medium whitespace-pre-line text-navy">{question.text}</span>
    </>
  );
  if (choices) {
    return (
      <fieldset disabled={disabled}>
        <legend className="mb-4 block w-full">{legend}</legend>
        <div className="space-y-2">
          {choices.map((choice) => (
            <label key={choice.value} className="flex cursor-pointer items-start gap-3 rounded-md border border-[#b9b2a3] bg-white px-4 py-3 transition-colors hover:border-navy has-checked:border-teal has-checked:bg-teal-wash has-disabled:cursor-default">
              <input type="radio" name={id} value={choice.value} checked={value === choice.value} onChange={() => onChange(choice.value)} className="mt-1 size-4 shrink-0 accent-teal" />
              <span>{choice.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="mb-4 block">{legend}</label>
      {question.type === 'WRITTEN'
        ? <textarea id={id} rows={6} className="field leading-relaxed" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} placeholder={t('quiz.yourAnswer')} />
        : <input id={id} className="field max-w-sm" value={value} disabled={disabled} autoComplete="off" inputMode={question.type === 'NUMERIC' ? 'decimal' : 'text'} onChange={(e) => onChange(e.target.value)} placeholder={t(question.type === 'NUMERIC' ? 'quiz.number' : 'quiz.yourAnswer')} />}
    </div>
  );
}

export function useReadableAnswer() {
  const { t } = useI18n();
  return (question: Pick<Question, 'type' | 'options'>, response: string) => {
    if (!response.trim()) return t('result.noAnswer');
    if (question.type === 'MULTIPLE_CHOICE') return question.options[Number(response)] ?? response;
    if (question.type === 'TRUE_FALSE') return t(response === 'true' ? 'quiz.true' : 'quiz.false');
    if (question.type === 'SHORT_ANSWER') return response.split('|')[0]!;
    return response;
  };
}

export function Verdict({ correct, label }: { correct: boolean; label?: string }) {
  const { t } = useI18n();
  return <span className={`inline-flex items-center gap-1.5 text-[15px] font-semibold ${correct ? 'text-teal-dark' : 'text-brick'}`}>{correct ? <Check className="size-4.5" aria-hidden /> : <X className="size-4.5" aria-hidden />}{label ?? t(correct ? 'result.correct' : 'result.wrong')}</span>;
}
