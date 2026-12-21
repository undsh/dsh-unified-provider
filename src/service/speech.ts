import type { SpeechFailureCode, SpeechInput, Transcript } from '@deepseek-ai/dsh-experimental-speech-to-text'
import { Buffer } from 'node:buffer'
import { normalizeProviderHeaders } from '../utils/provider-headers'

export interface OpenAiSpeechEndpoint {
  baseURL: string
  apiKey?: string
  headers?: Record<string, string>
  modelId: string
}

type SpeechTranscriptionErrorClass = typeof import('@deepseek-ai/dsh-experimental-speech-to-text').SpeechTranscriptionError

class SpeechRequestError extends Error {
  readonly code: SpeechFailureCode

  constructor(code: SpeechFailureCode, message: string) {
    super(message)
    this.code = code
  }
}

let speechTranscriptionError: Promise<SpeechTranscriptionErrorClass> | undefined

function loadSpeechTranscriptionError(): Promise<SpeechTranscriptionErrorClass> {
  speechTranscriptionError ??= import('@deepseek-ai/dsh-experimental-speech-to-text').then(
    module => module.SpeechTranscriptionError,
    (cause: unknown) => {
      speechTranscriptionError = undefined
      throw new Error('Speech transcription is unavailable: install @deepseek-ai/dsh-experimental-speech-to-text or the official voice-input bundle to enable speech input.', { cause })
    },
  )
  return speechTranscriptionError
}

function recordingSeconds(audio: Uint8Array): number {
  const bytes = Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength)
  if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE')
    throw new SpeechRequestError('invalid-audio', 'The speech input is not a WAV recording')
  const sampleRate = bytes.readUInt32LE(24)
  const channels = bytes.readUInt16LE(22)
  const bits = bytes.readUInt16LE(34)
  if (sampleRate <= 0 || channels <= 0 || bits <= 0)
    throw new SpeechRequestError('invalid-audio', 'The WAV header is incomplete')
  return (bytes.length - 44) / (sampleRate * channels * (bits / 8))
}

function errorForStatus(status: number): SpeechRequestError {
  const code = status === 401 || status === 403
    ? 'api-key-invalid'
    : status === 429
      ? 'rate-limited'
      : status === 408 || status === 504
        ? 'timeout'
        : status === 503
          ? 'service-unavailable'
          : status === 400 || status === 415 || status === 422
            ? 'invalid-audio'
            : 'service-error'
  return new SpeechRequestError(code, `OpenAI-compatible speech transcription answered ${status}`)
}

/**
 * Transcribe one complete recording through an OpenAI-compatible
 * `/audio/transcriptions` endpoint. The language hint is passed only when the
 * selected provider advertises it (the speech service passes `auto` otherwise).
 */
export async function transcribeOpenAiSpeech(endpoint: OpenAiSpeechEndpoint, input: SpeechInput, signal: AbortSignal): Promise<Transcript> {
  try {
    return await requestTranscription(endpoint, input, signal)
  }
  catch (error) {
    if (!(error instanceof SpeechRequestError))
      throw error
    const SpeechTranscriptionError = await loadSpeechTranscriptionError()
    throw new SpeechTranscriptionError(error.code, error.message)
  }
}

async function requestTranscription(endpoint: OpenAiSpeechEndpoint, input: SpeechInput, signal: AbortSignal): Promise<Transcript> {
  const started = performance.now()
  const audioSeconds = recordingSeconds(input.audio)
  const url = `${endpoint.baseURL.replaceAll(/\/+$/gu, '')}/audio/transcriptions`
  const form = new FormData()
  form.append('file', new Blob([Buffer.from(input.audio)], { type: 'audio/wav' }), 'recording.wav')
  form.append('model', endpoint.modelId)
  form.append('response_format', 'json')
  if (input.language.length > 0 && input.language !== 'auto')
    form.append('language', input.language)
  const timeout = AbortSignal.timeout(120_000)
  const headers = new Headers(normalizeProviderHeaders(endpoint.headers ?? {}))
  let response: Response
  try {
    if (endpoint.apiKey)
      headers.set('authorization', `Bearer ${endpoint.apiKey}`)
    response = await fetch(url, {
      method: 'POST',
      headers,
      redirect: 'error',
      body: form,
      signal: AbortSignal.any([signal, timeout]),
    })
  }
  catch (cause) {
    if (signal.aborted)
      throw cause
    if (timeout.aborted)
      throw new SpeechRequestError('timeout', 'The speech transcription request timed out')
    throw new SpeechRequestError('service-unavailable', 'Speech transcription request failed')
  }
  if (!response.ok) {
    await response.body?.cancel()
    throw errorForStatus(response.status)
  }
  const text = await response.text()
  let payload: unknown
  try {
    payload = JSON.parse(text) as unknown
  }
  catch {
    throw new SpeechRequestError('service-error', 'Speech transcription returned a non-JSON response')
  }
  if (typeof payload !== 'object' || payload === null || typeof (payload as { text?: unknown }).text !== 'string')
    throw new SpeechRequestError('service-error', 'Speech transcription response has no text field')
  return {
    text: (payload as { text: string }).text,
    audioSeconds,
    inferenceSeconds: (performance.now() - started) / 1000,
  }
}
