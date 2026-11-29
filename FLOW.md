# Fluxo de Triagem Hemo Conecta

## Princípios
- Uma pergunta por tela
- Interrupção imediata em caso de inelegibilidade, dizendo se o impedimento é **temporário** (com data de retorno quando possível) ou **definitivo**
- Coleta de dados pessoais apenas após aprovação total
- Tom empático, pedagógico, não julgador e focado em segurança
- Critérios conservadores: na dúvida, o prazo maior; pontos abertos ficam em "A confirmar com o hemocentro"

## Fontes
- **PC5**: Portaria de Consolidação MS nº 5/2017, Anexo IV (regulamento técnico de procedimentos hemoterápicos, origem na Portaria MS nº 158/2016)
- **MS**: Ministério da Saúde, orientação pública "Doação de sangue — quem pode doar" (gov.br/saude)
- **ANVISA**: notas técnicas sobre doação de sangue e Covid-19

A triagem do Hemo Conecta é uma **pré-triagem informativa**. A triagem clínica oficial é feita presencialmente no hemocentro.

## Implementação
- Regras puras em `src/domain/eligibility/` (`questions.ts` define perguntas, condições e regras; `evaluator.ts` avalia e navega; `dates.ts` faz cálculo de datas).
- Cada resposta é avaliada para `{ outcome: 'eligible' | 'temporary' | 'permanent', reason, returnDate?, notice? }`.
- `returnDate` = primeiro dia em que a pessoa pode doar (ISO), exibido em pt-BR ("31 de dezembro de 2026").
- Perguntas condicionais (`appliesTo`) aparecem a menos que uma resposta anterior as descarte.
- `invitation` (opcional) substitui o convite padrão da tela de interrupção (ex.: 61+ sem doação anterior).

## Progresso
- O contador mostra apenas **"Pergunta N"** (N = perguntas já respondidas + 1). Não há total: ele mudaria conforme perguntas condicionais entram ou saem ("1 de 21" e depois "2 de 17"), e qualquer estimativa poderia enganar.
- A barra (`role="progressbar"`) cobre a jornada inteira: passo 2 (triagem) vai de 33% a 66% e o passo 3 (cadastro) é 100%. Dentro da triagem, `screeningProgress(id)` = posição da pergunta na ordem fixa completa ÷ 21. Ela só avança enquanto a pessoa segue (pula à frente quando perguntas não se aplicam) e só recua com "Voltar".

## Árvore de decisão

| # | Pergunta | Aparece quando | Regra | Resultado | Fonte |
|---|----------|----------------|-------|-----------|-------|
| 1 | Sexo biológico (Masculino/Feminino) | sempre | define intervalo e perguntas específicas | — | PC5/MS |
| 2 | Idade | sempre | < 16 → temporário (sem data); 16–17 → elegível com **aviso** de autorização formal do responsável legal (não bloqueia); 18–69 → elegível; ≥ 70 → definitivo | PC5/MS |
| 3 | Peso (kg) | sempre | ≥ 50 kg (inclusive) elegível; < 50 → temporário (sem data) | PC5/MS |
| 4 | Já doou sangue alguma vez? | sempre | idade ≥ 61 e primeira doação → definitivo; primeira doação pula a pergunta 5 | MS |
| 5 | Data da última doação | já doou | homens 60 dias, mulheres 90 dias → temporário com data = última doação + intervalo | PC5/MS |
| 6 | Gripe, resfriado, febre ou Covid-19 nos últimos 10 dias? | sempre | ainda com sintomas → temporário (aguardar 10 dias após melhora, sem data); já melhorou → temporário, data = hoje + 10 dias (conservador) | MS (gripe 7 dias), ANVISA (Covid 10 dias) |
| 7 | Bebida alcoólica nas últimas 12 h? | sempre | sim → temporário, data = amanhã ("venha em outro dia") | PC5/MS |
| 8 | Dormiu menos de 6 h na última noite? | sempre | sim → temporário, data = amanhã | MS |
| 9 | Procedimento no dentista recente? | sempre | limpeza/restauração nas últimas 24 h → amanhã; extração, canal ou cirurgia na boca nos últimos 7 dias → hoje + 7 dias (conservador) | MS/PC5 |
| 10 | Está grávida? | Feminino | sim → temporário (sem data; explica 90/180 dias após o parto) | PC5/MS |
| 11 | Teve bebê nos últimos 12 meses? (não / parto normal / cesariana) | Feminino | sim → perguntas 12 e 13 | MS |
| 12 | Data do parto | teve bebê | parto normal + 90 dias; cesariana + 180 dias → temporário com data | MS |
| 13 | Está amamentando? | teve bebê | sim → temporário, data = parto + 12 meses | MS |
| 14 | Tatuagem, micropigmentação ou piercing nos últimos 12 meses? | sempre | sim → pergunta 15 | PC5/MS |
| 15 | Data da tatuagem/piercing mais recente | respondeu sim | + 12 meses → temporário com data | PC5/MS |
| 16 | Cirurgia com internação nos últimos 6 meses? | sempre | sim → pergunta 17 | MS |
| 17 | Data da cirurgia | respondeu sim | + 6 meses → temporário com data | MS |
| 18 | Transfusão de sangue nos últimos 12 meses? | sempre | sim → pergunta 19 | PC5/MS |
| 19 | Data da transfusão | respondeu sim | + 12 meses → temporário com data | PC5/MS |
| 20 | Esteve em região com malária nos últimos 30 dias? | sempre | sim → temporário, data = hoje + 30 dias, pedindo confirmação com o hemocentro | PC5/MS |
| 21 | Impedimentos definitivos (uma pergunta, sim/não): hepatite após os 11 anos; diagnóstico de HIV, HTLV ou doença de Chagas; uso, alguma vez, de drogas injetáveis não prescritas | sempre | sim → definitivo | PC5/MS |

Perguntas com data não aceitam datas futuras. Quando a data informada já cumpre o prazo, a pessoa segue normalmente.
Um homem que doa pela primeira vez responde 13 perguntas; uma mulher que já doou e teve bebê responde até 21.

## Sucesso
Se todas as etapas forem aprovadas (avisos não bloqueantes aparecem no topo):
- Coletar: Nome completo
- Coletar: CEP ou Bairro/Cidade
- Coletar: Telefone com DDD para WhatsApp

Consentimento LGPD e envio do cadastro estão fora deste escopo (Titan 816/857).

## Mensagens de interrupção
Quem não pode doar recebe um convite para ajudar de outro jeito, não um beco sem saída. Título da página: **"Você ainda pode salvar vidas"** (subtítulo "Obrigado por responder com sinceridade").
- **Temporário**: selo "Pausa temporária", título "Sua doação só precisa esperar um pouco", a regra em uma frase (`reason`), caixa em destaque "Você poderá doar a partir de <data pt-BR>" com "Guarde essa data. Em breve você poderá pedir um lembrete para quando chegar o dia." (só texto; nenhum dado é coletado). Sem data: convite para voltar e refazer a triagem.
- **Definitivo**: selo "Outra forma de ajudar", título "Sua vontade de ajudar já faz diferença" e a regra em uma frase, sem tom de recusa. Para a pergunta sensível de impedimentos definitivos a mensagem **não repete nem revela a condição**.
- **Convite para ajudar** (ambos): "Uma doação pode salvar até quatro vidas..." e dois links para o WhatsApp (`https://wa.me/?text=...`, nova aba) com mensagem pt-BR pré-preenchida e a URL do site (`window.location.origin`): "Compartilhar no WhatsApp" (campanha) e "Indicar alguém" (indicação pessoal). Textos em `src/utils/share.ts`.
- **61+ que nunca doou**: "Familiares e amigos de 16 a 60 anos podem fazer a primeira doação: convide alguém, a sua indicação também salva vidas." **70+**: "Familiares e amigos de 16 a 69 anos podem doar..."
- Ações: "Corrigir resposta" (volta à pergunta) e "Voltar ao início".

## Gancho futuro: lembrete por WhatsApp
A `returnDate` de um impedimento temporário é o gancho para um futuro lembrete por WhatsApp ("a partir de hoje você já pode doar"). Não implementado: depende de backend, consentimento LGPD e envio do cadastro.

## A confirmar com o hemocentro
- **Idade 60 x 61**: usamos "a partir de 61 anos, só quem já doou" (orientação MS). Confirmar se o corte é 60 ou 61 e se "já doou" significa qualquer doação anterior ou doação antes dos 60.
- **16–17 anos**: qual documento de autorização é aceito e se o responsável precisa estar presente.
- **Frequência anual máxima** (homens 4, mulheres 3 doações em 12 meses): não verificada, só o intervalo desde a última doação.
- **Gripe/Covid**: unificamos em 10 dias após a recuperação (gripe é 7 dias pela MS); confirmar prazo vigente para Covid-19 e se o prazo conta do fim dos sintomas.
- **Procedimentos odontológicos**: prazos de 1 dia (limpeza/restauração) e 7 dias (extração/canal) e prazo para cirurgia bucal com anestesia geral.
- **Cirurgias**: usamos 6 meses para qualquer cirurgia com internação; a MS cita 3 meses para porte menor (apendicite, hérnia, varizes) e outros prazos para casos específicos.
- **Piercing**: piercing oral/genital pode ter regra própria (prazo após a retirada); usamos 12 meses para qualquer piercing.
- **Aborto**: prazo após abortamento não está coberto nas perguntas.
- **Malária**: prazo após viagem (usamos 30 dias a partir de hoje), lista de áreas endêmicas, regra para quem **mora** na região amazônica e para quem **já teve malária**.
- **Peso abaixo de 50 kg e idade abaixo de 16**: tratados como temporários sem data.
- **Outros critérios** só avaliados presencialmente (medicamentos, vacinas, doenças crônicas, endoscopia, comportamento de risco, febre amarela, documento com foto, estar alimentado etc.).
