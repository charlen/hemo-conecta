import { expect, test, type Page } from '@playwright/test'
import { HEURISTICS, TOUR_STEPS } from '../src/presentation/tourSteps'
import { audit, countRequests, fillContact, reachForm, shot, TODAY } from './helpers'

/**
 * Presentation mode (Titan #948): only `#/apresentacao?t=<token>` with a token the backend
 * accepts turns it on. The backend is mocked: t=valido → 204, anything else → 401.
 */

const STORAGE_KEY = 'hemo-conecta:apresentacao'

async function mockVerify(page: Page) {
  const tokens: string[] = []
  await page.route('**/api/v1/apresentacao/verificar*', async (route) => {
    const token = new URL(route.request().url()).searchParams.get('t') ?? ''
    tokens.push(token)
    await route.fulfill({ status: token === 'valido' ? 204 : 401, body: '' })
  })
  return tokens
}

async function activate(page: Page) {
  await page.clock.setFixedTime(TODAY)
  const tokens = await mockVerify(page)
  await page.goto('/#/apresentacao?t=valido')
  await expect(page.getByTestId('presentation-controls')).toBeVisible()
  return tokens
}

/** The spotlight frames the step's target (or its fallback on small screens). */
async function expectSpotlightOn(page: Page, stepIndex: number) {
  const step = TOUR_STEPS[stepIndex]
  await expect(page.getByTestId('tour-progress')).toHaveText(`Passo ${stepIndex + 1} de ${TOUR_STEPS.length}`)
  await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toHaveText(step.title)
  await expect(page.getByTestId('tour-heuristic')).toHaveText(`Heurística ${step.heuristic} · ${HEURISTICS[step.heuristic]}`)
  await expect
    .poll(
      async () =>
        page.evaluate(
          ({ target, fallback }) => {
            const pick = (id?: string) => (id ? document.querySelector<HTMLElement>(`[data-tour="${id}"]`) : null)
            let el = pick(target)
            if (!el || el.getClientRects().length === 0) el = pick(fallback)
            const spot = document.querySelector<HTMLElement>('[data-testid="tour-spotlight"]')
            if (!el || !spot) return 'sem alvo'
            const a = el.getBoundingClientRect()
            const b = spot.getBoundingClientRect()
            const inside = b.left <= a.left + 1 && b.top <= a.top + 1 && b.right >= a.right - 1 && b.bottom >= a.bottom - 1
            const tight = b.width - a.width <= 20 && b.height - a.height <= 20
            const onScreen = a.bottom > 0 && a.top < window.innerHeight
            return inside && tight && onScreen ? 'ok' : `alvo ${JSON.stringify(a)} luz ${JSON.stringify(b)}`
          },
          { target: step.target, fallback: step.fallbackTarget }
        ),
      { message: `${step.id} destacado`, timeout: 8000 }
    )
    .toBe('ok')
}

test.describe('Modo apresentação (Titan #948)', () => {
  test('o público não vê nada do modo apresentação', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
    await expect(page.getByText('Tour das heurísticas')).toHaveCount(0)
    await expect(page.getByTestId('tour')).toHaveCount(0)
  })

  test('link inválido mostra a mensagem curta e não ativa o modo', async ({ page }, testInfo) => {
    const tokens = await mockVerify(page)
    await page.goto('/#/apresentacao?t=errado')
    await expect(page.getByRole('heading', { level: 2, name: 'Link de apresentação inválido ou expirado' })).toBeVisible()
    expect(tokens).toEqual(['errado'])
    await expect(page.getByTestId('presentation-controls')).toHaveCount(0)
    expect(await page.evaluate((k) => sessionStorage.getItem(k), STORAGE_KEY)).toBeNull()
    await audit(page, testInfo, 'apresentacao-link-invalido')
    await shot(page, testInfo, '40-apresentacao-link-invalido', 'Modo apresentação: link inválido ou expirado')
    await page.getByRole('button', { name: 'Ir para a página inicial' }).click()
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()

    // No token at all: same message, no call to the backend.
    await page.goto('/#/apresentacao')
    await expect(page.getByTestId('presentation-invalid')).toBeVisible()
    expect(tokens).toEqual(['errado'])
  })

  test('link válido ativa o modo, guarda só {exp} e tira o token da URL', async ({ page }, testInfo) => {
    const tokens = await activate(page)
    expect(tokens).toEqual(['valido'])
    expect(new URL(page.url()).hash).toBe('#/')
    expect(page.url()).not.toContain('valido')
    const stored = JSON.parse((await page.evaluate((k) => sessionStorage.getItem(k), STORAGE_KEY)) ?? '{}')
    expect(Object.keys(stored)).toEqual(['exp'])
    const hours = (stored.exp - (await page.evaluate(() => Date.now()))) / 3_600_000
    expect(hours).toBeGreaterThan(11.9)
    expect(hours).toBeLessThanOrEqual(12)
    await expect(page.getByRole('button', { name: 'Tour das heurísticas' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sair do modo apresentação' })).toBeVisible()
    await audit(page, testInfo, 'apresentacao-ativa')
    await shot(page, testInfo, '41-modo-apresentacao-ativo', 'Modo apresentação ativo: botões discretos "Tour das heurísticas" e "Sair"', false)

    // Survives a reload in the same tab; an expired session turns itself off.
    await page.reload()
    await expect(page.getByTestId('presentation-controls')).toBeVisible()
    await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ exp: Date.now() - 1 })), STORAGE_KEY)
    await page.reload()
    await expect(page.getByTestId('presentation-controls')).toHaveCount(0)
  })

  test('o tour percorre todas as telas destacando cada alvo', async ({ page }, testInfo) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await activate(page)
    await page.getByRole('button', { name: 'Tour das heurísticas' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await audit(page, testInfo, 'tour')

    const shots: Record<string, [string, string]> = {
      'boas-vindas-acao': ['42-tour-boas-vindas', 'Tour, passo 1: uma ação principal na boas-vindas (heurística 8)'],
      'triagem-progresso': ['43-tour-progresso', 'Tour: progresso da jornada destacado (heurística 1)'],
      'triagem-atalhos': ['44-tour-atalhos', 'Tour: atalhos de teclado (heurística 7)'],
      'triagem-erro-numero': ['45-tour-erro', 'Tour: mensagem de erro com a correção (heurística 9)'],
      'interrupcao-motivo': ['46-tour-interrupcao', 'Tour: interrupção explica motivo e caminho (heurística 9)'],
      'cadastro-resumo': ['47-tour-resumo', 'Tour: resumo das respostas com "Alterar" (heurística 6)'],
      'cadastro-enviar': ['48-tour-envio-simulado', 'Tour: envio só simulado no modo apresentação (heurística 5)'],
      'sucesso-status': ['49-tour-sucesso', 'Tour: confirmação clara do envio, simulada (heurística 1)'],
      'ajuda-faq': ['50-tour-ajuda', 'Tour: dúvidas frequentes (heurística 10)']
    }
    for (let i = 0; i < TOUR_STEPS.length; i++) {
      await expectSpotlightOn(page, i)
      const named = shots[TOUR_STEPS[i].id]
      if (named) await shot(page, testInfo, named[0], named[1], false)
      if (i < TOUR_STEPS.length - 1) await dialog.getByRole('button', { name: 'Próximo' }).click()
    }
    await dialog.getByRole('button', { name: 'Concluir' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'Tour das heurísticas' })).toBeFocused()
  })

  test('teclado: ←/→ navegam, Tab fica no diálogo, Esc fecha; índice salta para a heurística', async ({ page, browserName }, testInfo) => {
    await activate(page)
    await page.getByRole('button', { name: 'Tour das heurísticas' }).click()
    const dialog = page.getByRole('dialog')
    await expect(page.getByTestId('tour-progress')).toHaveText(`Passo 1 de ${TOUR_STEPS.length}`)
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expectSpotlightOn(page, 2)
    await page.keyboard.press('ArrowLeft')
    await expectSpotlightOn(page, 1)

    if (browserName !== 'webkit') {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="tour"]')))).toBe(true)
      }
    }

    await dialog.getByRole('button', { name: 'Índice' }).click()
    const index = page.getByRole('navigation', { name: 'Índice das heurísticas' })
    await expect(index.getByRole('button')).toHaveCount(10)
    await audit(page, testInfo, 'tour-indice')
    await shot(page, testInfo, '51-tour-indice', 'Tour: índice com as 10 heurísticas e o número de passos', false)
    await index.getByRole('button', { name: /^9\./ }).click()
    const first9 = TOUR_STEPS.findIndex((s) => s.heuristic === 9)
    await expectSpotlightOn(page, first9)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'Tour das heurísticas' })).toBeFocused()
  })

  test('envio do cadastro é bloqueado (simulado) e as métricas param', async ({ page }, testInfo) => {
    const events: string[] = []
    await page.route('**/api/v1/metrics/events', async (route) => {
      events.push(JSON.parse(route.request().postData() ?? '{}').event)
      await route.fulfill({ status: 204, body: '' })
    })
    await activate(page)
    const donors = await countRequests(page, '**/api/v1/donors')
    // The real flow by hand while the mode is on (the mode survives reloads in the same tab).
    await reachForm(page)
    await fillContact(page)
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await expect(page.getByTestId('presentation-submit-note')).toContainText('só simula o envio')
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    await expect(page.getByTestId('simulated-success')).toContainText('nada foi enviado ao hemocentro')
    expect(donors.count).toBe(0)
    // Only the page_view of the first load (before the token was verified) may have been counted.
    expect(events.filter((e) => e !== 'page_view')).toEqual([])
    await shot(page, testInfo, '52-apresentacao-envio-simulado', 'Modo apresentação: cadastro só simulado, nada enviado')
  })

  test('sair do modo apresentação apaga a sessão e volta ao site público', async ({ page }) => {
    await activate(page)
    await page.getByRole('button', { name: 'Sair do modo apresentação' }).click()
    await expect(page.getByTestId('presentation-controls')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
    expect(await page.evaluate((k) => sessionStorage.getItem(k), STORAGE_KEY)).toBeNull()
    await page.reload()
    await expect(page.getByTestId('presentation-controls')).toHaveCount(0)

    // Out of the mode, the submit goes to the backend again.
    const donors = await countRequests(page, '**/api/v1/donors')
    await reachForm(page)
    await fillContact(page)
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await expect(page.getByTestId('presentation-submit-note')).toHaveCount(0)
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    expect(donors.count).toBe(1)
  })
})
