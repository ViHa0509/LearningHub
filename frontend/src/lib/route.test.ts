import { describe, expect, it } from 'vitest'
import { parseRoute } from './route'

describe('journal route', () => {
  it('parses #/journal', () => {
    expect(parseRoute('#/journal')).toEqual({ page: 'journal' })
    expect(parseRoute('#/journal/x')).toEqual({ page: 'home' })
  })
})

describe('review route', () => {
  it('parses #/review', () => {
    expect(parseRoute('#/review')).toEqual({ page: 'review' })
    expect(parseRoute('#/review/x')).toEqual({ page: 'home' })
  })
})

describe('removed a2ui-lab route', () => {
  it('parses #/a2ui-lab to home', () => {
    expect(parseRoute('#/a2ui-lab')).toEqual({ page: 'home' })
  })
})
