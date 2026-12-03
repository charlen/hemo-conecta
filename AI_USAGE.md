# AI_USAGE.md - hemo-conecta

Este documento registra o histórico de instruções naturais recebidas, interpretações técnicas e entregas realizadas pelo agente de IA durante a evolução do projeto hemo-conecta.

## Ferramenta e revisão humana

- **Ferramenta:** Claude Code, agente de programação da Anthropic.
- **Origem dos pedidos:** tarefas do quadro Titan, escritas em linguagem natural; cada fase abaixo cita as tarefas
  quando os commits as referenciam.
- **Revisão humana:** feita pelo integrante que pediu a tarefa. A tarefa só é aprovada no quadro depois dessa revisão,
  os testes obrigatórios precisam passar antes do commit e as telas são conferidas por prints.

## Fase 1 - Definição de fluxo de triagem e árvore de decisão

**O que foi pedido**
Construir fluxo de admissão com árvore de decisão para elegibilidade de doação de sangue, com filtro biológico inicial, funil de descarte rápido, interrupção imediata em caso de inelegibilidade e coleta de dados pessoais apenas após aprovação total.

**Como foi pedido**
Especificação detalhada de regras de triagem: sexo biológico, idade 16-69, peso >50kg, intervalo de doação por sexo, janela 12 meses e 15 dias, mensagens empáticas de interrupção, coleta final de nome, CEP/Bairro/Cidade e telefone.

**O que foi entregue**
- AGENTS.md atualizado com regras de funil, interrupção imediata e coleta pós-aprovação
- FLOW.md criado documentando árvore de decisão completa
- src/mocks/eligibility.ts com perguntas, validadores e mensagens de interrupção
- EligibilityPage, ScreeningPage e ResultPage implementadas com funil de descarte rápido e interrupção empática
- FlowContext reestruturado para TriagemState com updateTriagem
- App.tsx atualizado para roteamento Welcome → Eligibility → Screening → Result
- Build e lint validados sem erros
- Remoção de todas as menções a 60+ e reposicionamento para público geral e humanidade
- CHANGELOG e AI_USAGE atualizados conforme governança

---

**Resumo geral**

---

## Fase 2 - Correção de tipagem em ScreeningPage

**O que foi pedido**
Corrigir erro TypeScript em src/pages/ScreeningPage.tsx linha 28: Argument of type '{ sexo: {} | undefined; }' is not assignable to parameter of type 'RespostasTriagem'.

**Como foi pedido**
Report de erro de compilação com mensagem de incompatibilidade de tipos entre sexo derivado de respostas Record<string, unknown> e tipo SexoBiologico | undefined esperado pelo validador de triagem.

**O que foi entregue**
- Import de RespostasTriagem e SexoBiologico em ScreeningPage.tsx
- Cast seguro do contexto para RespostasTriagem nas duas construções de ctx (useEffect de validação e handleContinuar)
- Tipagem explícita de respostas.sexo como SexoBiologico | undefined antes do fallback para state.sexo
- Build e lint validados sem erros
- CHANGELOG.md e AI_USAGE.md atualizados conforme governança

---

## Fase 3 - Responsividade de botões em mobile

**O que foi pedido**
Em mobile fazer os botões avançar e voltar ocuparem a largura toda, manter o continuar em cima e o voltar embaixo.

**Como foi pedido**
Solicitação de ajuste de UI para mobile: botões full width em pilha vertical com ordem continuar → voltar.

**O que foi entregue**
- ButtonRow.tsx alterado para `flex flex-col-reverse sm:flex-row sm:justify-between gap-4 ...`
- Em mobile, layout coluna reversa garante continuar no topo e voltar embaixo; itens esticam para largura total por flex stretch
- Desktop mantém linha com justify-between
- Build e lint validados sem erros
- CHANGELOG.md e AI_USAGE.md atualizados conforme governança

---

## Fase 4 - Triagem completa, domínio puro e testes e2e

**O que foi pedido**
Implementar os itens do Titan Tasks (org Usabilidade): #850 corrigir peso de 50 kg rejeitado; #852 mover regras de `src/mocks` para um módulo de domínio puro com testes de cada regra e limite; #851 completar a árvore de triagem conforme critérios do Ministério da Saúde, de forma conservadora e com fonte por regra; #853 tela de interrupção temporária (com data de retorno) ou definitiva; #854 remover código herdado do conecta-senior; #855 testes e2e Playwright com capturas para galeria. Fora de escopo: backend, LGPD e envio do cadastro (816/857).

**Como foi pedido**
Instrução detalhada por item, com regras mínimas (idade 16–69 com aviso para 16–17 e 61+ só se já doou, primeira doação, intervalo 60/90 dias, janelas separadas com data de retorno, perguntas só para Feminino, impedimentos do mesmo dia, impedimentos definitivos em uma pergunta cuidadosa, malária), formato das capturas (`e2e/shots/<desktop|mobile>/NN-nome.png` + `.title`), branch `feature/triagem-completa`, commits referenciando os itens, sem push nem merge.

**O que foi entregue**
- `src/domain/eligibility/` (types, questions, evaluator, dates) com 21 perguntas condicionais, fonte por regra e 62 testes vitest
- ScreeningPage reescrita sobre o domínio; organismos `ScreeningQuestion` e `ScreeningInterruption`; aviso não bloqueante 16–17 anos também no ResultPage
- Correção do limite de 50 kg (inclusivo)
- Remoção de 9 páginas, organismos/moléculas/átomos/templates órfãos, `mocks/data.ts`, `services/mockApi.ts`, `mocks/eligibility.ts` e `utils/math`
- Playwright 1.65.1 (desktop 1440x900 e iPhone 13), 5 cenários x 2 projetos, 12 capturas por projeto, script `npm run e2e:shots` via Docker
- FLOW.md com árvore completa, fontes, "A confirmar com o hemocentro" e gancho de lembrete por WhatsApp; AGENTS.md e CHANGELOG.md atualizados
- Lint, testes unitários, build (com `tsc --noEmit`) e e2e validados sem erros

---

## Fase 5 - Usabilidade da triagem (achados no site publicado)

**O que foi pedido**
Corrigir problemas encontrados usando o site publicado (Titan Tasks): #930 opção selecionada quase indistinguível; #931 contador com total que pula ("1 de 21" → "2 de 17"); #932 barra de progresso parada em ~66%; #933 "Continuar" desabilitado igual ao habilitado; #934 nginx sem Cache-Control (index.html antigo após deploy); #935 (história) quem não pode doar recebe convite para ajudar de outra forma em vez de um beco sem saída.

**Como foi pedido**
Instrução por item, com exigência de verificar cada correção visual olhando as capturas (não só atributos ARIA), conferir que as classes Tailwind existem no build, manter a porta do contêiner, conferir cabeçalhos com curl em contêiner descartável, não coletar dados nem revelar a condição sensível; branch `fix/triagem-usabilidade`, commits com "Titan #NNN", sem push/merge/publicação da galeria.

**O que foi entregue**
- Causa do #930: a borda existia no CSS, mas border-2 + bg-blue-50 + transition-colors deixavam o estado sutil (e capturas tiradas logo após o clique saíam no meio da transição). Novo estado: borda 3px, fundo #dbeafe, negrito, check; classes conferidas no CSS gerado e nas capturas 02/14
- Causa do #933: cor do primário via `style` inline anulava `disabled:`; agora classes com variantes disabled (captura 13)
- #931/#932: "Pergunta N" sem total e `screeningProgress` pela ordem fixa das perguntas (monotônico, só recua com Voltar)
- #934: `nginx/default.conf` + `scripts/check-nginx-headers.sh`; cabeçalhos conferidos com curl
- #935: telas de interrupção acolhedoras com links wa.me, data de retorno em destaque e convite específico para 61+ sem doação anterior (capturas 09, 10, 15)
- FLOW.md, AGENTS.md e CHANGELOG.md atualizados; lint, 72 testes unitários, build e 16 testes e2e (8 cenários x 2 projetos) sem erros

---

## Fase 6 - Cadastro sem barreiras e perguntas sem negação

**O que foi pedido**
Achado em produção: quem respondia "Sim" a "Você dormiu menos de 6 horas na última noite?" recebia "Pausa temporária… a partir de amanhã" e não conseguia se cadastrar. A landing cadastra para o hemocentro chamar depois; não é o dia da doação. #936 (história): tirar da triagem as condições do mesmo dia (sono, álcool, gripe/febre/Covid, dentista) e mostrá-las como dicas "No dia da doação" no cadastro; impedimentos temporários com data seguem para o cadastro com "Disponível para doar a partir de <data>" (a mais distante) e o payload guarda `availableFrom`; gestação sem data; só impedimentos definitivos encerram sem cadastro; decidir menor de 16 e menos de 50 kg de forma conservadora. #937 (bug): nenhuma pergunta sim/não em que "Sim" seja a resposta ruim por causa de negação; opções descritivas onde houver ambiguidade.

**Como foi pedido**
Instrução por item com o modelo de domínio sugerido (`eligible | deferred | permanent`, acumulando prazos), textos das dicas, regra de não inventar números (pontos incertos em "A confirmar com o hemocentro"), manter uma pergunta por tela, progresso monotônico "Pergunta N", estilos de opção selecionada e botão desabilitado, cenários e2e obrigatórios e conferência visual das capturas; branch `feat/cadastro-sem-barreiras`, commits com "Titan #936"/"Titan #937", sem push/merge/publicação da galeria.

**O que foi entregue**
- Domínio: desfechos `eligible | deferred | temporary | permanent`; `deferred` com `title`, `reason`, `availableFrom` ou `availabilityNote`; `evaluateScreening` acumula `deferrals` e devolve a data mais distante (`latestDate`); `interrupts` só para `temporary`/`permanent`; 17 perguntas (saíram flu, alcohol, poorSleep, dental); grávidas pulam parto/amamentação; `DONATION_DAY_TIPS` com fonte
- Perguntas sim/não com opções descritivas e textos revisados (teste garante: nenhuma opção "Sim"/"Não" isolada, nenhuma negação na pergunta)
- Cadastro ("Seu cadastro de doador"): caixa "Disponível para doar a partir de <data>" com "Por quê?", texto da gestação sem data, bloco "No dia da doação", payload via `buildRegistration` com `availableFrom`
- Decisões: menor de 16 e menos de 50 kg continuam como pausa sem cadastro com convite (sem data possível; LGPD para menores de 16); gestação cadastra sem data
- FLOW.md (nova árvore, desfechos, decisões, dicas, pontos a confirmar), AGENTS.md e CHANGELOG.md atualizados
- Lint, 89 testes unitários, build e 22 testes e2e (11 cenários x 2 projetos, 18 capturas por projeto) sem erros

---

## Fase 7 - Envio do cadastro e consentimento LGPD

**O que foi pedido**
Ligar a landing ao novo `hemo-conecta-backend` (já publicado, só LAN): #857 envio do cadastro e #816 consentimento para contato pelo WhatsApp. Proxy de mesma origem `/api/` no nginx (upstream configurável na subida, backend privado, `CF-Connecting-IP`, `X-Forwarded-For`, `no-store`, 16 KB, timeouts) com verificação no `check:nginx`; cliente tipado com o contrato exato do backend e tratamento de 201/200, 422, 429 e rede/5xx; checkbox de autorização obrigatório com versão do texto, "Como usamos seus dados" e honeypot; tela de sucesso no lugar do `alert()`; página para deixar de receber mensagens; e2e com API simulada e conferência visual das capturas; documentação.

**Como foi pedido**
Instrução por item com o contrato do backend a ler no código dele (README, validação e handlers), textos do consentimento, versão sugerida, regras (nunca enviar a condição definitiva, campos desconhecidos dão 400, ALLOWED_ORIGINS), cenários e2e obrigatórios e validações finais; branch `feat/envio-cadastro`, commits com "Titan #857"/"Titan #816", sem push/merge/publicação. Durante o trabalho o coordenador informou a origem pública (`https://hemo-conecta.zoryuz.com`) já incluída no `ALLOWED_ORIGINS` do backend.

**O que foi entregue**
- nginx como template envsubst com proxy `/api/` → `HEMO_API_UPSTREAM` (padrão `http://192.168.0.15:8052`); `check:nginx` estendido com upstream de teste descartável (cabeçalhos encaminhados, `no-store`, 413 acima de 16 KB), upstream fora do ar (502 `no-store`) e upstream padrão renderizado
- `src/services/donorApi.ts` (payload exato, erros mapeados para os campos, opt-out) com 20 testes; `src/utils/registration.ts` removido
- Formulário com rótulos visíveis, autorização obrigatória (`2026-11-29-v1`), "Como usamos seus dados", honeypot, envio sem duplo clique; tela "Cadastro recebido!" com convite; página `#/sair`
- Decisões: `CF-Connecting-IP` cai para o IP de quem chegou ao nginx quando ausente (rate limit por pessoa também na LAN); `accepted_at` = momento do envio; opt-out só confirma com 2xx; 400/403/413 tratados como "tente de novo"; "Voltar ao site" no `#/sair` mantém o estado do fluxo
- Capturas conferidas: formulário com autorização, sucesso com data, erros inline (mobile), saída (formulário e confirmação); o aviso de erro dizia "abaixo" estando embaixo dos campos e foi corrigido para "em vermelho"
- Lint, 106 testes unitários, build, `check:nginx` e 32 testes e2e (16 cenários x 2 projetos, 25 capturas por projeto) sem erros

---

## Fase 8 - Tipo sanguíneo opcional no cadastro

**O que foi pedido**
Titan #815 (parte da landing): campo opcional "Tipo sanguíneo (se souber)" no formulário com O-, O+, A-, A+, B-, B+, AB-, AB+ e "Não sei" (padrão), no estilo de opção da triagem (selecionado com check) em grade compacta, com uma linha explicando por que ajuda; enviar como `blood_type` com exatamente um dos 8 valores e omitir com "Não sei"; 422 em `blood_type` como erro no campo; citar o tipo sanguíneo em "Como usamos seus dados"; testes unitários do payload, e2e (tipo escolhido e "Não sei"), capturas conferidas no desktop e no celular e documentação.

**Como foi pedido**
Instrução única com o contrato do campo (backend sendo atualizado em paralelo, 422 para outros valores), referência visual da captura 19, branch `feat/tipo-sanguineo`, commit com "Titan #815", sem push/merge/publicação e limite de 5 minutos por comando.

**O que foi entregue**
- Átomo `OptionButton` (extraído de `ScreeningQuestion`, mesmo visual) com tamanho `compact`; molécula `BloodTypeField` (grupo rotulado, descrição e erro por `aria-describedby`, nome acessível "AB+ (AB positivo)")
- `BLOOD_TYPES`/`isBloodType` e `blood_type` opcional em `buildDonorPayload` (descarta valores fora da lista); `blood_type` → campo `bloodType` no 422; `FlowContext` guarda a escolha
- Decisões: 4 por linha também no celular, com o check acima do rótulo (cabe no iPhone 13 sem quebrar); "Não sei" ocupa a linha toda e começa marcado; consentimento `2026-11-29-v2` porque o texto de "Como usamos seus dados" mudou
- Capturas conferidas: 19 (padrão "Não sei"), 26 (AB+ selecionado) e 27 (erro 422) no desktop e no celular
- Lint, 110 testes unitários, build e 36 testes e2e (18 cenários x 2 projetos, 27 capturas por projeto) sem erros

---

## Fase 9 - SEO, métricas de conversão e acessibilidade WCAG 2.2 AA

**O que foi pedido**
Titan #817: SEO (título, descrição, canonical, Open Graph/Twitter com imagem 1200x630 derivada da foto do hero, theme-color, ícones, robots.txt, sitemap.xml, JSON-LD conservador) e métricas de conversão sem rastreador de terceiros e sem dados pessoais (`track(event)` com `sendBeacon`/fallback `fetch` para `POST /api/v1/metrics/events`, endpoint ainda inexistente, falha silenciosa, flag `VITE_METRICS_ENABLED`, testes e contrato documentado para o backend). Titan #811: checklist WCAG 2.2 AA com status por item, axe-core no e2e das telas-chave nos dois projetos, correção das violações sérias/críticas, caminho só com teclado até o cadastro; capturas regeradas e conferidas; documentação.

**Como foi pedido**
Instrução única com os dois itens, a lista de eventos do funil, o formato do corpo `{event, step?, ts}`, a sugestão de gerar a imagem com Playwright em Docker, as telas a auditar e a lista de pontos a corrigir (contraste, rótulos, landmarks, títulos, foco, alvo 24x24, skip link, aria-live, movimento reduzido); branch `feat/seo-acessibilidade`, commits com "Titan #817"/"Titan #811", sem push/merge/publicação, limite de 5 minutos por comando.

**O que foi entregue**
- `index.html` com SEO/OG/Twitter/JSON-LD; `public/og-image.png` gerada por `scripts/og/generate.mjs` (Chromium do Playwright, template HTML com a foto do hero e título), `favicon.svg`, `apple-touch-icon.png`, `robots.txt`, `sitemap.xml`; título da aba por tela
- `src/services/metrics.ts` (`track`, `buildMetricPayload`, `metricsEnabled`) com 9 testes (sem PII, beacon, fallback, erros engolidos, flag); eventos ligados no funil; contrato em FLOW.md e README
- axe antes: 1 violação séria (contraste do rodapé da boas-vindas) e moderadas `landmark-one-main`, `region`, `heading-order`; depois: nenhuma violação em 10 telas/estados x 2 projetos
- Correções: landmarks e skip link, ordem dos títulos, contraste, anel de foco ≥ 3:1, movimento reduzido, foco na confirmação do `#/sair`, dica do botão de envio por `aria-describedby`
- Decisões: `ts` truncado ao minuto (menos identificável); evento `temporary` além dos pedidos (interrupção sem data); `triage_question` conta cada número de pergunta uma vez por visita; skip link foca o `<main>` em vez de seguir `#conteudo` (a rota é por hash); e2e de teclado só no Chromium (WebKit não passa por botões com Tab); no WebKit o e2e de métricas valida o fallback `fetch` (o Playwright não expõe o corpo do beacon); `og-image.png` mantida em cores reais (570 KB) porque a quantização a 256 cores estragava a foto
- Capturas conferidas: boas-vindas (desktop), pergunta (celular), skip link e foco de teclado (desktop)
- Lint, 119 testes unitários, build, `check:nginx` e 58 testes e2e (56 passam, 2 pulados no WebKit; 29 capturas no desktop e 27 no celular) sem erros

---

## Fase 10 - Heurísticas de Nielsen e modo apresentação

**O que foi pedido**
Titan #948, para a apresentação da disciplina de usabilidade: (A) avaliar boas-vindas, cada tipo de pergunta, interrupção, cadastro, sucesso e `#/sair` contra as 10 heurísticas de Nielsen (nomes pt-BR fixos), documentar em `docs/heuristicas-nielsen.md` (onde, como, status, lacunas) e implementar as melhorias mais valiosas no estilo atual (estado de ações assíncronas, Voltar/resumo com "alterar"/recomeçar com confirmação, máscaras e confirmação ao sair do formulário, respostas lembradas, atalhos 1/2/3 + Enter, erros com como corrigir, "Por que perguntamos isso?" e ajuda); (B) modo apresentação só por `#/apresentacao?t=<token>` verificado em `GET /api/v1/apresentacao/verificar` (204/401, backend em paralelo), sessão `{exp}` em sessionStorage, botões "Tour das heurísticas" e "Sair do modo apresentação", tour próprio acessível (diálogo, foco preso, Esc, ←/→, destaque, rolagem, celular, movimento reduzido) com passos em dados cobrindo as 10 heurísticas, índice e "Passo N de M", sem enviar cadastro real; testes unitários e e2e, capturas conferidas e documentação.

**Como foi pedido**
Instrução única com a lista de heurísticas, exemplos de melhorias por heurística, o contrato do endpoint de verificação, o formato dos passos do tour e a lista de testes; branch `feat/heuristicas-nielsen`, commits com "Titan #948", sem push/merge/publicação, limite de 5 minutos por comando.

**O que foi entregue**
- Melhorias por heurística (detalhe em `docs/heuristicas-nielsen.md`): resumo "Suas respostas da triagem" com "Alterar" (só perguntas novas, reavaliação completa, volta ao cadastro), posição/dados lembrados (`resume`), "Recomeçar" com `ConfirmDialog`, atalhos 1–9/Enter, "Por que perguntamos isso?" com fonte, `#/ajuda`, máscaras de telefone/CEP e checagens no aparelho, números só com dígitos, `beforeunload` com dados digitados, mensagens de erro reescritas (domínio, contato e API)
- Modo apresentação em `src/presentation/` (token nunca guardado, sai da URL; envio e métricas bloqueados) e tour de 28 passos: H1 3, H2 3, H3 3, H4 3, H5 4, H6 2, H7 2, H8 2, H9 3, H10 3
- Decisões: "Voltar" do cadastro guarda os dados em vez de pedir confirmação (nada se perde); confirmação só para Recomeçar e fechar a aba; `exp` = 12 h porque o backend responde 204 sem corpo; tour sobre `<dialog>` nativo (página inerte sem `inert` manual) com laço de Tab; passos ordenados pela jornada (o índice agrupa por heurística); o alvo de atalhos cai nas opções no celular (`fallbackTarget`); axe passa a bloquear violações moderadas; e2e de 422 usam valores que passam na checagem do aparelho
- Capturas conferidas: atalhos (desktop), Recomeçar (desktop), resumo (celular), tour com resumo (desktop) e atalhos (celular) — corrigidos: botões flutuantes apareciam por cima do destaque (agora somem durante o tour) e o cartão do tour no celular abria rolado até o fim (agora volta ao título, com navegação fixa no rodapé)

---

## Fase 11 - Deploy em S3 + CloudFront (golive na AWS)

**O que foi pedido**
Publicar a landing na AWS, em S3 atrás do CloudFront, a cada push na `main` (golive, "Titan GOL" no CHANGELOG).

**Como foi pedido**
Registro no commit `ae12ce7` (30/11/2026, PR #9) e no CHANGELOG.

**O que foi entregue**
- `.github/workflows/deploy.yml`: `npm ci` + lint + testes + build e publicação no S3 atrás do CloudFront (zoryuz-iac,
  módulo `spa_site`), com credenciais por OIDC (role que só aceita a `main` deste repo)
- `assets/` com cache de 1 ano (imutável), `index.html` com `no-cache` e invalidação só do `index.html`; variáveis do
  repo `AWS_DEPLOY_ROLE_ARN`, `AWS_S3_BUCKET`, `AWS_CLOUDFRONT_DISTRIBUTION_ID`
- Enquanto o DNS apontava para o túnel, o container no titan seguia servindo o domínio; a virada fica no zoryuz-iac
  (`dns_target`)

---

## Fase 12 - Landing chama o backend pela rota pública do gateway

**O que foi pedido**
Corrigir o cadastro de doadores, quebrado desde a ida para S3 + CloudFront: sem o proxy `/api/` do nginx, as chamadas
`/api/v1/...` caíam no S3 e voltavam 403 em HTML, e nenhum doador era cadastrado.

**Como foi pedido**
Registro no commit `ed99b74` (02/12/2026, PR #10) e no CHANGELOG.

**O que foi entregue**
- O build do `deploy.yml` define `VITE_API_BASE=https://titan.zoryuz.com/public/hemo-conecta`, a rota pública do
  gateway (titan-api `04f8b98`) para o `hemo-conecta-backend` na OCI
- README, FLOW e AGENTS descrevem o novo caminho; o proxy nginx fica só para a imagem em contêiner; CHANGELOG atualizado
