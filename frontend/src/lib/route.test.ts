import { describe, expect, it } from 'vitest'
import { parseRoute } from './route'

describe('removed a2ui-lab route', () => {
  it('parses #/a2ui-lab to home', () => {
    expect(parseRoute('#/a2ui-lab')).toEqual({ page: 'home' })
  })
})
