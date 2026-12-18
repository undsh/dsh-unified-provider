import type { SpeechInput, Transcript } from '@deepseek-ai/dsh-experimental-speech-to-text'
import { Buffer } from 'node:buffer'
import { SpeechTranscriptionError } from '@deepseek-ai/dsh-experimental-speech-to-text'

export interface OpenAiSpeechEndpoint {
  baseURL: string
  apiKey?: string
  modelId: string
}

function recordingSeconds(audio: Uint8Array): number {
  const bytes = Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength)
  if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE')
    throw new SpeechTranscriptionError('invalid-audio', 'The speech input is not a WAV recording')
  const sampleRate = bytes.readUInt32LE(24)
  const channels = bytes.readUInt16LE(22)
  const bits = bytes.readUInt16LE(34)
  if (sampleRate <= 0 || channels <= 0 || bits <= 0)
    throw new SpeechTranscriptionError('invalid-audio', 'The WAV header is incomplete')
  return (bytes.length - 44) / (sampleRate * channels * (bits / 8))
}

function errorForStatus(status: number, body: string): SpeechTranscriptionError {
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
  const detail = body.slice(0, 500).replaceAll(/\s+/gu, ' ').trim()
  return new SpeechTranscriptionError(code, `OpenAI-compatible speech transcription answered ${status}${detail.length > 0 ? `: ${detail}` : ''}`)
}

/**
 * Transcribe one complete recording through an OpenAI-compatible
 * `/audio/transcriptions` endpoint. The language hint is passed only when the
 * selected provider advertises it (the speech service passes `auto` otherwise).
 */
export async function transcribeOpenAiSpeech(endpoint: OpenAiSpeechEndpoint, input: SpeechInput, signal: AbortSignal): Promise<Transcript> {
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
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: endpoint.apiKey === undefined || endpoint.apiKey.length === 0 ? undefined : { Authorization: `Bearer ${endpoint.apiKey}` },
      body: form,
      signal: AbortSignal.any([signal, timeout]),
    })
  }
  catch (cause) {
    if (signal.aborted)
      throw cause
    if (timeout.aborted)
      throw new SpeechTranscriptionError('timeout', 'The speech transcription request timed out')
    throw new SpeechTranscriptionError('service-unavailable', cause instanceof Error ? `Speech transcription request failed: ${cause.message}` : String(cause), { cause })
  }
  const text = await response.text()
  if (!response.ok)
    throw errorForStatus(response.status, text)
  let payload: unknown
  try {
    payload = JSON.parse(text) as unknown
  }
  catch (cause) {
    throw new SpeechTranscriptionError('service-error', 'Speech transcription returned a non-JSON response', { cause })
  }
  if (typeof payload !== 'object' || payload === null || typeof (payload as { text?: unknown }).text !== 'string')
    throw new SpeechTranscriptionError('service-error', 'Speech transcription response has no text field')
  return {
    text: (payload as { text: string }).text,
    audioSeconds,
    inferenceSeconds: (performance.now() - started) / 1000,
  }
}
