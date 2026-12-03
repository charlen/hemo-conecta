# Fluxo de Triagem Hemo Conecta

## Princípios
- A landing **cadastra** pessoas para o hemocentro chamar depois; ela **não é o dia da doação**. Objetivo: encorajar todo mundo que quer ajudar (Titan #936)
- Uma pergunta por tela
- Condições do dia da doação (sono, álcool, gripe/febre/Covid, dentista) **não são perguntadas**: viram dicas "No dia da doação" no cadastro
- Impedimentos temporários **com data** não encerram a jornada: a pessoa se cadastra e o formulário mostra "Disponível para doar a partir de <data>"
- Só encerram sem cadastro: impedimentos **definitivos** (70+, 61+ sem doação anterior, condição definitiva) e as pausas **sem data possível** (menor de 16 anos, menos de 50 kg)
- Perguntas sim/não com opções descritivas; "Sim" nunca é a resposta ruim por causa de uma negação na pergunta (Titan #937)
- Tom empático, pedagógico, não julgador e focado em segurança
- Critérios conservadores: na dúvida, o prazo maior; pontos abertos ficam em "A confirmar com o hemocentro"

## Fontes
- **PC5**: Portaria de Consolidação MS nº 5/2017, Anexo IV (regulamento técnico de procedimentos hemoterápicos, origem na Portaria MS nº 158/2016)
- **MS**: Ministério da Saúde, orientação pública "Doação de sangue — quem pode doar" (gov.br/saude)
- **ANVISA**: notas técnicas sobre doação de sangue e Covid-19

A triagem do Hemo Conecta é uma **pré-triagem informativa**. A triagem clínica oficial é feita presencialmente no hemocentro.

## Implementação
- Regras puras em `src/domain/eligibility/` (`questions.ts` define perguntas, condições e regras; `evaluator.ts` avalia e navega; `dates.ts` faz cálculo de datas).
- Cada resposta é avaliada para `{ outcome: 'eligible' | 'deferred' | 'temporary' | 'permanent', reason, title?, availableFrom?, availabilityNote?, notice?, invitation? }`:
  - `eligible`: nada a esperar;
  - `deferred`: pode doar mais tarde; **a triagem continua** e o prazo é acumulado (`title` curto + `reason` de uma frase + `availableFrom` ISO, ou `availabilityNote` na gestação);
  - `temporary`: pausa sem cadastro (menor de 16, menos de 50 kg);
  - `permanent`: encerra sem cadastro, com convite (#935).
- `interrupts(outcome)` só é verdadeiro para `temporary` e `permanent`.
- `evaluateScreening` acumula os adiamentos em `deferrals` e devolve `availableFrom` = **a data mais distante** (`latestDate`). Se algum adiamento não tem data (gestação), não há `availableFrom` e vale `availabilityNote`.
- O estado (`FlowContext`) guarda `deferrals`, `availableFrom` e `availabilityNote`; ao confirmar, `buildDonorPayload` (`src/services/donorApi.ts`) monta o corpo do `POST /api/v1/donors` (ver "Envio do cadastro").
- Dicas do dia da doação em `src/domain/eligibility/donationDay.ts` (`DONATION_DAY_TIPS`, com fonte).
- Perguntas condicionais (`appliesTo`) aparecem a menos que uma resposta anterior as descarte.
- `invitation` (opcional) substitui o convite padrão da tela de interrupção (ex.: 61+ sem doação anterior).

## Progresso
- O contador mostra apenas **"Pergunta N"** (N = perguntas já respondidas + 1). Não há total: ele mudaria conforme perguntas condicionais entram ou saem ("1 de 21" e depois "2 de 17"), e qualquer estimativa poderia enganar.
- A barra (`role="progressbar"`) cobre a jornada inteira: passo 2 (triagem) vai de 33% a 66% e o passo 3 (cadastro) é 100%. Dentro da triagem, `screeningProgress(id)` = posição da pergunta na ordem fixa completa ÷ 17. Ela só avança enquanto a pessoa segue (pula à frente quando perguntas não se aplicam) e só recua com "Voltar".

## Árvore de decisão

| # | Pergunta (opções) | Aparece quando | Regra | Resultado | Fonte |
|---|----------|----------------|-------|-----------|-------|
| 1 | Sexo biológico (Masculino / Feminino) | sempre | define intervalo e perguntas específicas | — | PC5/MS |
| 2 | Idade | sempre | < 16 → **pausa sem cadastro**; 16–17 → elegível com **aviso** de autorização do responsável legal; 18–69 → elegível; ≥ 70 → **definitivo** | PC5/MS |
| 3 | Peso (kg) | sempre | ≥ 50 kg (inclusive) elegível; < 50 → **pausa sem cadastro** | PC5/MS |
| 4 | Você já doou sangue alguma vez? (Sim, já doei / Não, nunca doei) | sempre | idade ≥ 61 e primeira doação → **definitivo**; primeira doação pula a 5 | MS |
| 5 | Data da última doação | já doou | homens 60 dias, mulheres 90 dias → **adiamento**, disponível a partir de última doação + intervalo | PC5/MS |
| 6 | Você está grávida? (Sim, estou grávida / Não estou grávida) | Feminino | sim → **adiamento sem data**: "Disponível para doar após a gestação e o período de amamentação — o hemocentro vai orientar."; pula 7–9 | PC5/MS |
| 7 | Teve bebê nos últimos 12 meses? (Não tive bebê nesse período / Sim, parto normal / Sim, cesariana) | Feminino, não grávida | sim → 8 e 9 | MS |
| 8 | Data do parto | teve bebê | parto normal + 90 dias; cesariana + 180 dias → **adiamento** | MS |
| 9 | Está amamentando? (Sim, estou amamentando / Não estou amamentando) | teve bebê | sim → **adiamento** até parto + 12 meses | MS |
| 10 | Nos últimos 12 meses, fez tatuagem, micropigmentação ou piercing? (Sim, fiz / Não fiz nenhum deles) | sempre | sim → 11 | PC5/MS |
| 11 | Data da tatuagem/piercing mais recente | respondeu sim | + 12 meses → **adiamento** | PC5/MS |
| 12 | Nos últimos 6 meses, fez cirurgia com internação? (Sim, fiz cirurgia / Não fiz cirurgia) | sempre | sim → 13 | MS |
| 13 | Data da cirurgia | respondeu sim | + 6 meses → **adiamento** | MS |
| 14 | Nos últimos 12 meses, recebeu transfusão de sangue? (Sim, recebi / Não recebi) | sempre | sim → 15 | PC5/MS |
| 15 | Data da transfusão | respondeu sim | + 12 meses → **adiamento** | PC5/MS |
| 16 | Nos últimos 30 dias, esteve em alguma região com malária? (Sim, estive / Não estive) | sempre | sim → **adiamento**, hoje + 30 dias, com confirmação pelo hemocentro | PC5/MS |
| 17 | Alguma destas situações já aconteceu com você? (Sim, pelo menos uma / Não, nenhuma delas): hepatite após os 11 anos; HIV, HTLV ou doença de Chagas; drogas injetáveis não prescritas | sempre | sim → **definitivo** | PC5/MS |

Perguntas com data não aceitam datas futuras. Quando a data informada já cumpre o prazo, não há adiamento.
Um homem que doa pela primeira vez responde 9 perguntas; uma mulher que já doou e teve bebê responde até 17.

**Removidas da triagem (Titan #936)**: gripe/resfriado/febre/Covid (com sintomas ou recuperado recentemente), bebida alcoólica nas últimas 12 h, ter dormido menos de 6 h e procedimento no dentista (24 h / 7 dias). São condições do dia da doação, verificadas na triagem presencial, e aparecem como dicas no cadastro.

## Resultado por desfecho
| Desfecho | Quando | O que a pessoa vê |
|---|---|---|
| Elegível | nenhum prazo | Cadastro (passo 3): "Parabéns, você pode doar", dicas "No dia da doação", dados de contato |
| Adiamento | um ou mais prazos com data | Cadastro com caixa em destaque **"Disponível para doar a partir de <data pt-BR>"** (a mais distante), "Por quê?" com cada prazo (título + uma frase; com vários prazos datados, a data de cada um), dicas e dados de contato. O payload guarda `availableFrom` |
| Adiamento sem data | gestação | Cadastro com "Disponível para doar após a gestação e o período de amamentação — o hemocentro vai orientar." e o motivo; payload sem data, com `availabilityNote` |
| Pausa sem cadastro | menor de 16 anos, menos de 50 kg | Tela "Pausa temporária" com convite para ajudar (#935) |
| Definitivo | 70+, 61+ sem doação anterior, condição definitiva | Tela "Outra forma de ajudar" com convite (#935) |

### Decisões
- **Menor de 16 anos → pausa sem cadastro.** Não há data conhecida (só a idade, não o aniversário), a pessoa ainda não pode doar nem com autorização, e cadastrar dados pessoais de criança exige consentimento específico dos pais (LGPD art. 14) que a landing não coleta. Mantém o convite para ajudar e o pedido para voltar aos 16.
- **Menos de 50 kg → pausa sem cadastro.** Não é uma condição do dia nem tem data: o hemocentro não teria quando chamar. Mantém o convite para ajudar; se o peso chegar a 50 kg, a pessoa refaz a triagem.
- **Gestação → cadastro sem data.** O fim da gestação e da amamentação não é conhecido; o hemocentro orienta. As perguntas de parto/amamentação são puladas para quem está grávida.
- **Adiamento + impedimento definitivo depois** → vale o definitivo (a triagem segue até o fim; só `temporary`/`permanent` interrompem).

## No dia da doação (dicas no cadastro)
- Durma pelo menos 6 horas na noite anterior. (MS)
- Não tome bebida alcoólica nas 12 horas antes da doação. (PC5/MS)
- Esteja alimentado e evite comida gordurosa nas 3 horas antes. (MS; prazo **a confirmar**)
- Esteja sem sintomas de gripe, resfriado ou febre. (MS/ANVISA)
- Leve um documento oficial com foto. (MS)
- Se fez algum procedimento no dentista recentemente, avise na triagem do hemocentro. (MS/PC5)

## Cadastro
Elegíveis e adiados chegam ao cadastro (avisos não bloqueantes aparecem acima das dicas):
- Nome completo, CEP ou Bairro/Cidade e Telefone com DDD (WhatsApp), com rótulos visíveis
- **Tipo sanguíneo (se souber) (Titan #815)**, opcional: O-, O+, A-, A+, B-, B+, AB-, AB+ e "Não sei" (padrão, já marcado), no mesmo estilo das opções da triagem (borda azul, fundo azul-claro, check), 4 por linha no desktop e no celular (no celular o check fica acima do rótulo) e "Não sei" ocupando a linha toda. Explicação: "Ajuda o hemocentro a chamar você quando seu tipo estiver em falta." Leitores de tela ouvem "AB+ (AB positivo)". "Não sei" não envia nada: o campo `blood_type` é omitido
- **Autorização de contato (Titan #816)**, obrigatória e desmarcada por padrão: "Autorizo o hemocentro a entrar em contato comigo pelo WhatsApp sobre doação de sangue. Posso cancelar quando quiser." Versão do texto: `CONSENT_TEXT_VERSION = "2026-11-29-v2"` (v2: "Como usamos seus dados" passou a citar o tipo sanguíneo, Titan #815) (mudou o texto ou o "Como usamos seus dados"? crie uma nova versão)
- **Como usamos seus dados**: o que guardamos (nome, telefone, local, tipo sanguíneo se informado, a partir de quando pode doar e resumo da triagem: sexo, idade, se já doou e os prazos de espera), para quê (convite para doar pelo WhatsApp), como cancelar (responder SAIR no WhatsApp ou a página `#/sair`) e que respostas sobre condições definitivas não são enviadas nem guardadas
- Campo honeypot `website` escondido (fora da tela, `aria-hidden`, `tabIndex -1`, `autocomplete=off`)
- "Confirmar cadastro" fica desabilitado até nome, local, telefone e autorização; durante o envio mostra "Enviando cadastro…" e não aceita um segundo clique

### Envio do cadastro (Titan #857)
`POST ${VITE_API_BASE}/api/v1/donors` (produção: `https://titan.zoryuz.com/public/hemo-conecta`; vazio = relativo). Exemplo com dados fictícios:

```json
{
  "name": "Maria da Silva",
  "phone": "(41) 99999-0000",
  "location": "Centro, Curitiba",
  "blood_type": "O-",
  "available_from": "2027-03-10",
  "triage": {
    "sex": "Feminino",
    "age": 34,
    "donated_before": true,
    "deferrals": [
      { "reason_code": "lastDonationDate", "until": "2027-01-30" },
      { "reason_code": "tattooDate", "until": "2027-03-10" },
      { "reason_code": "malariaTravel", "until": "2026-12-31" }
    ]
  },
  "consent": { "whatsapp_contact": true, "text_version": "2026-11-29-v2", "accepted_at": "2026-12-01T13:00:00.000Z" },
  "website": ""
}
```

- `reason_code` = id da pergunta que gerou o prazo; `until` = data a partir da qual pode doar (`AAAA-MM-DD`). Gestação: `{ "reason_code": "pregnant" }` sem `until`, `availability_note` no lugar de `available_from`
- **Nunca enviados**: a resposta de `permanentCondition` (filtrada mesmo se aparecer), peso, datas brutas das respostas e avisos
- `blood_type` (Titan #815): opcional, exatamente um de `"O-"`, `"O+"`, `"A-"`, `"A+"`, `"B-"`, `"B+"`, `"AB-"`, `"AB+"`; **omitido** com "Não sei" (nunca `null` nem vazio); `buildDonorPayload` descarta qualquer valor fora dessa lista. O backend responde 422 para outros valores
- `accepted_at` = momento do envio (ISO, relógio do aparelho)

| Resposta | O que a pessoa vê |
|---|---|
| `201` / `200` | Tela "Cadastro recebido!": o hemocentro vai chamar pelo WhatsApp no número informado (e "a partir de <data>" quando houver), "O que acontece agora", dicas do dia da doação e convite para compartilhar/indicar |
| `422` | Mensagem do servidor embaixo de cada campo (`name`→Nome, `phone`→Telefone, `location`→Local, `blood_type`→Tipo sanguíneo (grupo com borda vermelha e foco no grupo), `consent.*`→autorização), campo em vermelho com `aria-invalid`, foco no primeiro; aviso geral "Confira os campos destacados em vermelho." Erros de `triage.*`/datas: "Algumas respostas da triagem não puderam ser enviadas. Volte, confira as respostas e tente de novo." |
| `429` | "Muitas tentativas seguidas. Tente de novo em instantes." |
| rede, `5xx`, `400`/`403`/`413` | "Não conseguimos enviar agora. Verifique sua internet e tente de novo em alguns instantes." |

### Não quero mais receber mensagens (`#/sair`)
Rota por hash, sem dependência nova. Telefone com DDD → `POST /api/v1/donors/opt-out`. Com `2xx` mostra sempre a mesma confirmação neutra ("Se este número estiver cadastrado, o hemocentro não vai mais enviar mensagens para ele pelo WhatsApp."), que não revela se o número existe; `429`, `5xx` e rede pedem para tentar de novo (a revogação não pode se perder em silêncio). Link no "Como usamos seus dados" (nova aba) e na tela de sucesso.

### Backend e proxy
- **Produção (S3 + CloudFront, desde 01/12)**: não há nginx. O build define `VITE_API_BASE=https://titan.zoryuz.com/public/hemo-conecta` e as chamadas vão à rota pública `/public/hemo-conecta` do gateway (titan-api na OCI, `auth: false`, `strip_prefix`), que encaminha para o `hemo-conecta-backend`. O gateway apaga `Authorization` e `X-Titan-*` do cliente (as rotas `/api/v1/admin/*` dão 401) e aplica o próprio CORS (`*.zoryuz.com`); o `ALLOWED_ORIGINS` do backend continua exigindo `https://hemo-conecta.zoryuz.com`
- **Imagem em contêiner (legado/local)**: o que segue abaixo
- O backend (`hemo-conecta-backend`, `http://192.168.0.15:8052`) é **privado** (só LAN). O navegador fala só com a origem da landing: o nginx da imagem encaminha `/api/` para `HEMO_API_UPSTREAM` (padrão `http://192.168.0.15:8052`, definido ao subir o contêiner; `scheme://host:porta`, sem caminho)
- Encaminha `Host`, `X-Forwarded-For` e `CF-Connecting-IP` (o do Cloudflare; sem ele, o IP de quem chegou ao nginx, para o rate limit por IP do backend), repassa `Origin` sem mexer, `Cache-Control: no-store` em toda resposta de `/api/` (inclusive 502), corpo até 16 KB, timeouts 5 s (conexão) e 15 s (envio/leitura)
- **`ALLOWED_ORIGINS` do backend precisa conter a origem pública da landing**: o backend recusa (403) POST com `Origin` fora da lista, mesmo vindo pelo proxy. Hoje: `https://hemo-conecta.zoryuz.com,http://192.168.0.15:8051`. Um novo domínio exige atualizar essa variável no backend
- `CF-Connecting-IP` pode ser forjado por quem acessa a porta 8051 direto (sem Cloudflare); só afeta o rate limit, como documentado no backend

## Métricas de conversão (Titan #817)
Contador de funil **sem rastreador de terceiros, sem cookies, sem ids e sem dados pessoais** (LGPD). Cliente em `src/services/metrics.ts` (`track(event, step?)`); desligável no build com `VITE_METRICS_ENABLED=false` (padrão: ligado).

**Contrato para o backend** (o endpoint ainda **não existe**; o cliente ignora 404, 5xx e falhas de rede):

`POST ${VITE_API_BASE}/api/v1/metrics/events` (gateway em produção; proxy `/api/` no contêiner), `Content-Type: application/json`, corpo:

```json
{ "event": "triage_question", "step": 3, "ts": "2026-12-01T13:07:00.000Z" }
```

| Campo | Tipo | Regra |
|---|---|---|
| `event` | string | um de `page_view`, `start_triage`, `triage_question`, `deferred`, `temporary`, `permanent`, `registration_submitted`, `registration_success`, `share_click`, `opt_out` |
| `step` | inteiro ≥ 1, opcional | só em `triage_question`: número da pergunta ("Pergunta N") |
| `ts` | string ISO 8601 UTC | relógio do aparelho **truncado ao minuto** |

| Evento | Quando |
|---|---|
| `page_view` | carregamento da página (uma vez) |
| `start_triage` | clique em "Iniciar triagem" |
| `triage_question` + `step` | pergunta N exibida (uma vez por N enquanto a triagem está aberta) |
| `deferred` | triagem concluída com ao menos um prazo de espera |
| `temporary` / `permanent` | interrupção (menor de 16/menos de 50 kg / impedimento definitivo) |
| `registration_submitted` / `registration_success` | envio do cadastro / resposta 2xx |
| `share_click` | "Compartilhar no WhatsApp" ou "Indicar alguém" |
| `opt_out` | pedido de `#/sair` aceito (2xx) |

No modo apresentação (Titan #948) nenhum evento é enviado.

- Envio por `navigator.sendBeacon` (Blob `application/json`); se o navegador recusar, `fetch` com `keepalive`, `credentials: 'omit'`, `cache: 'no-store'` e `referrerPolicy: 'no-referrer'`
- **O backend deve**: responder `204` (ou `202`) sem corpo; aceitar só os três campos (rejeitar extras com 400) e os eventos da lista; **não guardar IP, User-Agent, cookies nem cabeçalhos** (agregar contagens por evento/step/dia é suficiente); aplicar rate limit por IP só em memória; corpo pequeno (o proxy já limita a 16 KB)
- Nunca enviar respostas da triagem, nome, telefone, local, tipo sanguíneo ou qualquer identificador. Novo evento? Atualize esta tabela e o backend

## SEO e compartilhamento (Titan #817)
- `index.html`: título e descrição pt-BR, `canonical` `https://hemo-conecta.zoryuz.com/`, `theme-color`, favicon SVG, `apple-touch-icon.png`, Open Graph/Twitter (`summary_large_image`) e JSON-LD `WebSite` + `Organization` + `WebPage` (sem alegações médicas)
- `public/og-image.png` (1200x630) é gerada de `public/hero.jpeg` + `scripts/og/og-image.html` por `scripts/og/generate.mjs` (Chromium do Playwright em Docker; comando no cabeçalho do script), que também gera `apple-touch-icon.png` do `favicon.svg`. Mudou o texto? Regere e faça commit do PNG
- `public/robots.txt` (bloqueia `/api/`) e `public/sitemap.xml` (só a raiz; `#/sair` é rota por hash e não entra)
- O título da aba muda por tela (`<título> | Hemo Conecta`) e volta ao título da página inicial na boas-vindas

## Acessibilidade (Titan #811)
Checklist WCAG 2.2 AA com status por item em `docs/acessibilidade-wcag22.md`. axe-core roda no e2e (`e2e/acessibilidade.spec.ts`) e falha com violação séria ou crítica.

## Mensagens de interrupção
Quem não pode doar recebe um convite para ajudar de outro jeito, não um beco sem saída. Título da página: **"Você ainda pode salvar vidas"** (subtítulo "Obrigado por responder com sinceridade").
- **Pausa sem cadastro** (menor de 16, menos de 50 kg): selo "Pausa temporária", título "Sua doação só precisa esperar um pouco", a regra (`reason`) e convite para voltar e refazer a triagem. Prazos com data não chegam mais a esta tela (vão para o cadastro).
- **Definitivo**: selo "Outra forma de ajudar", título "Sua vontade de ajudar já faz diferença" e a regra em uma frase, sem tom de recusa. Para a pergunta sensível de impedimentos definitivos a mensagem **não repete nem revela a condição**.
- **Convite para ajudar** (ambos): "Uma doação pode salvar até quatro vidas..." e dois links para o WhatsApp (`https://wa.me/?text=...`, nova aba) com mensagem pt-BR pré-preenchida e a URL do site (`window.location.origin`): "Compartilhar no WhatsApp" (campanha) e "Indicar alguém" (indicação pessoal). Textos em `src/utils/share.ts`.
- **61+ que nunca doou**: "Familiares e amigos de 16 a 60 anos podem fazer a primeira doação: convide alguém, a sua indicação também salva vidas." **70+**: "Familiares e amigos de 16 a 69 anos podem doar..."
- Ações: "Corrigir resposta" (volta à pergunta) e "Voltar ao início".

## Heurísticas de Nielsen (Titan #948)
Auditoria completa em `docs/heuristicas-nielsen.md`. O que mudou no fluxo:
- **Posição lembrada**: o `FlowContext` guarda `resume` (pergunta atual). "Voltar" no cadastro abre a **última** pergunta; Ajuda e `#/sair` voltam ao mesmo ponto; os dados digitados no cadastro ficam guardados ao sair dele
- **Resumo com "Alterar"** no cadastro ("Suas respostas da triagem (N)", recolhido): reabre a pergunta com a resposta preenchida; ao continuar, só aparecem perguntas que a nova resposta abriu (`nextUnansweredQuestion`) e a triagem é reavaliada inteira (uma idade nova pode interromper); depois volta ao cadastro
- **Recomeçar** (triagem e cadastro) com confirmação; apaga respostas e dados digitados
- **Atalhos**: em perguntas de escolha, teclas 1–9 escolhem e Enter continua (fora de campos/botões e sem diálogo aberto); dica e teclas visíveis só a partir de `md`
- **"Por que perguntamos isso?"** em cada pergunta (`Question.why` + fonte de `source`)
- **Máscaras**: telefone `(81) 98888-7777` (8 ou 9 dígitos), CEP `50030-230` quando o campo só tem números; idade só dígitos, peso com uma vírgula. Telefone incompleto, CEP com menos de 8 números, local ou nome curtos dão erro no próprio campo (ao sair dele e antes do envio): nada é enviado
- **Mensagens de erro** sempre com o que aconteceu + como corrigir (`validateInput`, `utils/masks.ts`, `MESSAGES`)
- **Ajuda** em `#/ajuda` (dúvidas frequentes), linkada na boas-vindas, triagem e cadastro
- Fechar/recarregar a aba com dados digitados no cadastro pede confirmação (`beforeunload`)

## Modo apresentação (Titan #948)
Tour das heurísticas para a disciplina de usabilidade. **O público nunca vê nada disso sem um token válido.**
- Entrada: `#/apresentacao?t=<token>` → `GET ${VITE_API_BASE}/api/v1/apresentacao/verificar?t=<token>` (gateway em produção, proxy `/api/` no contêiner; `credentials: omit`, `no-store`). `204` = válido; `401`/`403` = "Link de apresentação inválido ou expirado"; outra resposta/rede = "Não conseguimos verificar o link agora" com "Tentar de novo"
- Válido: `sessionStorage['hemo-conecta:apresentacao'] = {"exp": <epoch ms>}` (só nesta aba; 12 h a partir de agora, o backend ainda não informa a expiração), o **token não é guardado** e sai da URL e do histórico (`location.replace('#/')`). Sessão vencida desliga sozinha
- Ativo: botões flutuantes "Tour das heurísticas" e "Sair do modo apresentação"; **o cadastro e o `#/sair` só simulam o envio** (nenhuma chamada a `/api/v1/donors`) e **as métricas não são enviadas**
- Tour (`src/presentation/`): `tourSteps.ts` (28 passos em dados: `{id, heuristic, title, screen, how, target, fallbackTarget?, ux, technical}`), `tourScreens.ts` (leva o app à tela do passo com respostas fictícias: mulher, 34 anos, doou há 30 dias, tatuagem há 3 meses; contato "Maria Exemplo"), `HeuristicsTour.tsx` (motor sem dependência: `<dialog>` modal, Tab preso no cartão, Esc fecha, ←/→ navegam, destaque em `[data-tour="<id>"]`, rolagem até o alvo, cartão em folha inferior no celular, sem animação com movimento reduzido), índice das 10 heurísticas e "Passo N de 28"
- Backend em construção em paralelo; os e2e simulam o endpoint (`page.route`)

## Gancho futuro: lembrete por WhatsApp
O `available_from` enviado ao backend é o gancho para o hemocentro chamar a pessoa (ou um lembrete por WhatsApp) na data certa. O envio e o consentimento já existem (Titan #857, #816); o lembrete em si depende do sistema do hemocentro.

## A confirmar com o hemocentro
- **Idade 60 x 61**: usamos "a partir de 61 anos, só quem já doou" (orientação MS). Confirmar se o corte é 60 ou 61 e se "já doou" significa qualquer doação anterior ou doação antes dos 60.
- **16–17 anos**: qual documento de autorização é aceito e se o responsável precisa estar presente.
- **Frequência anual máxima** (homens 4, mulheres 3 doações em 12 meses): não verificada, só o intervalo desde a última doação.
- **Condições do dia da doação** (não perguntadas desde o Titan #936): prazos após gripe/Covid (MS 7 dias para gripe, ANVISA 10 dias para Covid) e após procedimentos odontológicos (1 dia limpeza/restauração, 7 dias extração/canal) ficam com a triagem presencial; confirmar se o hemocentro quer alguma delas de volta no cadastro.
- **Alimentação**: a dica "evite comida gordurosa nas 3 horas antes" segue o pedido do produto; há orientações públicas com 3 e com 4 horas. Confirmar o prazo usado pelo hemocentro.
- **Adiamentos longos**: se o hemocentro prefere não receber cadastros com data muito distante (ex.: transfusão, 12 meses) ou quer um lembrete antes de chamar.
- **Cirurgias**: usamos 6 meses para qualquer cirurgia com internação; a MS cita 3 meses para porte menor (apendicite, hérnia, varizes) e outros prazos para casos específicos.
- **Piercing**: piercing oral/genital pode ter regra própria (prazo após a retirada); usamos 12 meses para qualquer piercing.
- **Aborto**: prazo após abortamento não está coberto nas perguntas.
- **Malária**: prazo após viagem (usamos 30 dias a partir de hoje), lista de áreas endêmicas, regra para quem **mora** na região amazônica e para quem **já teve malária**.
- **Peso abaixo de 50 kg e idade abaixo de 16**: pausa sem cadastro (ver "Decisões"); confirmar se o hemocentro quer cadastrar adolescentes de 15 anos para chamar aos 16.
- **Outros critérios** só avaliados presencialmente (medicamentos, vacinas, doenças crônicas, endoscopia, comportamento de risco, febre amarela etc.).
