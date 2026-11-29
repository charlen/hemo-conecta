import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'

/** Fixed "today" so return dates are deterministic. */
const TODAY = new Date('2026-12-01T10:00:00-03:00')

/**
 * Saves a screenshot to e2e/shots/<project>/NN-name.png plus a NN-name.png.title
 * file with a human pt-BR title (gallery publishing format).
 */
async function shot(page: Page, testInfo: TestInfo, name: string, title: string) {
  const dir = path.join(testInfo.project.testDir, 'shots', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  // animations: 'disabled' fast-forwards CSS transitions so the shot shows the final state.
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' })
  await writeFile(`${file}.title`, `${title}\n`, 'utf8')
}

async function start(page: Page) {
  await page.clock.setFixedTime(TODAY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Iniciar triagem' }).click()
}

/** Same-day conditions that must never be asked in the screening (Titan #936). */
const SAME_DAY = /dormiu|dormir|sono|alcoólica|gripe|resfriado|febre|covid|dentista|odontol/i

async function expectQuestion(page: Page, text: string | RegExp) {
  const heading = page.getByRole('heading', { level: 3, name: text })
  await expect(heading).toBeVisible()
  expect(await heading.textContent()).not.toMatch(SAME_DAY)
}

async function choose(page: Page, question: string | RegExp, option: string) {
  await expectQuestion(page, question)
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
}

/** Current value of the progress bar (0–100). */
async function progress(page: Page): Promise<number> {
  return Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))
}

async function fill(page: Page, question: string | RegExp, label: string, value: string) {
  await expectQuestion(page, question)
  await page.getByLabel(label).fill(value)
  await page.getByRole('button', { name: 'Continuar' }).click()
}

async function expectShareLinks(page: Page) {
  const share = page.getByRole('link', { name: /Compartilhar no WhatsApp/ })
  const refer = page.getByRole('link', { name: /Indicar alguém/ })
  for (const link of [share, refer]) {
    await expect(link).toBeVisible()
    const href = (await link.getAttribute('href')) ?? ''
    expect(href.startsWith('https://wa.me/?text=')).toBe(true)
    const text = decodeURIComponent(href.slice('https://wa.me/?text='.length))
    expect(text).toContain('Hemo Conecta')
    expect(text).toContain(new URL(page.url()).origin)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await expect(page.getByRole('button', { name: 'Corrigir resposta' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Voltar ao início' })).toBeVisible()
}

async function expectRegistrationForm(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'No dia da doação' })).toBeVisible()
  const tips = page.getByTestId('donation-day-tips')
  await expect(tips).toContainText('Durma pelo menos 6 horas na noite anterior.')
  await expect(tips).toContainText('Não tome bebida alcoólica nas 12 horas antes da doação.')
  await expect(tips).toContainText('Esteja alimentado e evite comida gordurosa nas 3 horas antes.')
  await expect(tips).toContainText('Esteja sem sintomas de gripe, resfriado ou febre.')
  await expect(tips).toContainText('Leve um documento oficial com foto.')
  await expect(tips).toContainText('avise na triagem do hemocentro')
  await expect(page.getByLabel('Nome completo')).toBeVisible()
}

async function fillContact(page: Page) {
  await page.getByLabel('Nome completo').fill('Maria da Silva')
  await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
  await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
}

/** Common tail of the screening for someone with no further impediment. */
async function answerRemainingNo(page: Page) {
  await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
  await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
  await choose(page, /recebeu transfusão/, 'Não recebi')
  await choose(page, /região com malária/, 'Não estive')
  await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')
}

test.describe('Triagem de doadores', () => {
  test('caminho elegível até o formulário de cadastro, sem perguntas do dia da doação', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(TODAY)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Hemo Conecta' })).toBeVisible()
    await shot(page, testInfo, '01-boas-vindas', 'Página inicial de boas-vindas')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()

    await expectQuestion(page, 'Qual é o seu sexo biológico?')
    await expect(page.getByText('Pergunta 1', { exact: true })).toBeVisible()
    const firstProgress = await progress(page)
    expect(firstProgress).toBe(33)
    await page.getByRole('button', { name: 'Feminino', exact: true }).click()
    // Button colors fade (transition-all); wait for the enabled blue before the screenshot.
    await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await shot(page, testInfo, '02-pergunta-sexo', 'Primeira pergunta: sexo biológico com a opção Feminino selecionada')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectQuestion(page, 'Qual é a sua idade?')
    // No jumping total (Titan #931): just the question number.
    await expect(page.getByText('Pergunta 2', { exact: true })).toBeVisible()
    await expect(page.getByText(/Pergunta \d+ de \d+/)).toHaveCount(0)
    expect(await progress(page)).toBeGreaterThan(firstProgress)
    await page.getByLabel('Idade em anos').fill('25')
    await shot(page, testInfo, '03-pergunta-idade', 'Pergunta de idade')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '60')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')

    await expectQuestion(page, 'Quando foi a sua última doação de sangue?')
    await page.getByLabel('Data da última doação').fill('2026-08-01')
    await shot(page, testInfo, '04-pergunta-ultima-doacao', 'Data da última doação')
    await page.getByRole('button', { name: 'Continuar' }).click()

    // Straight from the last donation to pregnancy: no sleep, alcohol, flu or dentist (Titan #936).
    await choose(page, 'Você está grávida?', 'Não estou grávida')
    await choose(page, /teve bebê/, 'Não tive bebê nesse período')

    // Descriptive options instead of a bare Sim/Não (Titan #937).
    await expectQuestion(page, /fez tatuagem/)
    await expect(page.getByRole('button', { name: 'Sim', exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Não fiz nenhum deles', exact: true }).click()
    await shot(page, testInfo, '05-pergunta-tatuagem', 'Tatuagem ou piercing: opções descritivas, "Não fiz nenhum deles" selecionada')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Não estive')

    await expectQuestion(page, 'Alguma destas situações já aconteceu com você?')
    // Step 2 of 3 spans 33% → 66%; the last question is close to the end of the step.
    expect(await progress(page)).toBeGreaterThanOrEqual(63)
    await shot(page, testInfo, '06-pergunta-impedimentos-definitivos', 'Pergunta sobre impedimentos definitivos')
    await page.getByRole('button', { name: 'Não, nenhuma delas', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectRegistrationForm(page)
    await expect(page.getByTestId('availability')).toHaveCount(0)
    await expect(page.getByText('Parabéns, você pode doar').first()).toBeAttached()
    await fillContact(page)
    await shot(page, testInfo, '07-formulario-cadastro', 'Elegível: formulário de cadastro com as dicas "No dia da doação"')

    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
  })

  test('menor de 18 anos é informado sobre autorização do responsável', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await expectQuestion(page, 'Qual é a sua idade?')
    await page.getByLabel('Idade em anos').fill('17')
    await expect(page.getByText(/autorização formal do seu responsável legal/)).toBeVisible()
    await shot(page, testInfo, '08-aviso-responsavel-legal', 'Aviso para doadores de 16 e 17 anos')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expectQuestion(page, 'Qual é o seu peso?')
  })

  test('última doação há 30 dias: segue para o cadastro com a data de disponibilidade', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')
    await fill(page, 'Quando foi a sua última doação de sangue?', 'Data da última doação', '2026-11-01')
    // No interruption: the screening goes on.
    await answerRemainingNo(page)

    await expectRegistrationForm(page)
    const availability = page.getByTestId('availability')
    await expect(availability.getByRole('heading', { name: 'Disponível para doar a partir de' })).toBeVisible()
    await expect(page.getByTestId('available-from')).toHaveText('31 de dezembro de 2026')
    await expect(availability).toHaveAttribute('data-available-from', '2026-12-31')
    await expect(page.getByTestId('deferral-reasons')).toContainText('Intervalo entre doações')
    await expect(page.getByTestId('deferral-reasons')).toContainText('60 dias')
    await expect(page.getByText('Pausa temporária')).toHaveCount(0)
    await fillContact(page)
    await shot(page, testInfo, '09-cadastro-disponivel-a-partir', 'Última doação há 30 dias: cadastro com "Disponível para doar a partir de 31 de dezembro de 2026"')

    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
  })

  test('vários prazos: vale a data mais distante', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '34')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '62')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')
    await fill(page, 'Quando foi a sua última doação de sangue?', 'Data da última doação', '2026-11-01') // → 30/01/2027
    await choose(page, 'Você está grávida?', 'Não estou grávida')
    await choose(page, /teve bebê/, 'Não tive bebê nesse período')
    await choose(page, /fez tatuagem/, 'Sim, fiz')
    await fill(page, /Quando foi a tatuagem/, 'Data da tatuagem ou piercing', '2026-03-10') // → 10/03/2027
    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Sim, estive') // → 31/12/2026
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')

    await expectRegistrationForm(page)
    await expect(page.getByTestId('available-from')).toHaveText('10 de março de 2027')
    const reasons = page.getByTestId('deferral-reasons').getByRole('listitem')
    await expect(reasons).toHaveCount(3)
    await expect(reasons.nth(0)).toContainText('Intervalo entre doações')
    await expect(reasons.nth(0)).toContainText('A partir de 30 de janeiro de 2027')
    await expect(reasons.nth(1)).toContainText('Tatuagem, micropigmentação ou piercing')
    await expect(reasons.nth(2)).toContainText('Viagem a região com malária')
    await shot(page, testInfo, '10-cadastro-varios-prazos', 'Vários prazos: disponível a partir da data mais distante (10 de março de 2027)')
  })

  test('gestação: cadastro sem data, com orientação do hemocentro', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '28')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '64')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await choose(page, 'Você está grávida?', 'Sim, estou grávida')
    // Birth questions are skipped for pregnant women.
    await answerRemainingNo(page)

    await expectRegistrationForm(page)
    await expect(page.getByTestId('available-from')).toHaveCount(0)
    await expect(page.getByTestId('availability-note')).toHaveText(
      'Disponível para doar após a gestação e o período de amamentação — o hemocentro vai orientar.'
    )
    await expect(page.getByTestId('availability')).toHaveAttribute('data-available-from', '')
    await shot(page, testInfo, '11-cadastro-gestacao', 'Gestação: cadastro sem data, disponível após a gestação e a amamentação')
  })

  test('interrupção definitiva com convite para ajudar', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '40')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '75')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Não estive')
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Sim, pelo menos uma')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByText('Outra forma de ajudar')).toBeVisible()
    await expect(page.getByLabel('Nome completo')).toHaveCount(0)
    // The sensitive answer is never restated on screen.
    await expect(page.getByText(/hepatite|HIV|HTLV|Chagas|drogas/i)).toHaveCount(0)
    await expectShareLinks(page)
    await shot(page, testInfo, '12-interrupcao-definitiva', 'Impedimento definitivo: convite para ajudar de outro jeito')

    await page.getByRole('button', { name: 'Voltar ao início' }).click()
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
  })

  test('limite de peso: 49 kg interrompe, 50 kg segue', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '22')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '49,9')

    await expect(page.getByText('Pausa temporária')).toBeVisible()
    await expect(page.getByText(/peso mínimo para doar é 50 kg/)).toBeVisible()
    await expectShareLinks(page)
    await shot(page, testInfo, '13-interrupcao-peso', 'Peso abaixo de 50 kg interrompe a triagem, com convite para ajudar')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '50')
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    await shot(page, testInfo, '14-peso-50kg-aceito', 'Peso de exatamente 50 kg é aceito')
  })

  test('menor de 16 anos: pausa temporária com convite', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '15')

    await expect(page.getByText('Pausa temporária')).toBeVisible()
    await expect(page.getByTestId('reason')).toContainText('permitida a partir dos 16 anos')
    await expect(page.getByLabel('Nome completo')).toHaveCount(0)
    await expectShareLinks(page)
    await shot(page, testInfo, '15-interrupcao-menor-16', 'Menor de 16 anos: pausa temporária, sem cadastro, com convite para ajudar')
  })

  test('opção selecionada é visualmente distinta e Continuar desabilitado é cinza', async ({ page }, testInfo) => {
    await start(page)
    await expectQuestion(page, 'Qual é o seu sexo biológico?')
    const continuar = page.getByRole('button', { name: 'Continuar' })
    const masculino = page.getByRole('button', { name: 'Masculino', exact: true })
    const feminino = page.getByRole('button', { name: 'Feminino', exact: true })

    // Disabled "Continuar" (Titan #933): neutral gray, not the primary blue.
    await expect(continuar).toBeDisabled()
    await expect(continuar).not.toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await expect(continuar).toHaveCSS('cursor', 'not-allowed')
    await shot(page, testInfo, '16-continuar-desabilitado', 'Sem resposta: botão Continuar desabilitado em cinza')

    // Selected option (Titan #930): thick primary border, tinted background, bold text.
    await masculino.click()
    await expect(masculino).toHaveAttribute('aria-pressed', 'true')
    await expect(masculino).toHaveCSS('border-top-color', 'rgb(37, 99, 235)')
    await expect(masculino).toHaveCSS('border-top-width', '3px')
    await expect(masculino).toHaveCSS('background-color', 'rgb(219, 234, 254)')
    await expect(masculino).toHaveCSS('font-weight', '700')
    await expect(feminino).toHaveAttribute('aria-pressed', 'false')
    await expect(feminino).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(continuar).toBeEnabled()
    await expect(continuar).toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await page.mouse.move(0, 0)
    await shot(page, testInfo, '17-opcao-selecionada', 'Opção Masculino selecionada: borda azul, fundo azul-claro e check')
  })

  test('a barra de progresso avança a cada resposta e só volta com Voltar', async ({ page }) => {
    await start(page)
    const seen: number[] = [await progress(page)]
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    seen.push(await progress(page))
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
    seen.push(await progress(page))
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
    seen.push(await progress(page))
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await expectQuestion(page, /fez tatuagem/)
    await expect(page.getByText('Pergunta 5', { exact: true })).toBeVisible()
    seen.push(await progress(page))
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1])

    await page.getByRole('button', { name: 'Voltar' }).click()
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    expect(await progress(page)).toBe(seen[3])
  })

  test('65 anos sem doação anterior recebe convite para ajudar', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '65')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '68')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByTestId('reason')).toContainText('primeira doação de sangue precisa acontecer até os 60 anos')
    await expect(page.getByTestId('invitation')).toContainText('Familiares e amigos de 16 a 60 anos podem fazer a primeira doação')
    await expectShareLinks(page)
    await shot(page, testInfo, '18-convite-65-anos-primeira-doacao', '65 anos, nunca doou: convite para familiares e amigos de 16 a 60 anos')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
  })
})
