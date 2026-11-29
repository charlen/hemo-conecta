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
- O estado (`FlowContext`) guarda `deferrals`, `availableFrom` e `availabilityNote`; ao confirmar, `buildRegistration` (`src/utils/registration.ts`) monta o payload com `availableFrom` (ou `availabilityNote`).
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
- Coletar: Nome completo
- Coletar: CEP ou Bairro/Cidade
- Coletar: Telefone com DDD para WhatsApp

Consentimento LGPD e envio do cadastro estão fora deste escopo (Titan 816/857).

## Mensagens de interrupção
Quem não pode doar recebe um convite para ajudar de outro jeito, não um beco sem saída. Título da página: **"Você ainda pode salvar vidas"** (subtítulo "Obrigado por responder com sinceridade").
- **Pausa sem cadastro** (menor de 16, menos de 50 kg): selo "Pausa temporária", título "Sua doação só precisa esperar um pouco", a regra (`reason`) e convite para voltar e refazer a triagem. Prazos com data não chegam mais a esta tela (vão para o cadastro).
- **Definitivo**: selo "Outra forma de ajudar", título "Sua vontade de ajudar já faz diferença" e a regra em uma frase, sem tom de recusa. Para a pergunta sensível de impedimentos definitivos a mensagem **não repete nem revela a condição**.
- **Convite para ajudar** (ambos): "Uma doação pode salvar até quatro vidas..." e dois links para o WhatsApp (`https://wa.me/?text=...`, nova aba) com mensagem pt-BR pré-preenchida e a URL do site (`window.location.origin`): "Compartilhar no WhatsApp" (campanha) e "Indicar alguém" (indicação pessoal). Textos em `src/utils/share.ts`.
- **61+ que nunca doou**: "Familiares e amigos de 16 a 60 anos podem fazer a primeira doação: convide alguém, a sua indicação também salva vidas." **70+**: "Familiares e amigos de 16 a 69 anos podem doar..."
- Ações: "Corrigir resposta" (volta à pergunta) e "Voltar ao início".

## Gancho futuro: lembrete por WhatsApp
O `availableFrom` do cadastro é o gancho para o hemocentro chamar a pessoa (ou um lembrete por WhatsApp) na data certa. Não implementado: depende de backend, consentimento LGPD e envio do cadastro.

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
