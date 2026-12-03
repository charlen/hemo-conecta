# Changelog

## [Unreleased]

### Fixed
- Cadastro de doadores na landing em S3 + CloudFront (quebrado desde 30/11: `/api/v1/...` caía no S3 e voltava 403 em HTML). O build do `deploy.yml` define `VITE_API_BASE=https://titan.zoryuz.com/public/hemo-conecta`, a rota pública do gateway (titan-api `04f8b98`) para o `hemo-conecta-backend` na OCI. README, FLOW e AGENTS descrevem o novo caminho; o proxy nginx fica só para a imagem em contêiner

### Added (golive na AWS, Titan GOL)
- `.github/workflows/deploy.yml`: a cada push na `main`, `npm ci` + lint + testes + build e publicação no S3 da zoryuz atrás do CloudFront (zoryuz-iac, módulo `spa_site`), com credenciais por OIDC (role que só aceita a `main` deste repo). `assets/` com cache de 1 ano (imutável), `index.html` com `no-cache` e invalidação só do `index.html`. Variáveis do repo: `AWS_DEPLOY_ROLE_ARN`, `AWS_S3_BUCKET`, `AWS_CLOUDFRONT_DISTRIBUTION_ID`. Enquanto o DNS aponta para o túnel, o container no titan segue servindo o domínio; a virada é no zoryuz-iac (`dns_target`).

### Added
- Heurísticas de Nielsen (Titan #948): auditoria das 10 heurísticas em `docs/heuristicas-nielsen.md` (onde, como, status, lacunas) e melhorias: resumo "Suas respostas da triagem" com "Alterar" (volta direto ao cadastro, reavalia a triagem), posição e dados lembrados (Voltar do cadastro abre a última pergunta), "Recomeçar" com confirmação (`ConfirmDialog` sobre `<dialog>`), atalhos 1–9/Enter com dica e `aria-keyshortcuts`, "Por que perguntamos isso?" com fonte em cada pergunta, página `#/ajuda` (dúvidas frequentes), máscaras de telefone e CEP com checagem no aparelho, números só com dígitos, aviso ao fechar a aba com dados digitados, mensagens de erro com o que aconteceu + como corrigir, `aria-busy` no `#/sair`
- Modo apresentação (Titan #948): `#/apresentacao?t=<token>` verificado em `GET /api/v1/apresentacao/verificar` (204/401), sessão `{exp}` em `sessionStorage` (12 h), botões "Tour das heurísticas" e "Sair do modo apresentação", envio do cadastro e do `#/sair` simulado, métricas desligadas; tour sem dependências (diálogo modal, foco preso, Esc, ←/→, destaque, índice, 28 passos cobrindo as 10 heurísticas)
- Testes (Titan #948): unitários de token/sessão, dados do tour (todas as heurísticas, alvos existentes no código, telas válidas), máscaras, resumo e mensagens (149 no total); e2e `heuristicas.spec.ts` e `apresentacao.spec.ts`, axe passa a falhar também com violação moderada; capturas 30–37 e 40–52
- SEO e compartilhamento (Titan #817): título/descrição pt-BR, canonical `https://hemo-conecta.zoryuz.com/`, `theme-color`, favicon SVG, `apple-touch-icon.png`, Open Graph e Twitter card com `public/og-image.png` (1200x630, gerada de `hero.jpeg` por `scripts/og/generate.mjs`), JSON-LD `WebSite`/`Organization`/`WebPage`, `robots.txt` e `sitemap.xml`; título da aba por tela
- Métricas de conversão sem rastreador de terceiros nem dados pessoais (Titan #817): `src/services/metrics.ts` com `track(event, step?)` → `POST /api/v1/metrics/events` `{event, step?, ts}` por `sendBeacon` com fallback `fetch` (sem cookies, `ts` truncado ao minuto), falhas ignoradas (endpoint ainda não existe), flag `VITE_METRICS_ENABLED`; eventos de funil da boas-vindas ao `#/sair`; contrato para o backend em FLOW.md (9 testes unitários, 119 no total)
- Acessibilidade WCAG 2.2 AA (Titan #811): `docs/acessibilidade-wcag22.md` (checklist por princípio com status), `@axe-core/playwright` 4.14.1 no e2e em 10 telas/estados, e2e de teclado (triagem completa até o cadastro), skip link e movimento reduzido; átomo `SkipLink`
- e2e: `acessibilidade.spec.ts` e `seo-metricas.spec.ts` (29 cenários x 2 projetos = 58 testes, 2 pulados no WebKit; 29 capturas no desktop e 27 no celular)
- Campo opcional "Tipo sanguíneo (se souber)" no cadastro (Titan #815): O-, O+, A-, A+, B-, B+, AB-, AB+ e "Não sei" (padrão), no estilo das opções da triagem em grade de 4 por linha, com a explicação "Ajuda o hemocentro a chamar você quando seu tipo estiver em falta."; enviado como `blood_type` só com um dos 8 valores e omitido com "Não sei"; 422 em `blood_type` vira erro no próprio campo; "Como usamos seus dados" cita o tipo sanguíneo e o consentimento passa para `2026-11-29-v2`
- Átomo `OptionButton` (opção com check, extraído de `ScreeningQuestion`) e molécula `BloodTypeField`; testes unitários de `blood_type` presente/omitido/fora da lista e do mapeamento 422 (110 testes); e2e com tipo escolhido, "Não sei" omitindo o campo, 422 inline e envio de "O-" (18 cenários x 2 projetos = 36 testes, 27 capturas por projeto)
- Envio do cadastro ao `hemo-conecta-backend` (Titan #857): `src/services/donorApi.ts` com `buildDonorPayload` (contrato exato: `name`, `phone`, `location`, `available_from`/`availability_note`, `triage {sex, age, donated_before, deferrals[{reason_code, until}]}`, `consent`, `website`; nunca `permanentCondition`), `registerDonor` e `optOut`; 422 vira erro inline por campo, 429 e rede/5xx viram mensagens amigáveis (20 testes unitários)
- Autorização de contato pelo WhatsApp obrigatória e desmarcada, versão `2026-11-29-v1`, com "Como usamos seus dados" (o que guardamos, para quê, como cancelar) e honeypot `website` (Titan #816)
- Tela "Cadastro recebido!" no lugar do `alert()`: contato pelo WhatsApp, data "a partir de" quando houver, próximos passos, dicas do dia e convite para compartilhar; "Enviando cadastro…" e sem duplo envio
- Página `#/sair` "Não quero mais receber mensagens" (`POST /api/v1/donors/opt-out`) com confirmação neutra, por rota de hash sem dependência nova (Titan #816)
- Proxy de mesma origem `/api/` no nginx para o backend privado: `HEMO_API_UPSTREAM` na subida do contêiner (template envsubst, padrão `http://192.168.0.15:8052`), `Host`/`X-Forwarded-For`/`CF-Connecting-IP`, `Cache-Control: no-store`, corpo até 16 KB e timeouts; `check:nginx` confere o proxy com upstream de teste, 502 sem upstream e o padrão do template (Titan #857)
- Moléculas `ShareLinks`, `TextField` e `DataUseNotice`; organismo `RegistrationSuccess`; hook `useHashRoute`
- e2e com API simulada (`page.route`): payload exato, sucesso com e sem data, 422 inline, 429, falha de rede, autorização obrigatória e página de saída (16 cenários x 2 projetos = 32 testes, 25 capturas por projeto)
- Cadastro sem barreiras (Titan #936): impedimentos temporários com data (intervalo entre doações, parto, amamentação, tatuagem/piercing, cirurgia, transfusão, viagem a área de malária) não encerram mais a jornada; a pessoa segue para o cadastro, que mostra "Disponível para doar a partir de <data>" (a mais distante entre os prazos) e o "Por quê?" de cada prazo; gestação cadastra sem data ("após a gestação e o período de amamentação — o hemocentro vai orientar")
- Bloco "No dia da doação" no cadastro: sono, álcool, alimentação, sintomas de gripe, documento com foto e aviso de procedimento odontológico (`DONATION_DAY_TIPS`, com fonte) (Titan #936)
- Domínio: desfecho `deferred` com `title`/`availableFrom`/`availabilityNote`, `interrupts`, `summarizeDeferrals`, `latestDate`; `evaluateScreening` acumula `deferrals`; `FlowContext` guarda `deferrals`/`availableFrom`/`availabilityNote`; `buildRegistration` monta o payload com `availableFrom` (89 testes unitários)
- e2e: caminho adiado (última doação há 30 dias), vários prazos (data mais distante), gestação, menor de 16 anos e ausência das perguntas do dia (11 cenários x 2 projetos = 22 testes, 18 capturas por projeto)
- Convite para ajudar de outro jeito nas telas de interrupção: links "Compartilhar no WhatsApp" e "Indicar alguém" (wa.me com mensagem pt-BR e URL do site), menção a lembrete futuro na data de retorno e, para 61+ sem doação anterior, convite a familiares e amigos de 16 a 60 anos (Titan #935)
- `nginx/default.conf` com Cache-Control (`no-cache` para index.html e fallback SPA, `public, max-age=31536000, immutable` para `/assets/`), `.dockerignore` e `npm run check:nginx` (Titan #934)
- `screeningProgress` no domínio, barra com `role="progressbar"`, `src/utils/share.ts` e testes (72 unitários); e2e com opção selecionada, botão desabilitado, progresso e convite aos 65 anos (8 cenários x 2 projetos = 16 testes, 15 capturas por projeto)
- Módulo de domínio puro `src/domain/eligibility/` com perguntas, regras com fonte e avaliador `{ outcome: eligible | temporary | permanent, reason, returnDate?, notice? }` (Titan #852)
- Árvore de triagem completa conforme Portaria de Consolidação MS nº 5/2017 Anexo IV e orientação MS: 16–17 anos com aviso de autorização do responsável, primeira doação (61+ só quem já doou), intervalo 60/90 dias com data de retorno, perguntas separadas para tatuagem/piercing, cirurgia e transfusão com data de retorno, sintomas gripais/Covid, gravidez/parto/amamentação (só Feminino), dentista, álcool 12 h, sono, viagem a área de malária e impedimentos definitivos (Titan #851)
- Tela de interrupção indicando impedimento temporário (com data em pt-BR) ou definitivo (Titan #853)
- Testes unitários vitest para cada regra e limite (62 testes)
- Testes e2e Playwright (desktop 1440x900 e iPhone 13) com capturas em `e2e/shots/` e script `npm run e2e:shots` em Docker (Titan #855)
- Seção "A confirmar com o hemocentro" e gancho futuro de lembrete por WhatsApp em FLOW.md
- Documentação de fluxo de triagem com árvore de decisão, filtro biológico e coleta de dados apenas após aprovação
- src/mocks/eligibility.ts com perguntas, validadores e mensagens de interrupção
- Páginas ScreeningPage e ResultPage implementadas com funil de descarte rápido
- FlowContext reestruturado para TriagemState e updateTriagem
- App.tsx com roteamento Welcome → Screening → Result

### Changed
- Formulário de cadastro com rótulos visíveis, `type="tel"`/`autocomplete` e erros ligados por `aria-describedby`; `StepTemplate`/`HeroPageTemplate` com `step`/`total` opcionais
- Dockerfile copia `nginx/default.conf` como template (`/etc/nginx/templates/`) e define `HEMO_API_UPSTREAM`; compose troca o `VITE_API_URL` sem uso por `HEMO_API_UPSTREAM` (front) e `VITE_API_BASE` (dev)
- Triagem com 17 perguntas (antes 21): saíram gripe/febre/Covid, álcool 12 h, sono e dentista, que não bloqueiam mais (Titan #936)
- Perguntas sim/não com opções descritivas ("Sim, já doei" / "Não, nunca doei", "Não fiz nenhum deles", "Não, nenhuma delas"...) e textos revisados; impedimentos definitivos agora "Alguma destas situações já aconteceu com você?" (Titan #937)
- Grávidas pulam as perguntas de parto e amamentação (já adiadas sem data)
- Passo 3 renomeado para "Seu cadastro de doador", com seções "No dia da doação" e "Seus dados para contato"
- Tela de interrupção só para menor de 16, menos de 50 kg e impedimentos definitivos (sem caixa de data de retorno)
- Telas de interrupção com título "Você ainda pode salvar vidas", selos "Pausa temporária"/"Outra forma de ajudar" e regras definitivas em uma frase sem tom de recusa; a resposta sensível nunca é repetida (Titan #935)
- Dockerfile: `EXPOSE 80` (antes 8050, porta em que o nginx nunca ouviu; compose continua 8051:80)
- Capturas e2e com `animations: 'disabled'`
- `npm run build` executa `tsc --noEmit` antes do `vite build`; vitest restrito a `src/`
- FlowContext guarda respostas tipadas e avisos não bloqueantes
- AGENTS.md atualizado com regras de funil de descarte rápido, interrupção imediata e coleta de dados pós-triagem
- Remoção de todas as menções a 60+ e reposicionamento para público geral e humanidade
- ButtonRow responsivo: layout em coluna reversa no mobile com botões em largura total, continuar acima e voltar abaixo; desktop mantém linha com justify-between

### Removed
- `src/utils/registration.ts` (substituído por `buildDonorPayload`) e `alert()` de confirmação
- Páginas, componentes, `src/mocks/data.ts` e `src/services/mockApi.ts` herdados do conecta-senior e não alcançáveis por App.tsx (Titan #854)
- `src/mocks/eligibility.ts` (substituído pelo módulo de domínio) e placeholder `src/utils/math.ts`/`math.test.ts`

### Fixed
- Contraste do rodapé "Versão MVP" da boas-vindas (slate-400 → slate-600), única violação séria do axe (Titan #811)
- Sem landmarks: agora `header`/`aside` + `main` em todas as telas e link "Pular para o conteúdo" (Titan #811)
- Ordem dos títulos: pergunta e interrupção passam a `h2` (convite `h3`); painel lateral sem `h2` duplicado (Titan #811)
- Anel de foco com contraste ≥ 3:1 (`#1d4ed8` com afastamento) em botões, opções, campos e links; campos da triagem ganharam anel de foco (Titan #811)
- Animações e transições respeitam `prefers-reduced-motion`; confirmação do `#/sair` recebe foco; dica do botão "Confirmar cadastro" ligada por `aria-describedby` (Titan #811)
- "Você dormiu menos de 6 horas na última noite?": "Sim" (resposta ruim por causa da negação) mandava a pessoa embora com "Você poderá doar a partir de amanhã" e sem cadastro; a pergunta saiu da triagem e virou dica do dia da doação (Titan #936, #937)
- Opção selecionada quase indistinguível: agora borda 3px `#2563eb`, fundo `#dbeafe`, texto azul-escuro em negrito e ícone de check; não selecionada neutra com círculo vazio (Titan #930)
- Contador "Pergunta 1 de 21" → "2 de 17": agora só "Pergunta N" (Titan #931)
- Barra de progresso parada em ~66% durante toda a triagem: agora avança a cada resposta dentro do passo 2 (Titan #932)
- Botão "Continuar" desabilitado idêntico ao habilitado (cor via `style` inline): agora cinza, sem sombra e com `cursor-not-allowed` em todos os usos do átomo Button (Titan #933)
- Navegador mantinha o index.html antigo após deploy (nginx sem Cache-Control) (Titan #934)
- Peso de exatamente 50 kg passa a ser aceito (mínimo inclusivo) (Titan #850)
- Estado selecionado das opções da triagem não aparecia (classe `border-primary` não gerada no Tailwind 4)
- Correção de erro de tipagem em ScreeningPage.tsx: cast de contexto para RespostasTriagem e tipagem de sexo para SexoBiologico, resolvendo incompatibilidade de tipos no validador de triagem
