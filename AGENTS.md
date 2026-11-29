# AGENTS.md - hemo-conecta

Este repositório segue os princípios do Titan Ecosystem e é a landing page de admissão de usuários possíveis doadores de sangue.

Ver `PRINCIPLES.md` para modo de trabalho, qualidade e governança.

## Convenções
- TypeScript strict
- Atomic Design: atoms/molecules/organisms/templates/pages
- Mensagens UI em português, código em inglês
- TailwindCSS 4 com `@import "tailwindcss"` e configuração em `tailwind.config.js`
- Cor primária registrada no tema: `primary: '#2563eb'`
- Acessibilidade universal: tamanhos mínimos text-xl, botões min-h-[56px], contraste alto, espaçamento generoso
- Tokens legados em `src/styles/tokens.css` mantidos para referência

## Estrutura atual
```
src/
  components/
    atoms/        Button, Container
    molecules/    ButtonRow
    organisms/    ScreeningQuestion, ScreeningInterruption
    templates/    HeroPageTemplate, StepTemplate
  contexts/      FlowContext (respostas tipadas + avisos + dados de contato)
  domain/
    eligibility/ regras puras de elegibilidade (sem React)
      types.ts       Answers, Question, Evaluation { outcome, reason, returnDate?, notice? }
      questions.ts   perguntas, condições (appliesTo) e regras com fonte
      evaluator.ts   evaluateAnswer, evaluateScreening, navegação, validateInput
      dates.ts       datas ISO puras e formatação pt-BR
      *.test.ts      testes vitest de cada regra e limite
  hooks/         useFlow
  utils/         share.ts (links wa.me e mensagens de convite) + teste
  pages/         WelcomePage, ScreeningPage, ResultPage
  styles/        tokens.css
  index.css      Tailwind entry
  App.tsx
  main.tsx
nginx/
  default.conf     nginx da imagem: index.html/fallback SPA no-cache, /assets/ imutável (porta 80)
scripts/
  check-nginx-headers.sh  builda a imagem, sobe contêiner descartável e confere Cache-Control
e2e/
  triagem.spec.ts  Playwright (desktop 1440x900 e iPhone 13)
  shots/           capturas geradas (ignoradas no git): <desktop|mobile>/NN-nome.png + NN-nome.png.title
```

## Scripts
- `npm run dev`       → Vite dev server
- `npm run build`     → `tsc --noEmit` + build de produção
- `npm run lint`      → ESLint
- `npm test`          → testes unitários (vitest, apenas `src/`)
- `npm run e2e`       → Playwright local (requer navegadores instalados)
- `npm run e2e:shots` → Playwright na imagem Docker `mcr.microsoft.com/playwright:v1.65.1-noble`, gera `e2e/shots/` (substitui `node_modules` do host; rode `npm ci` depois)
- `npm run check:nginx` → builda a imagem de produção e confere os cabeçalhos Cache-Control com curl

## Fluxo de trabalho
- Fluxo guiado por `FlowContext` e `useFlow` para admissão de doadores
- Jornada: `WelcomePage` → `ScreeningPage` → `ResultPage`
- `WelcomePage` landing de captação com layout duas colunas
- Triagem em funil de descarte rápido, uma pergunta por tela, com interrupção imediata em caso de inelegibilidade
- **Regras de elegibilidade vivem em `src/domain/eligibility/`** (puras e testadas); a UI não contém regras. Árvore completa e fontes em `FLOW.md`
- Cada regra tem comentário/campo `source` com a fonte (Portaria de Consolidação MS nº 5/2017 Anexo IV, orientação MS, ANVISA); pontos incertos vão para "A confirmar com o hemocentro" em `FLOW.md`, nunca números inventados
- **Regra de interrupção**: resposta inelegível interrompe o fluxo com explicação empática, indicando impedimento temporário (com data de retorno em pt-BR quando possível) ou definitivo
- Avisos não bloqueantes (ex.: 16–17 anos) aparecem na pergunta e no `ResultPage`
- **Coleta de dados apenas após aprovação total**: Nome completo, CEP/Bairro/Cidade, Telefone com DDD
- Páginas seguem `HeroPageTemplate` com layout fluido duas colunas
- Cores: usar valores explícitos (`#2563eb`, `border-[#2563eb]`); a classe `primary` do `tailwind.config.js` não é gerada pelo Tailwind 4. Nunca usar `style` inline para cor de botão (anula as variantes `disabled:`/`hover:`)
- Estados visuais precisam ser inequívocos: opção selecionada com borda 3px `#2563eb`, fundo `#dbeafe`, negrito e check; botões desabilitados cinza com `cursor-not-allowed`
- Progresso da triagem: "Pergunta N" sem total e barra via `screeningProgress` (ver FLOW.md)
- Telas de interrupção convidam a ajudar de outro jeito (WhatsApp); nunca repetir a resposta sensível
- Capturas e2e usam `animations: 'disabled'` para registrar o estado final (sem transições pela metade)

## Governança de artefatos
- Após cada pedido/entrega, atualizar `AGENTS.md`, `CHANGELOG.md` e `AI_USAGE.md`
- `AGENTS.md` deve refletir convenções, estrutura atual e padrões de nomenclatura
- `CHANGELOG.md` deve registrar alterações em [Unreleased] e versões concluídas
- `AI_USAGE.md` deve registrar: o que foi pedido, como foi pedido e o que foi entregue
- Código em inglês, textos de UI em português
- Validação obrigatória: `npm run lint`, `npm test`, `npm run build` e `npm run e2e:shots` sem erros

