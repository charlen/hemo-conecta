import type { QuestionId } from '../domain/eligibility'

/**
 * Steps of the presentation tour (Titan #948): Nielsen's 10 usability heuristics shown on
 * the real screens of the landing. Pure data; the engine is in HeuristicsTour.tsx and the
 * screens are built by tourScreens.ts. Every `target` is a `data-tour` id in src/.
 */

export type HeuristicNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

/** Names used in the course (pt-BR), exactly. */
export const HEURISTICS: Record<HeuristicNumber, string> = {
  1: 'Visibilidade do status do sistema',
  2: 'Correspondência entre o sistema e o mundo real',
  3: 'Controle e liberdade do usuário',
  4: 'Consistência e padrões',
  5: 'Prevenção de erros',
  6: 'Reconhecimento em vez de memorização',
  7: 'Flexibilidade e eficiência de uso',
  8: 'Estética e design minimalista',
  9: 'Ajudar os usuários a reconhecer, diagnosticar e se recuperar de erros',
  10: 'Ajuda e documentação'
}

export const HEURISTIC_NUMBERS = Object.keys(HEURISTICS).map(Number) as HeuristicNumber[]

/** Screen the tour opens before highlighting the target (driven with demo answers). */
export type TourScreen =
  | { kind: 'welcome' }
  | {
      kind: 'question'
      questionId: QuestionId
      /** Value typed/selected in the question. */
      draft?: string | boolean
      showError?: boolean
      openWhy?: boolean
      /** As if the person came from "Alterar" in the answer summary. */
      editing?: boolean
    }
  | { kind: 'interruption' }
  | { kind: 'form'; contact?: 'empty' | 'filled' | 'invalid'; openSummary?: boolean }
  | { kind: 'success' }
  | { kind: 'optout' }
  | { kind: 'help' }

export type TourStep = {
  id: string
  heuristic: HeuristicNumber
  title: string
  screen: TourScreen
  /** How to reach the screen by hand (pt-BR). */
  how: string
  /** `data-tour` id of the highlighted element. */
  target: string
  /** Used when the target is hidden on this screen size (e.g. shortcut hint on phones). */
  fallbackTarget?: string
  /** What the person experiences (pt-BR). */
  ux: string
  /** Where in the code and which technique (pt-BR). */
  technical: string
}

const HOW_QUESTION = 'Toque em "Iniciar triagem" e responda até chegar a esta pergunta.'
const HOW_FORM = 'Responda a triagem até o fim sem impedimento definitivo.'

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'boas-vindas-acao',
    heuristic: 8,
    title: 'Uma ação principal na boas-vindas',
    screen: { kind: 'welcome' },
    how: 'Abra a página inicial.',
    target: 'welcome-cta',
    ux: 'A página tem uma mensagem curta e um único botão em destaque, "Iniciar triagem". Logo abaixo, uma linha diz quanto tempo leva.',
    technical: 'WelcomePage.tsx: hierarquia visual com um só Button variant="primary"; textos secundários em slate-600; a foto fica no painel lateral, separada da ação.'
  },
  {
    id: 'boas-vindas-ajuda',
    heuristic: 10,
    title: 'Ajuda antes de começar',
    screen: { kind: 'welcome' },
    how: 'Abra a página inicial.',
    target: 'help-link',
    ux: '"Dúvidas frequentes" responde o que é a pré-triagem, quanto tempo leva, como corrigir respostas e o que acontece com os dados.',
    technical: 'HelpLink.tsx → rota #/ajuda (useHashRoute, sem dependência de roteador); HelpPage.tsx com perguntas curtas em <section> + h2. O estado do fluxo é mantido.'
  },
  {
    id: 'triagem-progresso',
    heuristic: 1,
    title: 'Onde estou e quanto falta',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION,
    target: 'progress',
    ux: '"Passo 2 de 3", a barra de progresso e "Pergunta 1" mostram em que ponto da jornada a pessoa está. A barra só avança, mesmo quando uma resposta pula perguntas.',
    technical: 'StepTemplate.tsx: role="progressbar" com aria-valuenow; screeningProgress() em evaluator.ts usa a posição na ordem fixa das 17 perguntas (sem total que muda).'
  },
  {
    id: 'triagem-uma-pergunta',
    heuristic: 8,
    title: 'Uma pergunta por tela',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION,
    target: 'question',
    ux: 'Cada tela tem só a pergunta, as opções e a explicação recolhida. Nada compete com a decisão do momento.',
    technical: 'ScreeningPage.tsx renderiza uma Question por vez; a ajuda fica em <details> fechado; perguntas do dia da doação saíram da triagem (Titan #936).'
  },
  {
    id: 'triagem-opcoes',
    heuristic: 4,
    title: 'Opções com o mesmo visual em todo o site',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION,
    target: 'options',
    ux: 'A opção marcada tem borda azul grossa, fundo azul-claro, negrito e um check. O mesmo padrão aparece no tipo sanguíneo do cadastro.',
    technical: 'Átomo OptionButton.tsx (aria-pressed, data-selected) reutilizado por ScreeningQuestion.tsx e BloodTypeField.tsx; tokens de cor explícitos (#2563eb, #dbeafe).'
  },
  {
    id: 'triagem-atalhos',
    heuristic: 7,
    title: 'Atalhos de teclado para quem tem pressa',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION + ' Use um computador com teclado.',
    target: 'shortcuts-hint',
    fallbackTarget: 'options',
    ux: 'Teclas 1, 2, 3… escolhem a opção e Enter continua. Cada opção mostra a sua tecla; no celular a dica some para não poluir a tela.',
    technical: 'ScreeningPage.tsx: listener de keydown ignora campos, botões e diálogos abertos; OptionButton.tsx mostra <kbd> (md+) e expõe aria-keyshortcuts.'
  },
  {
    id: 'triagem-por-que',
    heuristic: 10,
    title: '"Por que perguntamos isso?" em cada pergunta',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino', openWhy: true },
    how: HOW_QUESTION + ' Toque em "Por que perguntamos isso?".',
    target: 'why',
    ux: 'Uma explicação curta, no momento da dúvida, com a fonte oficial (Ministério da Saúde, Portaria de Consolidação nº 5/2017).',
    technical: 'Campo why em cada Question (questions.ts) e sourceLabel() em summary.ts; <details>/<summary> nativo (teclado e leitor de tela sem JavaScript extra).'
  },
  {
    id: 'triagem-voltar',
    heuristic: 3,
    title: '"Voltar" sem perder respostas',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION,
    target: 'back',
    ux: 'Voltar leva à pergunta anterior com a resposta já marcada. Do cadastro, Voltar abre a última pergunta, não a primeira.',
    technical: 'previousQuestion() em evaluator.ts; FlowContext guarda answers e resume (pergunta atual), então a ScreeningPage remonta no mesmo ponto.'
  },
  {
    id: 'triagem-recomecar',
    heuristic: 5,
    title: 'Recomeçar pede confirmação',
    screen: { kind: 'question', questionId: 'sex', draft: 'Feminino' },
    how: HOW_QUESTION,
    target: 'restart',
    ux: '"Recomeçar" apaga tudo, por isso pergunta antes: "Recomeçar a triagem?" com o foco em "Não, continuar daqui".',
    technical: 'ConfirmDialog.tsx sobre <dialog> nativo com showModal() (página inerte, Esc cancela, role="alertdialog"); FlowContext.restart() limpa o estado.'
  },
  {
    id: 'triagem-erro-numero',
    heuristic: 9,
    title: 'Erro que diz o que houve e como corrigir',
    screen: { kind: 'question', questionId: 'age', draft: '200', showError: true },
    how: HOW_QUESTION + ' Digite 200 na idade e toque em Continuar.',
    target: 'question-error',
    ux: 'Em vez de "valor inválido": "O valor 200 está fora do esperado: informe um número entre 1 e 120 anos."',
    technical: 'validateInput() em evaluator.ts devolve mensagens com problema + correção; ScreeningQuestion.tsx usa role="alert", aria-invalid e aria-describedby.'
  },
  {
    id: 'triagem-peso',
    heuristic: 2,
    title: 'Unidades e números do jeito brasileiro',
    screen: { kind: 'question', questionId: 'weight', draft: '62,5' },
    how: HOW_QUESTION,
    target: 'number-input',
    ux: 'O peso aceita vírgula decimal ("62,5") e mostra "kg" ao lado; o teclado do celular já abre numérico.',
    technical: 'ScreeningQuestion.tsx: inputMode="decimal", unidade da Question; fromDraft() em ScreeningPage.tsx troca a vírgula por ponto só internamente.'
  },
  {
    id: 'triagem-data',
    heuristic: 5,
    title: 'Datas: calendário e nada no futuro',
    screen: { kind: 'question', questionId: 'lastDonationDate' },
    how: HOW_QUESTION + ' Responda que já doou.',
    target: 'date-input',
    ux: 'O calendário do aparelho não deixa escolher datas futuras, e a ajuda sugere uma data aproximada quando a pessoa não lembra o dia.',
    technical: 'ScreeningQuestion.tsx: <input type="date" max={today}>; validateInput() recusa datas inexistentes (31/02) e futuras.'
  },
  {
    id: 'triagem-opcoes-descritivas',
    heuristic: 2,
    title: 'Opções que dizem o que significam',
    screen: { kind: 'question', questionId: 'tattoo', draft: false },
    how: HOW_QUESTION,
    target: 'options',
    ux: 'Em vez de "Sim/Não", a pessoa lê "Sim, fiz" ou "Não fiz nenhum deles": sem confusão com a negação da pergunta.',
    technical: 'options(yes, no) em questions.ts com rótulos descritivos (Titan #937); o e2e garante que não existe botão só "Sim".'
  },
  {
    id: 'interrupcao-motivo',
    heuristic: 9,
    title: 'Interrupção explica o motivo e o caminho',
    screen: { kind: 'interruption' },
    how: 'Na pergunta de peso, informe 45 kg.',
    target: 'interruption-reason',
    ux: 'A tela diz por que a doação não é possível agora, em linguagem simples, e o que muda isso ("Se o seu peso chegar a 50 kg, você poderá doar").',
    technical: 'Evaluation.reason por regra em questions.ts (fonte no campo source); ScreeningInterruption.tsx move o foco para o título.'
  },
  {
    id: 'interrupcao-convite',
    heuristic: 2,
    title: 'Linguagem acolhedora, sem jargão',
    screen: { kind: 'interruption' },
    how: 'Na pergunta de peso, informe 45 kg.',
    target: 'interruption-help',
    ux: '"Você ainda pode salvar vidas": a tela convida a ajudar compartilhando a campanha, em vez de um "inapto" seco.',
    technical: 'ScreeningInterruption.tsx + ShareLinks.tsx (wa.me com mensagem pt-BR de utils/share.ts); nunca repete a resposta sensível.'
  },
  {
    id: 'interrupcao-saidas',
    heuristic: 3,
    title: 'Saídas claras: corrigir ou recomeçar',
    screen: { kind: 'interruption' },
    how: 'Na pergunta de peso, informe 45 kg.',
    target: 'interruption-actions',
    ux: 'Errou o peso? "Corrigir resposta" volta à pergunta com o valor digitado. "Voltar ao início" recomeça.',
    technical: 'ScreeningPage.tsx guarda a pergunta que interrompeu (questionId) e reabre exatamente ela no onReview.'
  },
  {
    id: 'cadastro-disponibilidade',
    heuristic: 1,
    title: 'Resultado da triagem em destaque',
    screen: { kind: 'form', contact: 'filled' },
    how: HOW_FORM + ' (exemplo: última doação há 30 dias e tatuagem há 3 meses).',
    target: 'availability',
    ux: '"Disponível para doar a partir de <data>" com o motivo de cada prazo: a pessoa sabe o resultado antes de deixar os dados.',
    technical: 'evaluateScreening() acumula deferrals e devolve availableFrom = latestDate(); ResultPage.tsx mostra a data com formatDatePtBR().'
  },
  {
    id: 'cadastro-resumo',
    heuristic: 6,
    title: 'Resumo das respostas antes de enviar',
    screen: { kind: 'form', contact: 'filled', openSummary: true },
    how: HOW_FORM + ' Abra "Suas respostas da triagem".',
    target: 'answers-summary',
    ux: 'Todas as respostas aparecem com rótulos curtos ("Idade: 34 anos"), sem a pessoa precisar lembrar o que respondeu. Cada linha tem "Alterar".',
    technical: 'AnswerSummary.tsx com <details>, <dl> e answerSummary()/formatAnswer() em summary.ts (só perguntas que se aplicam); "Alterar" tem nome acessível completo.'
  },
  {
    id: 'alterar-direto',
    heuristic: 7,
    title: '"Alterar" volta direto ao cadastro',
    screen: { kind: 'question', questionId: 'age', editing: true },
    how: HOW_FORM + ' Em "Suas respostas da triagem", toque em "Alterar" na idade.',
    target: 'editing-notice',
    ux: 'Depois de alterar, a pessoa não refaz a triagem inteira: só vê as perguntas novas que a resposta abriu e volta ao cadastro.',
    technical: 'FlowContext.editing + nextUnansweredQuestion() em evaluator.ts; finish() reavalia tudo (uma idade nova pode interromper).'
  },
  {
    id: 'alterar-lembrado',
    heuristic: 6,
    title: 'A resposta anterior já vem preenchida',
    screen: { kind: 'question', questionId: 'age', editing: true },
    how: HOW_FORM + ' Em "Suas respostas da triagem", toque em "Alterar" na idade.',
    target: 'number-input',
    ux: 'O campo abre com "34": basta corrigir, sem lembrar nem redigitar o resto.',
    technical: 'toDraft() em ScreeningPage.tsx converte a resposta guardada (FlowContext.answers) para o campo.'
  },
  {
    id: 'cadastro-telefone',
    heuristic: 5,
    title: 'Máscara de telefone e CEP',
    screen: { kind: 'form', contact: 'filled' },
    how: HOW_FORM,
    target: 'phone',
    ux: 'A pessoa digita só números e o campo vira "(81) 98888-7777"; o CEP vira "50030-230". Letras e dígitos a mais não entram.',
    technical: 'formatPhone() e formatLocation() em utils/masks.ts (sem separador no fim, Backspace sempre apaga um número); maxLength e type="tel".'
  },
  {
    id: 'cadastro-erro-telefone',
    heuristic: 9,
    title: 'Erro no campo, com exemplo de correção',
    screen: { kind: 'form', contact: 'invalid' },
    how: HOW_FORM + ' Digite um telefone curto e saia do campo.',
    target: 'phone',
    ux: '"Telefone incompleto: informe o DDD (2 números) e o número (8 ou 9 números), por exemplo (81) 98888-7777." O campo fica vermelho.',
    technical: 'phoneError() em utils/masks.ts no onBlur e no envio; TextField.tsx liga a mensagem por aria-describedby e aria-invalid; o foco vai ao primeiro campo com erro.'
  },
  {
    id: 'cadastro-tipo-sanguineo',
    heuristic: 4,
    title: 'O mesmo componente de escolha no cadastro',
    screen: { kind: 'form', contact: 'filled' },
    how: HOW_FORM,
    target: 'blood-type',
    ux: 'O tipo sanguíneo usa exatamente o visual das opções da triagem; "Não sei" já vem marcado, então o campo é opcional de verdade.',
    technical: 'BloodTypeField.tsx com OptionButton size="compact"; leitores de tela ouvem "AB+ (AB positivo)".'
  },
  {
    id: 'cadastro-ajuda-recomecar',
    heuristic: 4,
    title: 'Ajuda e Recomeçar sempre no mesmo lugar',
    screen: { kind: 'form', contact: 'filled' },
    how: HOW_FORM,
    target: 'form-restart',
    ux: '"Ajuda" e "Recomeçar" ficam no topo da triagem e do cadastro, com o mesmo estilo; Voltar sempre à esquerda e a ação principal à direita.',
    technical: 'HelpLink.tsx e LinkButton (Button.tsx) reutilizados; ButtonRow.tsx padroniza a ordem dos botões.'
  },
  {
    id: 'cadastro-enviar',
    heuristic: 5,
    title: 'Enviar só quando está tudo certo',
    screen: { kind: 'form', contact: 'filled' },
    how: HOW_FORM,
    target: 'submit',
    ux: '"Confirmar cadastro" fica cinza até a autorização ser marcada, e a frase abaixo diz o que falta. No modo apresentação o envio é só simulado.',
    technical: 'ResultPage.tsx: disabled + aria-describedby="submit-hint"; checkContact() antes do envio; usePresentation().active intercepta o submit (nada chega a /api/v1/donors).'
  },
  {
    id: 'sucesso-status',
    heuristic: 1,
    title: 'Confirmação clara do envio',
    screen: { kind: 'success' },
    how: HOW_FORM + ' Preencha os dados, marque a autorização e confirme.',
    target: 'success-status',
    ux: 'Enquanto envia, o botão diz "Enviando cadastro…"; depois, "Obrigado! Seus dados chegaram ao hemocentro" com o número que vai receber o WhatsApp.',
    technical: 'RegistrationSuccess.tsx: role="status" e foco no título; aria-busy no botão durante o envio; sem alert().'
  },
  {
    id: 'sucesso-sair',
    heuristic: 3,
    title: 'Desistir é fácil e está à vista',
    screen: { kind: 'success' },
    how: HOW_FORM + ' Preencha os dados, marque a autorização e confirme.',
    target: 'success-optout',
    ux: 'A pessoa pode parar de receber mensagens quando quiser: responder SAIR no WhatsApp ou usar a página "Não quero mais receber mensagens".',
    technical: 'Link para #/sair (OptOutPage.tsx, POST /api/v1/donors/opt-out) com confirmação neutra que não revela se o número existe.'
  },
  {
    id: 'ajuda-faq',
    heuristic: 10,
    title: 'Dúvidas frequentes curtas e orientadas à tarefa',
    screen: { kind: 'help' },
    how: 'Toque em "Ajuda" ou "Dúvidas frequentes".',
    target: 'faq',
    ux: 'Respostas de uma ou duas frases: o que é, quanto tempo leva, como corrigir, quem pode doar, dados e teclado. "Voltar para onde eu estava" retoma o fluxo.',
    technical: 'HelpPage.tsx (#/ajuda) usa as constantes do domínio (MIN_AGE, MAX_AGE, MIN_WEIGHT_KG) para nunca divergir das regras.'
  }
]

/** Indexes of the steps of each heuristic, in tour order. */
export function stepsByHeuristic(steps: readonly TourStep[] = TOUR_STEPS): Record<HeuristicNumber, number[]> {
  const index = Object.fromEntries(HEURISTIC_NUMBERS.map((h) => [h, [] as number[]])) as unknown as Record<HeuristicNumber, number[]>
  steps.forEach((step, i) => index[step.heuristic].push(i))
  return index
}
