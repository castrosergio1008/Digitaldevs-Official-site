import { test, expect } from '@playwright/test'

const TASK_MANAGER_URL = 'https://task-manager-api-tau-roan.vercel.app/'
const EXPECTED_CARD_COUNT = 4

test.describe('portfolio — real project previews', () => {
  test('renders 4 cards: 3 lazy screenshots and the taskmanager fallback mock', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })

    const section = page.locator('#portafolio')
    await expect(section).toBeVisible()
    await section.scrollIntoViewIfNeeded()

    const cards = section.locator('a[href^="https://"]')
    await expect(cards).toHaveCount(EXPECTED_CARD_COUNT)

    const hrefs = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    expect(new Set(hrefs).size).toBe(EXPECTED_CARD_COUNT)

    for (const card of await cards.all()) {
      const href = await card.getAttribute('href')

      if (href === TASK_MANAGER_URL) {
        // The API is down, so no screenshot exists: the styled mock must remain.
        await expect(card.locator('img')).toHaveCount(0)
        await expect(card.getByText('digital-devs build --backend')).toBeVisible()
        continue
      }

      const img = card.locator('img')
      await expect(img).toHaveCount(1)
      const alt = await img.getAttribute('alt')
      expect(alt && alt.trim().length > 0, `empty alt for ${href}`).toBe(true)
      await expect(img).toHaveAttribute('loading', 'lazy')

      await card.scrollIntoViewIfNeeded()
      await expect
        .poll(async () => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0)
    }
  })
})
