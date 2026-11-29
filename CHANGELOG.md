# Changelog

## [Unreleased]

### Added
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
- Páginas, componentes, `src/mocks/data.ts` e `src/services/mockApi.ts` herdados do conecta-senior e não alcançáveis por App.tsx (Titan #854)
- `src/mocks/eligibility.ts` (substituído pelo módulo de domínio) e placeholder `src/utils/math.ts`/`math.test.ts`

### Fixed
- "Você dormiu menos de 6 horas na última noite?": "Sim" (resposta ruim por causa da negação) mandava a pessoa embora com "Você poderá doar a partir de amanhã" e sem cadastro; a pergunta saiu da triagem e virou dica do dia da doação (Titan #936, #937)
- Opção selecionada quase indistinguível: agora borda 3px `#2563eb`, fundo `#dbeafe`, texto azul-escuro em negrito e ícone de check; não selecionada neutra com círculo vazio (Titan #930)
- Contador "Pergunta 1 de 21" → "2 de 17": agora só "Pergunta N" (Titan #931)
- Barra de progresso parada em ~66% durante toda a triagem: agora avança a cada resposta dentro do passo 2 (Titan #932)
- Botão "Continuar" desabilitado idêntico ao habilitado (cor via `style` inline): agora cinza, sem sombra e com `cursor-not-allowed` em todos os usos do átomo Button (Titan #933)
- Navegador mantinha o index.html antigo após deploy (nginx sem Cache-Control) (Titan #934)
- Peso de exatamente 50 kg passa a ser aceito (mínimo inclusivo) (Titan #850)
- Estado selecionado das opções da triagem não aparecia (classe `border-primary` não gerada no Tailwind 4)
- Correção de erro de tipagem em ScreeningPage.tsx: cast de contexto para RespostasTriagem e tipagem de sexo para SexoBiologico, resolvendo incompatibilidade de tipos no validador de triagem
