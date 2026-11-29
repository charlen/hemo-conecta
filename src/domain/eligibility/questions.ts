import { addDays, addMonths, isBefore, type IsoDate } from './dates'
import type { Answers, Evaluation, Question } from './types'

/*
 * Sources used across the rules (abbreviations used in `source`):
 * - PC5: Portaria de Consolidação MS nº 5/2017, Anexo IV (regulamento técnico de
 *   procedimentos hemoterápicos, origem na Portaria MS nº 158/2016).
 * - MS: Ministério da Saúde, orientação pública "Doação de sangue — quem pode doar" (gov.br/saude).
 * - ANVISA: notas técnicas da ANVISA sobre doação de sangue e Covid-19.
 * Rules are intentionally conservative; open points are listed in FLOW.md
 * under "A confirmar com o hemocentro".
 */

const ELIGIBLE: Evaluation = { outcome: 'eligible', reason: '' }

export const MIN_AGE = 16
export const MAX_AGE = 69
export const ADULT_AGE = 18
/** From this age on, only people who have donated before are accepted. */
export const FIRST_DONATION_MAX_AGE = 60
export const MIN_WEIGHT_KG = 50
export const DONATION_INTERVAL_DAYS = { Masculino: 60, Feminino: 90 } as const
export const BIRTH_WAIT_DAYS = { vaginal: 90, cesarean: 180 } as const
export const BREASTFEEDING_MONTHS = 12
export const TATTOO_WAIT_MONTHS = 12
export const SURGERY_WAIT_MONTHS = 6
export const TRANSFUSION_WAIT_MONTHS = 12
export const MALARIA_TRAVEL_WAIT_DAYS = 30

/** Availability shown on the registration form for pregnancy (no date can be known). */
export const AFTER_PREGNANCY_NOTE =
  'Disponível para doar após a gestação e o período de amamentação — o hemocentro vai orientar.'

/*
 * Yes/no options always carry descriptive labels (Titan #937): the person reads what the
 * answer means ("Não fiz tatuagem nem piercing") instead of a bare "Sim"/"Não" that may
 * be read against a negation in the question.
 */
const options = (yes: string, no: string) => [
  { value: true, label: yes },
  { value: false, label: no }
]

/**
 * Deferral with a date, or eligible when the date has already passed. A deferral does not
 * stop the screening: the person goes on and registers (Titan #936).
 */
function availableFrom(date: IsoDate, today: IsoDate, title: string, reason: string): Evaluation {
  return isBefore(today, date) ? { outcome: 'deferred', title, reason, availableFrom: date } : ELIGIBLE
}

const isFemale = (a: Answers) => a.sex !== 'Masculino'
/** Pregnancy already defers without a date, so birth questions are skipped for pregnant women. */
const notPregnant = (a: Answers) => isFemale(a) && a.pregnant !== true
const hadBirth = (a: Answers) => notPregnant(a) && a.recentBirth !== 'no'

export const questions: Question[] = [
  {
    id: 'sex',
    summaryLabel: 'Sexo biológico',
    why: 'O corpo de homens e mulheres repõe o sangue em tempos diferentes: por isso o intervalo entre doações muda, e algumas perguntas (gravidez, parto) só valem para mulheres.',
    type: 'choice',
    text: 'Qual é o seu sexo biológico?',
    help: 'Ele define o intervalo mínimo entre doações e algumas perguntas específicas.',
    options: [
      { value: 'Masculino', label: 'Masculino' },
      { value: 'Feminino', label: 'Feminino' }
    ],
    source: 'PC5/MS: intervalos e critérios diferentes por sexo.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'age',
    summaryLabel: 'Idade',
    why: 'A doação é segura entre 16 e 69 anos. Abaixo dos 18, a lei pede autorização do responsável.',
    type: 'number',
    text: 'Qual é a sua idade?',
    inputLabel: 'Idade em anos',
    unit: 'anos',
    min: 1,
    max: 120,
    integer: true,
    source: 'PC5/MS: 16 a 69 anos; 16 e 17 anos com consentimento formal do responsável legal.',
    evaluate: ({ age }) => {
      if (age === undefined) return ELIGIBLE
      if (age < MIN_AGE) {
        // Interrupts (no registration): the birthday is unknown and a child under 16 cannot
        // be registered as a donor (see FLOW.md, "Decisões").
        return {
          outcome: 'temporary',
          reason: `A doação de sangue é permitida a partir dos ${MIN_AGE} anos. Que bom que você já quer ajudar: quando completar ${MIN_AGE} anos, volte para fazer a triagem.`
        }
      }
      if (age > MAX_AGE) {
        return {
          outcome: 'permanent',
          reason: `A doação de sangue é permitida até os ${MAX_AGE} anos, para proteger a sua saúde.`,
          invitation: `Familiares e amigos de ${MIN_AGE} a ${MAX_AGE} anos podem doar: convide alguém, a sua indicação também salva vidas.`
        }
      }
      if (age < ADULT_AGE) {
        return {
          ...ELIGIBLE,
          notice: 'Para doar com 16 ou 17 anos é preciso autorização formal do seu responsável legal. Consulte o hemocentro sobre o documento e se ele precisa acompanhar você.'
        }
      }
      return ELIGIBLE
    }
  },
  {
    id: 'weight',
    summaryLabel: 'Peso',
    why: 'Cada doação coleta cerca de 450 ml. Com menos de 50 kg, essa quantidade pesa demais no seu volume de sangue.',
    type: 'number',
    text: 'Qual é o seu peso?',
    inputLabel: 'Peso em quilogramas',
    unit: 'kg',
    min: 1,
    max: 300,
    source: 'PC5/MS: peso mínimo de 50 kg (inclusive).',
    evaluate: ({ weight }) => {
      if (weight === undefined || weight >= MIN_WEIGHT_KG) return ELIGIBLE
      // Interrupts (no registration): there is no date to offer the blood center (see FLOW.md).
      return {
        outcome: 'temporary',
        reason: `O peso mínimo para doar é ${MIN_WEIGHT_KG} kg. Abaixo disso, a quantidade de sangue coletada representa uma parte grande demais do seu volume de sangue e a doação pode fazer mal a você. Se o seu peso chegar a ${MIN_WEIGHT_KG} kg, você poderá doar.`
      }
    }
  },
  {
    id: 'donatedBefore',
    summaryLabel: 'Já doou antes',
    why: 'Quem tem mais de 60 anos só pode doar se já tiver doado antes. Para quem já doou, perguntamos a data da última doação.',
    type: 'choice',
    text: 'Você já doou sangue alguma vez?',
    options: options('Sim, já doei', 'Não, nunca doei'),
    source: 'MS: entre 61 e 69 anos, apenas quem já doou sangue antes. Primeira doação não tem intervalo a cumprir.',
    evaluate: ({ donatedBefore, age }) => {
      if (donatedBefore === false && age !== undefined && age > FIRST_DONATION_MAX_AGE) {
        return {
          outcome: 'permanent',
          reason: `A primeira doação de sangue precisa acontecer até os ${FIRST_DONATION_MAX_AGE} anos; depois disso, só continua doando quem já doou antes.`,
          invitation: `Familiares e amigos de ${MIN_AGE} a ${FIRST_DONATION_MAX_AGE} anos podem fazer a primeira doação: convide alguém, a sua indicação também salva vidas.`
        }
      }
      return ELIGIBLE
    }
  },
  {
    id: 'lastDonationDate',
    summaryLabel: 'Última doação',
    why: 'O corpo precisa de 60 dias (homens) ou 90 dias (mulheres) para repor o sangue doado. Com a data, calculamos quando você pode doar de novo.',
    type: 'date',
    text: 'Quando foi a sua última doação de sangue?',
    help: 'Se não lembrar o dia exato, informe uma data aproximada.',
    inputLabel: 'Data da última doação',
    appliesTo: (a) => a.donatedBefore !== false,
    source: 'PC5/MS: intervalo mínimo de 60 dias para homens e 90 dias para mulheres.',
    evaluate: ({ lastDonationDate, sex }, today) => {
      if (!lastDonationDate) return ELIGIBLE
      const days = sex === 'Masculino' ? DONATION_INTERVAL_DAYS.Masculino : DONATION_INTERVAL_DAYS.Feminino
      const who = sex === 'Masculino' ? 'homens' : 'mulheres'
      return availableFrom(
        addDays(lastDonationDate, days),
        today,
        'Intervalo entre doações',
        `Para ${who}, o intervalo mínimo entre doações é de ${days} dias, o tempo para o corpo repor o sangue doado.`
      )
    }
  },
  {
    id: 'pregnant',
    summaryLabel: 'Gravidez',
    why: 'Durante a gravidez o seu corpo precisa das reservas de sangue e ferro para você e o bebê.',
    type: 'choice',
    text: 'Você está grávida?',
    options: options('Sim, estou grávida', 'Não estou grávida'),
    appliesTo: isFemale,
    source: 'PC5/MS: gestação é impedimento temporário; depois do parto, 90 dias (normal) ou 180 dias (cesariana) e o período de amamentação.',
    evaluate: ({ pregnant }) =>
      pregnant
        ? {
            outcome: 'deferred',
            title: 'Gestação',
            reason: 'Durante a gravidez e a amamentação o seu corpo precisa das reservas para você e o bebê.',
            availabilityNote: AFTER_PREGNANCY_NOTE
          }
        : ELIGIBLE
  },
  {
    id: 'recentBirth',
    summaryLabel: 'Bebê nos últimos 12 meses',
    why: 'Depois do parto o corpo precisa de tempo para se recuperar: o prazo muda entre parto normal e cesariana.',
    type: 'choice',
    text: `Você teve bebê nos últimos ${BREASTFEEDING_MONTHS} meses?`,
    options: [
      { value: 'no', label: 'Não tive bebê nesse período' },
      { value: 'vaginal', label: 'Sim, parto normal' },
      { value: 'cesarean', label: 'Sim, cesariana' }
    ],
    appliesTo: notPregnant,
    source: 'MS: 90 dias após parto normal e 180 dias após cesariana.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'birthDate',
    summaryLabel: 'Data do parto',
    why: 'Com a data do parto calculamos quando termina o prazo de recuperação (90 ou 180 dias).',
    type: 'date',
    text: 'Qual foi a data do parto?',
    inputLabel: 'Data do parto',
    appliesTo: hadBirth,
    source: 'MS: 90 dias após parto normal e 180 dias após cesariana.',
    evaluate: ({ birthDate, recentBirth }, today) => {
      if (!birthDate || (recentBirth !== 'vaginal' && recentBirth !== 'cesarean')) return ELIGIBLE
      const days = BIRTH_WAIT_DAYS[recentBirth]
      const kind = recentBirth === 'vaginal' ? 'parto normal' : 'cesariana'
      return availableFrom(
        addDays(birthDate, days),
        today,
        'Recuperação do parto',
        `Depois de ${kind} são ${days} dias para o seu corpo se recuperar completamente.`
      )
    }
  },
  {
    id: 'breastfeeding',
    summaryLabel: 'Amamentação',
    why: 'Enquanto amamenta, o seu corpo usa as reservas para produzir o leite do bebê.',
    type: 'choice',
    text: 'Você está amamentando?',
    options: options('Sim, estou amamentando', 'Não estou amamentando'),
    appliesTo: hadBirth,
    source: 'MS: amamentação é impedimento se o parto ocorreu há menos de 12 meses.',
    evaluate: ({ breastfeeding, birthDate }, today) => {
      if (!breastfeeding) return ELIGIBLE
      const title = 'Amamentação'
      const reason = `Enquanto amamenta, até o bebê completar ${BREASTFEEDING_MONTHS} meses, o seu corpo precisa das reservas para você e o bebê; se parar antes, avise o hemocentro.`
      if (!birthDate) return { outcome: 'deferred', title, reason, availabilityNote: AFTER_PREGNANCY_NOTE }
      return availableFrom(addMonths(birthDate, BREASTFEEDING_MONTHS), today, title, reason)
    }
  },
  {
    id: 'tattoo',
    summaryLabel: 'Tatuagem ou piercing',
    why: 'Agulhas de tatuagem e piercing podem transmitir infecções que os exames só detectam depois de alguns meses.',
    type: 'choice',
    text: `Nos últimos ${TATTOO_WAIT_MONTHS} meses, você fez tatuagem, maquiagem definitiva (micropigmentação) ou colocou piercing?`,
    options: options('Sim, fiz', 'Não fiz nenhum deles'),
    source: 'PC5/MS: tatuagem, maquiagem definitiva ou piercing — 12 meses.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'tattooDate',
    summaryLabel: 'Data da tatuagem ou piercing',
    why: 'Com a data calculamos quando terminam os 12 meses de espera.',
    type: 'date',
    text: 'Quando foi a tatuagem, micropigmentação ou piercing mais recente?',
    help: 'Se não lembrar o dia exato, informe uma data aproximada.',
    inputLabel: 'Data da tatuagem ou piercing',
    appliesTo: (a) => a.tattoo !== false,
    source: 'PC5/MS: tatuagem, maquiagem definitiva ou piercing — 12 meses.',
    evaluate: ({ tattooDate }, today) =>
      tattooDate
        ? availableFrom(
            addMonths(tattooDate, TATTOO_WAIT_MONTHS),
            today,
            'Tatuagem, micropigmentação ou piercing',
            `São ${TATTOO_WAIT_MONTHS} meses para garantir que nenhuma infecção transmissível pelo sangue passe despercebida nos exames.`
          )
        : ELIGIBLE
  },
  {
    id: 'surgery',
    summaryLabel: 'Cirurgia com internação',
    why: 'Depois de uma cirurgia o corpo ainda está se recuperando e pode ter perdido sangue.',
    type: 'choice',
    text: `Nos últimos ${SURGERY_WAIT_MONTHS} meses, você fez alguma cirurgia com internação?`,
    help: 'Por exemplo: vesícula, útero, apêndice, hérnia, tireoide ou correção de fratura.',
    options: options('Sim, fiz cirurgia', 'Não fiz cirurgia'),
    source: 'MS: cirurgias de grande porte — 6 meses (porte menor pode ser 3 meses; usamos 6 meses para todas).',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'surgeryDate',
    summaryLabel: 'Data da cirurgia',
    why: 'Com a data calculamos quando terminam os 6 meses de recuperação.',
    type: 'date',
    text: 'Quando foi a cirurgia?',
    inputLabel: 'Data da cirurgia',
    appliesTo: (a) => a.surgery !== false,
    source: 'MS: cirurgias de grande porte — 6 meses.',
    evaluate: ({ surgeryDate }, today) =>
      surgeryDate
        ? availableFrom(
            addMonths(surgeryDate, SURGERY_WAIT_MONTHS),
            today,
            'Cirurgia',
            `Depois de uma cirurgia com internação são ${SURGERY_WAIT_MONTHS} meses para o seu corpo se recuperar completamente.`
          )
        : ELIGIBLE
  },
  {
    id: 'transfusion',
    summaryLabel: 'Transfusão',
    why: 'Quem recebeu sangue espera 12 meses para garantir que nenhuma infecção passe despercebida nos exames.',
    type: 'choice',
    text: `Nos últimos ${TRANSFUSION_WAIT_MONTHS} meses, você recebeu transfusão de sangue?`,
    options: options('Sim, recebi', 'Não recebi'),
    source: 'PC5/MS: transfusão de sangue ou hemocomponentes — 12 meses.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'transfusionDate',
    summaryLabel: 'Data da transfusão',
    why: 'Com a data calculamos quando terminam os 12 meses de espera.',
    type: 'date',
    text: 'Quando foi a transfusão?',
    inputLabel: 'Data da transfusão',
    appliesTo: (a) => a.transfusion !== false,
    source: 'PC5/MS: transfusão de sangue ou hemocomponentes — 12 meses.',
    evaluate: ({ transfusionDate }, today) =>
      transfusionDate
        ? availableFrom(
            addMonths(transfusionDate, TRANSFUSION_WAIT_MONTHS),
            today,
            'Transfusão de sangue',
            `Quem recebeu transfusão aguarda ${TRANSFUSION_WAIT_MONTHS} meses, por segurança de quem vai receber o sangue.`
          )
        : ELIGIBLE
  },
  {
    id: 'malariaTravel',
    summaryLabel: 'Região com malária',
    why: 'A malária pode ser transmitida pelo sangue mesmo sem sintomas; por isso quem esteve em região com malária espera um tempo.',
    type: 'choice',
    text: `Nos últimos ${MALARIA_TRAVEL_WAIT_DAYS} dias, você esteve em alguma região com malária?`,
    help: 'Por exemplo: estados da região amazônica (AC, AM, AP, PA, RO, RR, partes de MT, MA e TO) ou outros países com malária.',
    options: options('Sim, estive', 'Não estive'),
    source: 'PC5/MS: deslocamento para área endêmica de malária é impedimento temporário (prazo e áreas a confirmar com o hemocentro).',
    evaluate: ({ malariaTravel }, today) =>
      malariaTravel
        ? availableFrom(
            addDays(today, MALARIA_TRAVEL_WAIT_DAYS),
            today,
            'Viagem a região com malária',
            `Por segurança, contamos ${MALARIA_TRAVEL_WAIT_DAYS} dias a partir de hoje, mas o prazo depende do local visitado e o hemocentro vai confirmar.`
          )
        : ELIGIBLE
  },
  {
    id: 'permanentCondition',
    summaryLabel: 'Situações definitivas',
    why: 'Essas condições podem ser transmitidas pelo sangue. A pergunta protege quem vai receber a doação, e a resposta não é enviada nem guardada.',
    type: 'choice',
    text: 'Alguma destas situações já aconteceu com você?',
    help: 'Hepatite depois dos 11 anos de idade; diagnóstico de HIV, HTLV ou doença de Chagas; uso, alguma vez, de drogas injetáveis não prescritas. Sua resposta é confidencial e serve apenas para proteger quem vai receber o sangue.',
    options: options('Sim, pelo menos uma', 'Não, nenhuma delas'),
    source: 'PC5/MS: impedimentos definitivos — hepatite após os 11 anos; hepatites B e C, HIV, HTLV e doença de Chagas; uso de drogas ilícitas injetáveis.',
    evaluate: ({ permanentCondition }) =>
      permanentCondition
        ? {
            outcome: 'permanent',
            reason: 'Para proteger quem recebe o sangue, a doação não é indicada no seu caso, e isso não é um julgamento sobre você.'
          }
        : ELIGIBLE
  }
]
