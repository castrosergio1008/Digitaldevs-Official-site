import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { getServiceBySlug, getServicePaths, projects, services, team } from './content'

const APPROVED_SLUGS = [
  'sitios-web',
  'tiendas-en-linea',
  'aplicaciones-web',
  'mvp-para-startups',
  'apps-progresivas',
  'soporte-mantenimiento',
]

describe('getServiceBySlug', () => {
  it('returns the matching service for a valid slug', () => {
    const service = getServiceBySlug('tiendas-en-linea')
    expect(service).toBeDefined()
    expect(service?.key).toBe('ecommerce')
    expect(service?.title).toBe('Tiendas en línea y e-commerce')
  })

  it('returns undefined for an invalid slug', () => {
    expect(getServiceBySlug('no-existe')).toBeUndefined()
    expect(getServiceBySlug('')).toBeUndefined()
  })
})

describe('getServicePaths', () => {
  it('returns exactly the six service slugs in order', () => {
    const paths = getServicePaths()
    expect(paths).toHaveLength(6)
    expect(paths.map((p) => p.slug)).toEqual(APPROVED_SLUGS)
  })
})

describe('service slugs', () => {
  it('every service has a slug', () => {
    for (const service of services) {
      expect(service.slug, `missing slug for ${service.key}`).toBeTruthy()
    }
  })

  it('slugs are unique', () => {
    const slugs = services.map((s) => s.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('slugs are lowercase, ASCII-safe and dash-separated', () => {
    for (const slug of services.map((s) => s.slug)) {
      expect(slug).toBe(slug.toLowerCase())
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      // No accented characters: stripping combining marks must be a no-op.
      expect(slug.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).toBe(slug)
    }
  })
})

describe('team', () => {
  it('has exactly two members', () => {
    expect(team).toHaveLength(2)
  })

  it('every member has non-empty key, name and role', () => {
    for (const member of team) {
      expect(member.key, `missing key`).toBeTruthy()
      expect(member.name, `missing name for ${member.key}`).toBeTruthy()
      expect(member.role, `missing role for ${member.key}`).toBeTruthy()
    }
  })

  it('uses the approved professional title as role', () => {
    for (const member of team) {
      expect(member.role, `role for ${member.key}`).toBe('Analista y Desarrollador de Software')
    }
  })

  it('gives each member between 4 and 6 non-empty skills', () => {
    for (const member of team) {
      expect(member.skills.length, `skill count for ${member.key}`).toBeGreaterThanOrEqual(4)
      expect(member.skills.length, `skill count for ${member.key}`).toBeLessThanOrEqual(6)
      for (const skill of member.skills) {
        expect(skill, `empty skill for ${member.key}`).toBeTruthy()
      }
    }
  })

  it('uses ASCII public image paths in web-safe formats', () => {
    for (const member of team) {
      expect(member.image, `image path for ${member.key}`).toMatch(
        /^\/team\/[a-z0-9-]+\.(webp|jpg|jpeg|png)$/,
      )
    }
  })

  it('has unique keys and unique names', () => {
    const keys = team.map((m) => m.key)
    const names = team.map((m) => m.name)
    expect(new Set(keys).size).toBe(keys.length)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('projects', () => {
  it('has exactly five projects with unique keys', () => {
    expect(projects).toHaveLength(5)
    const keys = projects.map((p) => p.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('has unique https urls', () => {
    const urls = projects.map((p) => p.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const url of urls) {
      expect(url, `url must use https: ${url}`).toMatch(/^https:\/\//)
    }
  })

  it('uses an ASCII preview path and the file exists when present', () => {
    for (const project of projects) {
      if (project.preview === undefined) continue
      expect(project.preview, `preview pattern for ${project.key}`).toMatch(
        /^\/projects\/[a-z0-9-]+\.(webp|jpg|jpeg|png)$/,
      )
      const filePath = path.resolve(process.cwd(), 'public', `.${project.preview}`)
      expect(existsSync(filePath), `preview file missing for ${project.key}: ${project.preview}`).toBe(true)
    }
  })

  it('keeps taskmanager without a preview (documented fallback)', () => {
    const taskmanager = projects.find((p) => p.key === 'taskmanager')
    expect(taskmanager?.preview).toBeUndefined()
  })

  it('defines a preview for saasify, dashboard, portfolio and dadriana', () => {
    for (const key of ['saasify', 'dashboard', 'portfolio', 'dadriana'] as const) {
      const project = projects.find((p) => p.key === key)
      expect(project?.preview, `preview for ${key}`).toBeDefined()
    }
  })
})
