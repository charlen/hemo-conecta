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
    atoms/        Button (forwardRef) + LinkButton (ação secundária em texto, ex.: "Recomeçar"), Container, SkipLink ("Pular para o conteúdo" → foca `<main id="conteudo">`, Titan #811), OptionButton (opção com check e aria-pressed: `regular` na triagem, `compact` em grade; `shortcut` mostra a tecla em `<kbd>` md+ e `aria-keyshortcuts`)
    molecules/    BloodTypeField (tipo sanguíneo opcional, Titan #815), ButtonRow, ConfirmDialog (`<dialog>` modal, `role="alertdialog"`, foco na opção segura, Esc cancela), HelpLink (→ `#/ajuda`), ShareLinks (wa.me), TextField (rótulo + dica + erro inline, `tour` = data-tour), DataUseNotice ("Como usamos seus dados")
    organisms/    ScreeningQuestion ("Por que perguntamos isso?", dica de atalhos), ScreeningInterruption, RegistrationSuccess, AnswerSummary ("Suas respostas da triagem" com "Alterar")
    templates/    HeroPageTemplate, StepTemplate (step/total opcionais: sem contador/barra fora da jornada)
  contexts/      FlowContext (respostas tipadas + avisos + dados de contato; `resume`/`editing`/`entry`, `jump`, `restart`, `mountKey`)
  domain/
    eligibility/ regras puras de elegibilidade (sem React)
      types.ts       Answers, Question, Evaluation { outcome: eligible|deferred|temporary|permanent, title?, availableFrom?, availabilityNote?, notice?, invitation? }, Deferral
      questions.ts   17 perguntas, condições (appliesTo) e regras com fonte
      evaluator.ts   evaluateAnswer, evaluateScreening (acumula deferrals), interrupts, summarizeDeferrals, navegação, validateInput
      donationDay.ts DONATION_DAY_TIPS: dicas "No dia da doação" com fonte
      summary.ts     answerSummary/formatAnswer (resumo do cadastro) e sourceLabel (fonte por extenso)
      dates.ts       datas ISO puras, latestDate e formatação pt-BR
      *.test.ts      testes vitest de cada regra e limite
  hooks/         useFlow, useHashRoute (rota por hash, OPT_OUT_HASH = '#/sair', HELP_HASH = '#/ajuda')
  presentation/  modo apresentação (Titan #948): session.ts (token → `{exp}` em sessionStorage), PresentationContext, PresentationGatePage (`#/apresentacao?t=`), PresentationLayer (botões flutuantes), HeuristicsTour (motor do tour), tourSteps.ts (passos em dados), tourScreens.ts (telas com respostas fictícias) + testes
  services/      metrics.ts: track(event, step?) contador de funil sem PII (Titan #817) + testes; donorApi.ts: buildDonorPayload, registerDonor, optOut, CONSENT_TEXT(_VERSION), mapeamento de erros + testes
  utils/         share.ts (links wa.me e mensagens de convite), masks.ts (telefone, CEP, checagens do contato) + testes
  pages/         WelcomePage, ScreeningPage, ResultPage (cadastro + envio + sucesso), OptOutPage (#/sair), HelpPage (#/ajuda)
  vite-env.d.ts  tipos de import.meta.env (VITE_API_BASE, VITE_METRICS_ENABLED)
  styles/        tokens.css
  index.css      Tailwind entry
  App.tsx
  main.tsx
nginx/
  default.conf     template nginx (envsubst na subida): index.html/fallback SPA no-cache, /assets/ imutável, proxy /api/ → ${HEMO_API_UPSTREAM} no-store (porta 80)
public/          hero.jpeg, og-image.png (1200x630), favicon.svg, apple-touch-icon.png, robots.txt, sitemap.xml
docs/
  acessibilidade-wcag22.md  checklist WCAG 2.2 AA com status por item (Titan #811)
  heuristicas-nielsen.md    auditoria das 10 heurísticas de Nielsen com status e lacunas (Titan #948)
scripts/
  og/              og-image.html + generate.mjs: regera og-image.png e apple-touch-icon.png (Playwright em Docker)
  check-nginx-headers.sh  builda a imagem, sobe contêineres descartáveis (upstream de teste) e confere Cache-Control e o proxy /api/
e2e/
  triagem.spec.ts  Playwright (desktop 1440x900 e iPhone 13)
  acessibilidade.spec.ts  axe-core (WCAG 2.2 AA) nas telas-chave, teclado, skip link, movimento reduzido
  seo-metricas.spec.ts    meta tags/OG/JSON-LD, robots/sitemap e funil de métricas sem PII
  heuristicas.spec.ts     ajuda, atalhos, erros, Recomeçar, resumo/Alterar, máscaras (Titan #948)
  apresentacao.spec.ts    modo apresentação e tour (endpoint de verificação simulado)
  helpers.ts              shot, audit (axe), start/choose/fill/reachForm dos specs novos
  shots/           capturas geradas (ignoradas no git): <desktop|mobile>/NN-nome.png + NN-nome.png.title
```

## Scripts
- `npm run dev`       → Vite dev server
- `npm run build`     → `tsc --noEmit` + build de produção
- `npm run lint`      → ESLint
- `npm test`          → testes unitários (vitest, apenas `src/`)
- `npm run e2e`       → Playwright local (requer navegadores instalados)
- `npm run e2e:shots` → Playwright na imagem Docker `mcr.microsoft.com/playwright:v1.65.1-noble`, gera `e2e/shots/` (substitui `node_modules` do host; rode `npm ci` depois)
- `npm run check:nginx` → builda a imagem de produção e confere com curl os cabeçalhos Cache-Control e o proxy `/api/` (Host, CF-Connecting-IP, X-Forwarded-For, no-store, 16 KB, 502 sem upstream)

## Fluxo de trabalho
- Fluxo guiado por `FlowContext` e `useFlow` para admissão de doadores
- Jornada: `WelcomePage` → `ScreeningPage` → `ResultPage`; `#/sair` → `OptOutPage` (estado do fluxo mantido)
- `WelcomePage` landing de captação com layout duas colunas
- A landing **cadastra** para o hemocentro chamar depois; não é o dia da doação. Triagem com uma pergunta por tela, sem perguntas sobre condições do dia (sono, álcool, gripe, dentista): elas são dicas "No dia da doação" no cadastro (Titan #936)
- **Regras de elegibilidade vivem em `src/domain/eligibility/`** (puras e testadas); a UI não contém regras. Árvore completa e fontes em `FLOW.md`
- Cada regra tem comentário/campo `source` com a fonte (Portaria de Consolidação MS nº 5/2017 Anexo IV, orientação MS, ANVISA); pontos incertos vão para "A confirmar com o hemocentro" em `FLOW.md`, nunca números inventados
- **Regra de adiamento**: impedimento temporário com data (`deferred`) não interrompe; os prazos se acumulam e o cadastro mostra "Disponível para doar a partir de <data>" (a mais distante); gestação cadastra sem data
- **Regra de interrupção**: só `temporary` (menor de 16, menos de 50 kg) e `permanent` (70+, 61+ sem doação anterior, condição definitiva) encerram sem cadastro, com convite para ajudar
- **Perguntas sim/não**: opções descritivas ("Sim, já doei" / "Não, nunca doei"); "Sim" nunca pode ser a resposta ruim por causa de uma negação na pergunta (Titan #937)
- Avisos não bloqueantes (ex.: 16–17 anos) aparecem na pergunta e no `ResultPage`
- **Coleta de dados para elegíveis e adiados**: Nome completo, CEP/Bairro/Cidade, Telefone com DDD, tipo sanguíneo opcional (`blood_type` só com um dos 8 tipos; "Não sei" omite o campo, Titan #815), autorização de contato pelo WhatsApp obrigatória e desmarcada (Titan #816) e honeypot `website`
- **Envio (Titan #857)**: só por `src/services/donorApi.ts`, `${API_BASE}/api/v1/...`: em produção `VITE_API_BASE=https://titan.zoryuz.com/public/hemo-conecta` (rota pública do gateway, definida no `deploy.yml`); vazio = relativo, pelo proxy nginx da imagem em contêiner. O payload segue exatamente o contrato do backend (campos desconhecidos dão 400): nunca enviar `permanentCondition`, peso ou datas brutas. Mudou o texto de consentimento ou "Como usamos seus dados"? Nova `CONSENT_TEXT_VERSION`
- Erros da API: 422 inline por campo, 429 e falhas de rede/5xx com mensagem amigável (`MESSAGES`); nunca `alert()`
- `ALLOWED_ORIGINS` do backend precisa conter a origem pública da landing (hoje `https://hemo-conecta.zoryuz.com` e `http://192.168.0.15:8051`)
- e2e nunca chamam o backend real: `page.route('**/api/v1/donors', ...)`
- Páginas seguem `HeroPageTemplate` com layout fluido duas colunas
- Cores: usar valores explícitos (`#2563eb`, `border-[#2563eb]`); a classe `primary` do `tailwind.config.js` não é gerada pelo Tailwind 4. Nunca usar `style` inline para cor de botão (anula as variantes `disabled:`/`hover:`)
- Opções de escolha usam o átomo `OptionButton` (mesmo estilo em toda a landing).
- Estados visuais precisam ser inequívocos: opção selecionada com borda 3px `#2563eb`, fundo `#dbeafe`, negrito e check; botões desabilitados cinza com `cursor-not-allowed`
- Progresso da triagem: "Pergunta N" sem total e barra via `screeningProgress` (ver FLOW.md)
- Telas de interrupção convidam a ajudar de outro jeito (WhatsApp); nunca repetir a resposta sensível
- **Métricas (Titan #817)**: só por `track()` de `src/services/metrics.ts`; o corpo é exatamente `{event, step?, ts}`. Nunca enviar dados pessoais, respostas da triagem, ids ou cookies; nunca adicionar rastreador de terceiros. Novo evento → `METRIC_EVENTS` + tabela em FLOW.md ("Métricas de conversão")
- **SEO (Titan #817)**: meta tags em `index.html`; mudou o texto da imagem de compartilhamento? Rode `scripts/og/generate.mjs` e faça commit do PNG
- **Acessibilidade (Titan #811)**: páginas usam `HeroPageTemplate` (ou `SkipLink` + `<main id={MAIN_CONTENT_ID}>`); um `h1` por tela e títulos sem pular nível (pergunta = `h2`); foco visível com `focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2` (nunca `ring-blue-300`); animação só com `motion-safe:`; erros `role="alert"`, sucesso `role="status"` + foco no título. O axe no e2e falha com violação moderada, séria ou crítica; atualize `docs/acessibilidade-wcag22.md` ao mudar uma tela
- **Heurísticas de Nielsen (Titan #948)**: erro sempre diz o que aconteceu + como corrigir; ação destrutiva pede confirmação (`ConfirmDialog`); nova pergunta precisa de `summaryLabel` e `why` (teste garante); mudou uma tela? Atualize `docs/heuristicas-nielsen.md`
- **Modo apresentação (Titan #948)**: só com token verificado pelo backend; nunca guardar o token; no modo, nada de envio real (cadastro/`#/sair`) nem métricas. Elementos destacados pelo tour têm `data-tour="<id>"`: ao renomear/remover um, ajuste `tourSteps.ts` (o teste unitário confere que todo alvo existe no código)
- Capturas e2e usam `animations: 'disabled'` para registrar o estado final (sem transições pela metade)

## Governança de artefatos
- Após cada pedido/entrega, atualizar `AGENTS.md`, `CHANGELOG.md` e `AI_USAGE.md`
- `AGENTS.md` deve refletir convenções, estrutura atual e padrões de nomenclatura
- `CHANGELOG.md` deve registrar alterações em [Unreleased] e versões concluídas
- `AI_USAGE.md` deve registrar: o que foi pedido, como foi pedido e o que foi entregue
- Código em inglês, textos de UI em português
- Validação obrigatória: `npm run lint`, `npm test`, `npm run build`, `npm run check:nginx` e `npm run e2e:shots` sem erros (inclui o axe)

