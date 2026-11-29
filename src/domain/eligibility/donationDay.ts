/**
 * Conditions that only matter on the day of the donation (Titan #936). They are no longer
 * asked in the screening, which registers people for a later call from the blood center;
 * they are shown as short tips on the registration form instead. Wording stays conservative
 * and only uses numbers sourced in FLOW.md; open points are listed there under
 * "A confirmar com o hemocentro".
 */
export type DonationDayTip = {
  text: string
  /** Short note on the source of the tip. */
  source: string
}

export const DONATION_DAY_TIPS: readonly DonationDayTip[] = [
  {
    text: 'Durma pelo menos 6 horas na noite anterior.',
    source: 'MS: ter dormido pelo menos 6 horas nas últimas 24 horas.'
  },
  {
    text: 'Não tome bebida alcoólica nas 12 horas antes da doação.',
    source: 'PC5/MS: não ingerir bebida alcoólica nas 12 horas anteriores à doação.'
  },
  {
    text: 'Esteja alimentado e evite comida gordurosa nas 3 horas antes.',
    source: 'MS: estar alimentado e evitar alimentos gordurosos antes da doação (prazo a confirmar com o hemocentro).'
  },
  {
    text: 'Esteja sem sintomas de gripe, resfriado ou febre.',
    source: 'MS/ANVISA: gripe, resfriado, febre e Covid-19 impedem a doação até a recuperação (prazos a confirmar com o hemocentro).'
  },
  {
    text: 'Leve um documento oficial com foto.',
    source: 'MS: documento oficial com foto é exigido na doação.'
  },
  {
    text: 'Se fez algum procedimento no dentista recentemente, avise na triagem do hemocentro.',
    source: 'MS/PC5: procedimentos odontológicos têm prazos próprios, avaliados na triagem presencial.'
  }
]
