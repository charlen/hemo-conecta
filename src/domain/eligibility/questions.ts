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
export const FLU_WAIT_DAYS = 10
export const DENTAL_SIMPLE_WAIT_DAYS = 1
export const DENTAL_INVASIVE_WAIT_DAYS = 7
export const BIRTH_WAIT_DAYS = { vaginal: 90, cesarean: 180 } as const
export const BREASTFEEDING_MONTHS = 12
export const TATTOO_WAIT_MONTHS = 12
export const SURGERY_WAIT_MONTHS = 6
export const TRANSFUSION_WAIT_MONTHS = 12
export const MALARIA_TRAVEL_WAIT_DAYS = 30

const YES_NO = [
  { value: true, label: 'Sim' },
  { value: false, label: 'Não' }
]

/** Temporary outcome with a return date, or eligible when the date has already passed. */
function waitUntil(returnDate: IsoDate, today: IsoDate, reason: string): Evaluation {
  return isBefore(today, returnDate) ? { outcome: 'temporary', reason, returnDate } : ELIGIBLE
}

const isFemale = (a: Answers) => a.sex !== 'Masculino'
const hadBirth = (a: Answers) => isFemale(a) && a.recentBirth !== 'no'

export const questions: Question[] = [
  {
    id: 'sex',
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
    type: 'number',
    text: 'Qual é o seu peso?',
    inputLabel: 'Peso em quilogramas',
    unit: 'kg',
    min: 1,
    max: 300,
    source: 'PC5/MS: peso mínimo de 50 kg (inclusive).',
    evaluate: ({ weight }) => {
      if (weight === undefined || weight >= MIN_WEIGHT_KG) return ELIGIBLE
      return {
        outcome: 'temporary',
        reason: `O peso mínimo para doar é ${MIN_WEIGHT_KG} kg. Abaixo disso, a quantidade de sangue coletada representa uma parte grande demais do seu volume de sangue e a doação pode fazer mal a você. Se o seu peso chegar a ${MIN_WEIGHT_KG} kg, você poderá doar.`
      }
    }
  },
  {
    id: 'donatedBefore',
    type: 'choice',
    text: 'Você já doou sangue alguma vez?',
    options: YES_NO,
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
      return waitUntil(
        addDays(lastDonationDate, days),
        today,
        `Para ${who}, o intervalo mínimo entre doações é de ${days} dias. Esse tempo permite que o seu corpo reponha o sangue doado.`
      )
    }
  },
  {
    id: 'flu',
    type: 'choice',
    text: `Nos últimos ${FLU_WAIT_DAYS} dias você teve gripe, resfriado, febre ou sintomas de Covid-19?`,
    options: [
      { value: 'no', label: 'Não' },
      { value: 'symptomatic', label: 'Sim, ainda estou com sintomas' },
      { value: 'recovered', label: 'Sim, mas já melhorei' }
    ],
    source: 'MS: gripe, resfriado e febre — 7 dias após o fim dos sintomas; ANVISA: Covid-19 — 10 dias após a recuperação. Usamos 10 dias para ambos.',
    evaluate: ({ flu }, today) => {
      if (flu === 'symptomatic') {
        return {
          outcome: 'temporary',
          reason: `Para proteger você e quem vai receber o sangue, é preciso estar totalmente recuperado. Depois que os sintomas passarem, aguarde ${FLU_WAIT_DAYS} dias e volte para doar.`
        }
      }
      if (flu === 'recovered') {
        return waitUntil(
          addDays(today, FLU_WAIT_DAYS),
          today,
          `Após gripe, febre ou Covid-19 é preciso aguardar ${FLU_WAIT_DAYS} dias da recuperação completa. Por segurança, contamos o prazo a partir de hoje.`
        )
      }
      return ELIGIBLE
    }
  },
  {
    id: 'alcohol',
    type: 'choice',
    text: 'Você ingeriu bebida alcoólica nas últimas 12 horas?',
    options: YES_NO,
    source: 'PC5/MS: não ingerir bebida alcoólica nas 12 horas anteriores à doação.',
    evaluate: ({ alcohol }, today) =>
      alcohol
        ? waitUntil(addDays(today, 1), today, 'É preciso estar 12 horas sem ingerir bebida alcoólica para doar. Não tem problema: é só escolher outro dia.')
        : ELIGIBLE
  },
  {
    id: 'poorSleep',
    type: 'choice',
    text: 'Você dormiu menos de 6 horas na última noite?',
    options: YES_NO,
    source: 'MS: ter dormido pelo menos 6 horas nas últimas 24 horas.',
    evaluate: ({ poorSleep }, today) =>
      poorSleep
        ? waitUntil(addDays(today, 1), today, 'Para doar com segurança é preciso ter dormido pelo menos 6 horas. Descanse bem e venha em outro dia.')
        : ELIGIBLE
  },
  {
    id: 'dental',
    type: 'choice',
    text: 'Você fez algum procedimento no dentista recentemente?',
    options: [
      { value: 'no', label: 'Não' },
      { value: 'simple', label: 'Sim, limpeza ou restauração nas últimas 24 horas' },
      { value: 'invasive', label: 'Sim, extração, canal ou cirurgia na boca nos últimos 7 dias' }
    ],
    source: 'MS/PC5: extração dentária ou tratamento de canal — 7 dias; procedimentos simples — 1 dia.',
    evaluate: ({ dental }, today) => {
      if (dental === 'simple') {
        return waitUntil(
          addDays(today, DENTAL_SIMPLE_WAIT_DAYS),
          today,
          'Depois de limpeza ou restauração no dentista é preciso aguardar 1 dia, porque o procedimento pode levar bactérias da boca para o sangue.'
        )
      }
      if (dental === 'invasive') {
        return waitUntil(
          addDays(today, DENTAL_INVASIVE_WAIT_DAYS),
          today,
          `Depois de extração, canal ou cirurgia na boca é preciso aguardar ${DENTAL_INVASIVE_WAIT_DAYS} dias. Por segurança, contamos o prazo a partir de hoje.`
        )
      }
      return ELIGIBLE
    }
  },
  {
    id: 'pregnant',
    type: 'choice',
    text: 'Você está grávida?',
    options: YES_NO,
    appliesTo: isFemale,
    source: 'PC5/MS: gestação é impedimento temporário.',
    evaluate: ({ pregnant }) =>
      pregnant
        ? {
            outcome: 'temporary',
            reason: `Durante a gravidez o seu corpo precisa de todo o sangue para você e o bebê. Depois do parto, aguarde ${BIRTH_WAIT_DAYS.vaginal} dias (parto normal) ou ${BIRTH_WAIT_DAYS.cesarean} dias (cesariana) e, se estiver amamentando, até o bebê completar ${BREASTFEEDING_MONTHS} meses.`
          }
        : ELIGIBLE
  },
  {
    id: 'recentBirth',
    type: 'choice',
    text: `Você teve bebê nos últimos ${BREASTFEEDING_MONTHS} meses?`,
    options: [
      { value: 'no', label: 'Não' },
      { value: 'vaginal', label: 'Sim, parto normal' },
      { value: 'cesarean', label: 'Sim, cesariana' }
    ],
    appliesTo: isFemale,
    source: 'MS: 90 dias após parto normal e 180 dias após cesariana.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'birthDate',
    type: 'date',
    text: 'Qual foi a data do parto?',
    inputLabel: 'Data do parto',
    appliesTo: hadBirth,
    source: 'MS: 90 dias após parto normal e 180 dias após cesariana.',
    evaluate: ({ birthDate, recentBirth }, today) => {
      if (!birthDate || (recentBirth !== 'vaginal' && recentBirth !== 'cesarean')) return ELIGIBLE
      const days = BIRTH_WAIT_DAYS[recentBirth]
      const kind = recentBirth === 'vaginal' ? 'parto normal' : 'cesariana'
      return waitUntil(
        addDays(birthDate, days),
        today,
        `Depois de ${kind} é preciso aguardar ${days} dias para doar, para que o seu corpo se recupere completamente.`
      )
    }
  },
  {
    id: 'breastfeeding',
    type: 'choice',
    text: 'Você está amamentando?',
    options: YES_NO,
    appliesTo: hadBirth,
    source: `MS: amamentação é impedimento se o parto ocorreu há menos de 12 meses.`,
    evaluate: ({ breastfeeding, birthDate }, today) => {
      if (!breastfeeding) return ELIGIBLE
      const reason = `Enquanto amamenta, e até o bebê completar ${BREASTFEEDING_MONTHS} meses, o seu corpo precisa das reservas para você e o bebê. Se parar de amamentar antes disso, consulte o hemocentro.`
      if (!birthDate) return { outcome: 'temporary', reason }
      return waitUntil(addMonths(birthDate, BREASTFEEDING_MONTHS), today, reason)
    }
  },
  {
    id: 'tattoo',
    type: 'choice',
    text: `Nos últimos ${TATTOO_WAIT_MONTHS} meses você fez tatuagem, maquiagem definitiva (micropigmentação) ou colocou piercing?`,
    options: YES_NO,
    source: 'PC5/MS: tatuagem, maquiagem definitiva ou piercing — 12 meses.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'tattooDate',
    type: 'date',
    text: 'Quando foi a tatuagem, micropigmentação ou piercing mais recente?',
    help: 'Se não lembrar o dia exato, informe uma data aproximada.',
    inputLabel: 'Data da tatuagem ou piercing',
    appliesTo: (a) => a.tattoo !== false,
    source: 'PC5/MS: tatuagem, maquiagem definitiva ou piercing — 12 meses.',
    evaluate: ({ tattooDate }, today) =>
      tattooDate
        ? waitUntil(
            addMonths(tattooDate, TATTOO_WAIT_MONTHS),
            today,
            `Depois de tatuagem, micropigmentação ou piercing é preciso aguardar ${TATTOO_WAIT_MONTHS} meses. É o tempo para garantir que nenhuma infecção transmissível pelo sangue passe despercebida nos exames.`
          )
        : ELIGIBLE
  },
  {
    id: 'surgery',
    type: 'choice',
    text: `Nos últimos ${SURGERY_WAIT_MONTHS} meses você fez alguma cirurgia com internação?`,
    help: 'Por exemplo: vesícula, útero, apêndice, hérnia, tireoide ou correção de fratura.',
    options: YES_NO,
    source: 'MS: cirurgias de grande porte — 6 meses (porte menor pode ser 3 meses; usamos 6 meses para todas).',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'surgeryDate',
    type: 'date',
    text: 'Quando foi a cirurgia?',
    inputLabel: 'Data da cirurgia',
    appliesTo: (a) => a.surgery !== false,
    source: 'MS: cirurgias de grande porte — 6 meses.',
    evaluate: ({ surgeryDate }, today) =>
      surgeryDate
        ? waitUntil(
            addMonths(surgeryDate, SURGERY_WAIT_MONTHS),
            today,
            `Depois de uma cirurgia com internação é preciso aguardar ${SURGERY_WAIT_MONTHS} meses para que o seu corpo se recupere completamente.`
          )
        : ELIGIBLE
  },
  {
    id: 'transfusion',
    type: 'choice',
    text: `Nos últimos ${TRANSFUSION_WAIT_MONTHS} meses você recebeu transfusão de sangue?`,
    options: YES_NO,
    source: 'PC5/MS: transfusão de sangue ou hemocomponentes — 12 meses.',
    evaluate: () => ELIGIBLE
  },
  {
    id: 'transfusionDate',
    type: 'date',
    text: 'Quando foi a transfusão?',
    inputLabel: 'Data da transfusão',
    appliesTo: (a) => a.transfusion !== false,
    source: 'PC5/MS: transfusão de sangue ou hemocomponentes — 12 meses.',
    evaluate: ({ transfusionDate }, today) =>
      transfusionDate
        ? waitUntil(
            addMonths(transfusionDate, TRANSFUSION_WAIT_MONTHS),
            today,
            `Quem recebeu transfusão precisa aguardar ${TRANSFUSION_WAIT_MONTHS} meses para doar, por segurança de quem vai receber o sangue.`
          )
        : ELIGIBLE
  },
  {
    id: 'malariaTravel',
    type: 'choice',
    text: `Nos últimos ${MALARIA_TRAVEL_WAIT_DAYS} dias você esteve em região com malária?`,
    help: 'Por exemplo: estados da região amazônica (AC, AM, AP, PA, RO, RR, partes de MT, MA e TO) ou outros países com malária.',
    options: YES_NO,
    source: 'PC5/MS: deslocamento para área endêmica de malária é impedimento temporário (prazo e áreas a confirmar com o hemocentro).',
    evaluate: ({ malariaTravel }, today) =>
      malariaTravel
        ? waitUntil(
            addDays(today, MALARIA_TRAVEL_WAIT_DAYS),
            today,
            `Quem esteve em região com malária precisa aguardar um período antes de doar. Por segurança, calculamos ${MALARIA_TRAVEL_WAIT_DAYS} dias a partir de hoje, mas o prazo depende do local visitado: confirme com o hemocentro.`
          )
        : ELIGIBLE
  },
  {
    id: 'permanentCondition',
    type: 'choice',
    text: 'Alguma destas situações se aplica a você?',
    help: 'Hepatite depois dos 11 anos de idade; diagnóstico de HIV, HTLV ou doença de Chagas; uso, alguma vez, de drogas injetáveis não prescritas. Sua resposta é confidencial e serve apenas para proteger quem vai receber o sangue.',
    options: YES_NO,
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
