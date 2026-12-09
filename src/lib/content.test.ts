import { describe, expect, it } from 'vitest'
import { getServiceBySlug, getServicePaths, services, team } from './content'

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

  it('every member has non-empty key, name, role and bio', () => {
    for (const member of team) {
      expect(member.key, `missing key`).toBeTruthy()
      expect(member.name, `missing name for ${member.key}`).toBeTruthy()
      expect(member.role, `missing role for ${member.key}`).toBeTruthy()
      expect(member.bio, `missing bio for ${member.key}`).toBeTruthy()
    }
  })

  it('keeps bios under 320 characters', () => {
    for (const member of team) {
      expect(member.bio.length, `bio too long for ${member.key}`).toBeLessThan(320)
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
