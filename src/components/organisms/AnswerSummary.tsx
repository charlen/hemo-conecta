import { answerSummary, type Answers, type QuestionId } from '../../domain/eligibility'
import { LinkButton } from '../atoms/Button'

type AnswerSummaryProps = {
  answers: Answers
  onEdit: (questionId: QuestionId) => void
  defaultOpen?: boolean
}

/**
 * "Suas respostas da triagem" on the registration form (Nielsen heuristics 3 and 6,
 * Titan #948): the person reviews every answer before registering, without having to
 * remember them, and "Alterar" opens that question with the others kept.
 */
export function AnswerSummary({ answers, onEdit, defaultOpen = false }: AnswerSummaryProps) {
  const lines = answerSummary(answers)
  if (lines.length === 0) return null
  return (
    <details open={defaultOpen} data-tour="answers-summary" data-testid="answers-summary" className="group rounded-2xl border-2 border-slate-200 bg-white">
      <summary className="flex items-center justify-between gap-4 min-h-[64px] px-6 py-3 cursor-pointer rounded-2xl text-xl font-bold text-slate-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 list-none [&::-webkit-details-marker]:hidden">
        <span>
          Suas respostas da triagem ({lines.length})
          <span className="block text-lg font-normal text-slate-700">Confira antes de enviar e altere o que precisar</span>
        </span>
        <span aria-hidden="true" className="text-2xl text-[#1d4ed8] transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <dl className="divide-y divide-slate-200 border-t-2 border-slate-200 px-6">
        {lines.map((line) => (
          <div key={line.questionId} className="py-3">
            <dt className="text-lg text-slate-700">{line.label}</dt>
            <dd className="flex flex-wrap items-center justify-between gap-x-4">
              <span className="text-xl font-semibold text-slate-900">{line.value}</span>
              <LinkButton onClick={() => onEdit(line.questionId)}>
                Alterar<span className="sr-only"> resposta: {line.label}</span>
              </LinkButton>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
