import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type TestInfo } from '@playwright/test'

/**
 * WCAG 2.2 AA automated checks (Titan #811) with axe-core on the key screens, plus a
 * keyboard-only walk from the welcome page to the registration. Serious and critical
 * violations fail the test; every violation (any impact) is written to
 * test-results/a11y/<project>/<screen>.json for the checklist in docs/acessibilidade-wcag22.md.
 */

const TODAY = new Date('2026-12-01T10:00:00-03:00')
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
const BLOCKING = new Set(['moderate', 'serious', 'critical'])

async function audit(page: Page, testInfo: TestInfo, screen: string) {
  // Final visual state (no half-done transitions) before measuring contrast.
  await page.evaluate(() =>
    document.getAnimations().forEach((a) => {
      try {
        a.finish()
      } catch {
        a.cancel() // infinite animations (e.g. a pulse) cannot be finished
      }
    })
  )
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 10)
  }))
  const dir = path.join(testInfo.project.testDir, '..', 'test-results', 'a11y', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, `${screen}.json`), JSON.stringify(summary, null, 2), 'utf8')
  const line = summary.map((v) => `${v.id}(${v.impact}, ${v.targets.length})`).join(' ') || 'nenhuma'
  console.log(`[axe] ${testInfo.project.name} ${screen}: ${line}`)
  const blocking = summary.filter((v) => BLOCKING.has(v.impact ?? ''))
  expect(blocking, `violações sérias/críticas em ${screen}`).toEqual([])
}

async function choose(page: Page, question: string | RegExp, option: string) {
  await expect(page.getByRole('heading', { name: question })).toBeVisible()
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
}

async function fill(page: Page, question: string | RegExp, label: string, value: string) {
  await expect(page.getByRole('heading', { name: question })).toBeVisible()
  await page.getByLabel(label).fill(value)
  await page.getByRole('button', { name: 'Continuar' }).click()
}

async function start(page: Page) {
  await page.clock.setFixedTime(TODAY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Iniciar triagem' }).click()
}

async function reachForm(page: Page) {
  await start(page)
  await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
  await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
  await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
  await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
  await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
  await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
  await choose(page, /recebeu transfusão/, 'Não recebi')
  await choose(page, /região com malária/, 'Não estive')
}

test.describe('Acessibilidade (axe-core, WCAG 2.2 AA)', () => {
  test('boas-vindas', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(TODAY)
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
    await audit(page, testInfo, 'boas-vindas')
  })

  test('pergunta de escolha e pergunta numérica com erro', async ({ page }, testInfo) => {
    await start(page)
    await expect(page.getByRole('heading', { name: 'Qual é o seu sexo biológico?' })).toBeVisible()
    await page.getByRole('button', { name: 'Feminino', exact: true }).click()
    await audit(page, testInfo, 'pergunta-escolha')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByLabel('Idade em anos').fill('200')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await audit(page, testInfo, 'pergunta-numero-erro')
  })

  test('cadastro, erros 422 e cadastro recebido', async ({ page }, testInfo) => {
    await reachForm(page)
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')
    await expect(page.getByLabel('Nome completo')).toBeVisible()
    await audit(page, testInfo, 'cadastro')

    let calls = 0
    await page.route('**/api/v1/donors', async (route) => {
      calls += 1
      if (calls === 1) {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'validation', fields: { phone: 'Telefone inválido.' } })
        })
      } else {
        await route.fulfill({ status: 201, contentType: 'application/json', body: '{"id":"a11y","status":"registered"}' })
      }
    })
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
    await page.getByLabel('Telefone com DDD').fill('(41) 1234-5678')
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByTestId('form-error')).toBeVisible()
    await audit(page, testInfo, 'cadastro-erros')

    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    await audit(page, testInfo, 'cadastro-recebido')
  })

  test('interrupção definitiva', async ({ page }, testInfo) => {
    await reachForm(page)
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Sim, pelo menos uma')
    await expect(page.getByText('Outra forma de ajudar')).toBeVisible()
    await audit(page, testInfo, 'interrupcao')
  })

  test('#/sair: formulário e confirmação', async ({ page }, testInfo) => {
    await page.route('**/api/v1/donors/opt-out', (route) =>
      route.fulfill({ status: 202, contentType: 'application/json', body: '{"status":"accepted"}' })
    )
    await page.goto('/#/sair')
    await expect(page.getByRole('heading', { level: 1, name: 'Não quero mais receber mensagens' })).toBeVisible()
    await audit(page, testInfo, 'sair')
    await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
    await page.getByRole('button', { name: 'Parar de receber mensagens' }).click()
    await expect(page.getByTestId('opt-out-done')).toBeVisible()
    await audit(page, testInfo, 'sair-confirmacao')
  })
})

/** Saves a gallery screenshot (same format as triagem.spec.ts). */
async function shot(page: Page, testInfo: TestInfo, name: string, title: string) {
  const dir = path.join(testInfo.project.testDir, 'shots', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' })
  await writeFile(`${file}.title`, `${title}\n`, 'utf8')
}

/** Accessible-ish name of the focused element (label text for inputs). */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el) return ''
    const input = el as HTMLInputElement
    const label = input.labels?.[0]?.textContent ?? ''
    // Visible text without decorative parts (e.g. the shortcut key cap, aria-hidden).
    const clone = el.cloneNode(true) as HTMLElement
    clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
    return `${el.getAttribute('aria-label') ?? ''}${label}${clone.textContent ?? ''}`.replace(/\s+/g, ' ').trim()
  })
}

/** Presses Tab (only Tab) until the focused element's name matches, then checks the focus is visible. */
async function tabTo(page: Page, name: RegExp, max = 40) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    if (name.test(await focusedName(page))) {
      const visible = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const style = getComputedStyle(el)
        const ring = style.boxShadow !== 'none' && style.boxShadow !== ''
        const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
        return ring || outline
      })
      expect(visible, `foco visível em ${name}`).toBe(true)
      return
    }
  }
  throw new Error(`Tab não chegou em ${name}`)
}

test.describe('Teclado', () => {
  test.beforeEach(({ browserName }) => {
    // Safari/WebKit only tabs through form fields by default (Option+Tab for buttons and
    // links); the keyboard walk runs on Chromium (desktop project).
    test.skip(browserName === 'webkit', 'WebKit não navega por botões só com Tab (padrão do Safari)')
  })

  test('pular para o conteúdo é o primeiro foco e leva ao <main>', async ({ page }, testInfo) => {
    await page.goto('/#/sair')
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
    await shot(page, testInfo, '28-pular-para-conteudo', 'Teclado: link "Pular para o conteúdo" visível no primeiro Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()
    // The hash route is kept (#/sair), the skip link does not navigate.
    expect(new URL(page.url()).hash).toBe('#/sair')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Telefone com DDD')).toBeFocused()
  })

  test('triagem completa até o cadastro só com teclado', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(TODAY)
    await page.route('**/api/v1/donors', (route) =>
      route.fulfill({ status: 201, contentType: 'application/json', body: '{"id":"kbd","status":"registered"}' })
    )
    await page.goto('/')
    await tabTo(page, /^Pular para o conteúdo$/)
    await tabTo(page, /^Iniciar triagem$/)
    await page.keyboard.press('Enter')

    const pick = async (question: string | RegExp, option: RegExp) => {
      await expect(page.getByRole('heading', { name: question })).toBeVisible()
      await tabTo(page, option)
      await page.keyboard.press('Space')
      await tabTo(page, /^Continuar$/)
      await page.keyboard.press('Enter')
    }
    const type = async (question: string, label: RegExp, value: string) => {
      await expect(page.getByRole('heading', { name: question })).toBeVisible()
      await tabTo(page, label)
      await page.keyboard.type(value)
      await page.keyboard.press('Enter') // submits the question form
    }

    await expect(page.getByRole('heading', { name: 'Qual é o seu sexo biológico?' })).toBeVisible()
    await tabTo(page, /^Masculino$/)
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: 'Masculino', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await shot(page, testInfo, '29-foco-teclado', 'Teclado: opção Masculino escolhida com Espaço, com anel de foco visível')
    await tabTo(page, /^Continuar$/)
    await page.keyboard.press('Enter')

    await type('Qual é a sua idade?', /Idade em anos/, '30')
    // Focus moves to the new question heading, so screen readers announce it.
    await type('Qual é o seu peso?', /Peso em quilogramas/, '80')
    await pick('Você já doou sangue alguma vez?', /^Não, nunca doei$/)
    await pick(/fez tatuagem/, /^Não fiz nenhum deles$/)
    await pick(/cirurgia com internação/, /^Não fiz cirurgia$/)
    await pick(/recebeu transfusão/, /^Não recebi$/)
    await pick(/região com malária/, /^Não estive$/)
    await pick('Alguma destas situações já aconteceu com você?', /^Não, nenhuma delas$/)

    await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
    await tabTo(page, /^Nome completo$/)
    await page.keyboard.type('Maria da Silva')
    await tabTo(page, /^CEP ou Bairro\/Cidade$/)
    await page.keyboard.type('Centro, Curitiba')
    await tabTo(page, /^Telefone com DDD/)
    await page.keyboard.type('(41) 99999-0000')
    await tabTo(page, /^Não sei/)
    await tabTo(page, /Autorizo o hemocentro/)
    await page.keyboard.press('Space')
    await expect(page.getByRole('checkbox', { name: /Autorizo o hemocentro/ })).toBeChecked()
    await tabTo(page, /^Confirmar cadastro$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Obrigado! Seus dados chegaram ao hemocentro.' })).toBeFocused()
  })
})

test.describe('Movimento reduzido', () => {
  test('movimento reduzido: sem animação de pulso nem transição da barra', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const pulse = page.locator('.motion-safe\\:animate-pulse')
    await expect(pulse).toHaveCSS('animation-name', 'none')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()
    const fill = page.getByRole('progressbar').locator('div')
    const duration = await fill.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))
    expect(duration).toBeLessThan(0.01)
  })
})
