import { expect, test, type Page } from '@playwright/test'

/** SEO tags (Titan #817) and the privacy-friendly conversion counter. */

const SITE = 'https://hemo-conecta.zoryuz.com/'

async function meta(page: Page, selector: string) {
  return page.locator(`head ${selector}`).getAttribute('content')
}

test.describe('SEO e Open Graph', () => {
  test('título, descrição, canonical, Open Graph, Twitter e JSON-LD', async ({ page, request }) => {
    await page.goto('/')
    await expect(page).toHaveTitle('Hemo Conecta | Pré-triagem e cadastro de doadores de sangue')
    expect(await page.locator('html').getAttribute('lang')).toBe('pt-BR')
    expect(await meta(page, 'meta[name="description"]')).toMatch(/pré-triagem/)
    expect(await page.locator('head link[rel="canonical"]').getAttribute('href')).toBe(SITE)
    expect(await meta(page, 'meta[name="theme-color"]')).toBe('#1d4ed8')
    expect(await meta(page, 'meta[property="og:url"]')).toBe(SITE)
    expect(await meta(page, 'meta[property="og:image"]')).toBe(`${SITE}og-image.png`)
    expect(await meta(page, 'meta[property="og:image:width"]')).toBe('1200')
    expect(await meta(page, 'meta[property="og:image:height"]')).toBe('630')
    expect(await meta(page, 'meta[name="twitter:card"]')).toBe('summary_large_image')
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}')
    expect(ld['@graph'].map((n: { '@type': string }) => n['@type'])).toEqual(['WebSite', 'Organization', 'WebPage'])

    for (const file of ['/og-image.png', '/apple-touch-icon.png', '/favicon.svg', '/robots.txt', '/sitemap.xml']) {
      const res = await request.get(file)
      expect(res.status(), file).toBe(200)
    }
    expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${SITE}sitemap.xml`)
    expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>${SITE}</loc>`)
  })

  test('título da aba muda a cada tela', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()
    await expect(page).toHaveTitle('Triagem | Hemo Conecta')
    await page.goto('/#/sair')
    await expect(page).toHaveTitle('Não quero mais receber mensagens | Hemo Conecta')
  })
})

test.describe('Métricas de conversão (sem dados pessoais)', () => {
  test('o funil envia só {event, step?, ts} e a jornada segue mesmo com 404', async ({ page, browserName }) => {
    if (browserName === 'webkit') {
      // WebKit does not expose sendBeacon bodies to Playwright: exercise the fetch fallback.
      await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'sendBeacon', { value: undefined }))
    }
    const events: Record<string, unknown>[] = []
    const cookies: (string | undefined)[] = []
    await page.route('**/api/v1/metrics/events', async (route) => {
      const req = route.request()
      events.push(JSON.parse(req.postData() ?? '{}'))
      cookies.push(await req.headerValue('cookie') ?? undefined)
      // The backend endpoint does not exist yet: the client must ignore the 404.
      await route.fulfill({ status: 404, body: 'not found' })
    })
    await page.route('**/api/v1/donors', (route) =>
      route.fulfill({ status: 201, contentType: 'application/json', body: '{"id":"m","status":"registered"}' })
    )

    await page.goto('/')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()
    const choose = async (option: string) => {
      await page.getByRole('button', { name: option, exact: true }).click()
      await page.getByRole('button', { name: 'Continuar' }).click()
    }
    const fill = async (label: string, value: string) => {
      await page.getByLabel(label).fill(value)
      await page.getByRole('button', { name: 'Continuar' }).click()
    }
    await choose('Masculino')
    await fill('Idade em anos', '30')
    await fill('Peso em quilogramas', '80')
    await choose('Sim, já doei')
    await fill('Data da última doação', new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10))
    for (const option of ['Não fiz nenhum deles', 'Não fiz cirurgia', 'Não recebi', 'Não estive', 'Não, nenhuma delas']) {
      await choose(option)
    }
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
    await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    // Click the share link without opening wa.me (no external request in e2e).
    const share = page.getByRole('link', { name: /Compartilhar no WhatsApp/ })
    await share.evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()))
    await share.click()

    await expect.poll(() => events.map((e) => e.event)).toContain('share_click')
    const names = events.map((e) => (e.event === 'triage_question' ? `q${e.step}` : e.event))
    expect(names.slice(0, 2)).toEqual(['page_view', 'start_triage'])
    expect(names).toEqual(expect.arrayContaining(['q1', 'q2', 'q3', 'q4', 'q5', 'q10', 'deferred', 'registration_submitted', 'registration_success']))
    for (const e of events) {
      expect(Object.keys(e).every((k) => ['event', 'step', 'ts'].includes(k))).toBe(true)
      expect(e.ts).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/)
      expect(JSON.stringify(e)).not.toMatch(/Maria|99999|Curitiba|Centro|Masculino/)
    }
    expect(cookies.every((c) => !c)).toBe(true)
  })
})
