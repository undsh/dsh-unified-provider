import { describe, expect, it } from 'vitest'
import { isModelTypeVisible, SHOW_EXTEND_PARAMS, SHOW_MEDIA_MODEL_TYPES, SHOW_MODEL_CONTEXT_WINDOW_FIELD, SHOW_MODEL_MAX_OUTPUT_FIELD, SHOW_MODEL_TYPE_SELECTOR } from '../src/config/constants'

describe('front-end capability visibility constants', () => {
  it('hides unsupported features by default', () => {
    expect(SHOW_MEDIA_MODEL_TYPES).toBe(false)
    expect(SHOW_MODEL_TYPE_SELECTOR).toBe(false)
    expect(SHOW_MODEL_CONTEXT_WINDOW_FIELD).toBe(false)
    expect(SHOW_MODEL_MAX_OUTPUT_FIELD).toBe(false)
    expect(SHOW_EXTEND_PARAMS).toBe(false)
  })

  it('keeps chat and ASR models visible while hiding media model types', () => {
    expect(isModelTypeVisible('chat')).toBe(true)
    expect(isModelTypeVisible('asr')).toBe(true)
    for (const type of ['image', 'video', 'embedding', 'tts', 'text2music', 'realtime', 'decision'])
      expect(isModelTypeVisible(type)).toBe(false)
  })
})
