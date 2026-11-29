import { ReactNode } from 'react'
import { HeroPageTemplate } from '../components/templates/HeroPageTemplate'
import { OPT_OUT_HASH } from '../hooks/useHashRoute'
import { MAX_AGE, MIN_AGE, MIN_WEIGHT_KG } from '../domain/eligibility'

type Faq = { id: string; question: string; answer: ReactNode }

const kbd = (key: string) => <kbd className="font-sans font-bold text-slate-900 border-2 border-slate-300 rounded-md px-1.5">{key}</kbd>

/** Short FAQ (Nielsen heuristic 10, Titan #948): task-oriented, concrete steps, with sources. */
const FAQ: Faq[] = [
  {
    id: 'o-que-e',
    question: 'O que é esta pré-triagem?',
    answer: (
      <>
        Algumas perguntas rápidas para saber se você pode se cadastrar como doador. Ela <strong>não substitui</strong> a
        triagem feita pelo hemocentro no dia da doação.
      </>
    )
  },
  {
    id: 'tempo',
    question: 'Quanto tempo leva?',
    answer: 'Cerca de 3 minutos: de 9 a 17 perguntas, uma por tela, conforme as suas respostas.'
  },
  {
    id: 'errei',
    question: 'Errei uma resposta. E agora?',
    answer: (
      <>
        Use <strong>Voltar</strong> para ir à pergunta anterior: as respostas ficam guardadas. No cadastro, abra
        <strong> Suas respostas da triagem</strong> e toque em <strong>Alterar</strong>. <strong>Recomeçar</strong> apaga
        tudo, por isso pede confirmação antes.
      </>
    )
  },
  {
    id: 'quem-pode',
    question: 'Quem pode doar sangue?',
    answer: `Em geral, pessoas de ${MIN_AGE} a ${MAX_AGE} anos, com pelo menos ${MIN_WEIGHT_KG} kg e em boa saúde (de ${MIN_AGE} a 17 anos, com autorização do responsável). Fonte: Ministério da Saúde e Portaria de Consolidação MS nº 5/2017.`
  },
  {
    id: 'por-que',
    question: 'Por que vocês perguntam sobre a minha saúde?',
    answer: 'Para proteger você e quem vai receber o sangue. Em cada pergunta, toque em "Por que perguntamos isso?" para ver o motivo e a fonte.'
  },
  {
    id: 'dados',
    question: 'O que acontece com os meus dados?',
    answer: (
      <>
        Só guardamos nome, telefone, local, tipo sanguíneo (se informar) e um resumo da triagem, para o hemocentro chamar
        você pelo WhatsApp. Respostas sobre condições definitivas não são enviadas. Para cancelar, responda{' '}
        <strong>SAIR</strong> no WhatsApp ou use{' '}
        <a href={OPT_OUT_HASH} className="font-semibold text-[#1d4ed8] underline underline-offset-4">
          Não quero mais receber mensagens
        </a>
        .
      </>
    )
  },
  {
    id: 'teclado',
    question: 'Posso responder só com o teclado?',
    answer: (
      <>
        Sim. {kbd('Tab')} passa de um item a outro, {kbd('Espaço')} marca a opção, {kbd('1')} a {kbd('9')} escolhem a
        opção pelo número e {kbd('Enter')} continua.
      </>
    )
  }
]

/** `#/ajuda`: help and FAQ. The flow state is kept, so "Voltar" returns to the same point. */
export function HelpPage() {
  return (
    <HeroPageTemplate title="Ajuda e dúvidas frequentes" subtitle="Respostas curtas para as dúvidas mais comuns">
      <div className="space-y-6" data-tour="faq" data-testid="faq">
        {FAQ.map((item) => (
          <section key={item.id} aria-labelledby={`faq-${item.id}`} className="border-b-2 border-slate-100 pb-6 space-y-2">
            <h2 id={`faq-${item.id}`} className="text-2xl font-bold text-slate-900">
              {item.question}
            </h2>
            <p className="text-xl text-slate-700 leading-relaxed">{item.answer}</p>
          </section>
        ))}
      </div>
      <a
        href="#/"
        data-tour="help-back"
        className="inline-flex items-center min-h-[56px] text-xl font-semibold text-[#1d4ed8] underline underline-offset-4 rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2"
      >
        Voltar para onde eu estava
      </a>
    </HeroPageTemplate>
  )
}
