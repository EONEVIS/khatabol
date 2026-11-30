export type TranscriberSource = 'wispr-flow' | 'mock-fallback' | 'browser-speech';

export interface TranscriptionContext {
  marketHub?: 'Sassoon Dock' | 'Bhaucha Dhakka' | 'Naigaon Fish Market' | string;
  languages?: string[];
  dictionaryTerms?: string[];
  recentUtterances?: string[];
}

export interface TranscriptionResult {
  text: string;
  detectedLanguage?: string;
  source: TranscriberSource;
  confidence?: number;
  fallbackReason?: string;
}

export interface TranscriberService {
  readonly name: string;
  transcribeAudio(audioBlob: Blob, context?: TranscriptionContext): Promise<TranscriptionResult>;
  transcribeSample(sampleKey?: 'clean' | 'hinglish' | 'noisy' | 'correction'): Promise<TranscriptionResult>;
}

export interface WisprFlowConfig {
  apiKey?: string;
  endpointUrl?: string;
  timeoutMs?: number;
}

const DEFAULT_WISPR_ENDPOINT = 'https://api.wisprflow.ai/api/v1/transcribe';
const DEFAULT_DICTIONARY = [
  'Surmai',
  'Pomfret',
  'Silver Pomfret',
  'Black Pomfret',
  'Halwa',
  'Bombil',
  'Rawas',
  'Jhinga',
  'Prawns',
  'Mandeli',
  'peti',
  'crate',
  'tray',
  'basket',
  'kg',
  'Sassoon Dock',
  'Bhaucha Dhakka',
  'Naigaon Fish Market',
  'bhai',
];

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class WisprFlowService implements TranscriberService {
  readonly name = 'Wispr Flow API';
  private readonly apiKey: string;
  private readonly endpointUrl: string;
  private readonly timeoutMs: number;

  constructor(config: WisprFlowConfig = {}) {
    const envKey = import.meta.env.VITE_WISPR_FLOW_API_KEY;
    const envUrl = import.meta.env.VITE_WISPR_FLOW_ENDPOINT_URL;
    const envTimeout = Number(import.meta.env.VITE_WISPR_FLOW_TIMEOUT_MS);

    this.apiKey = (config.apiKey ?? envKey ?? '').trim();
    this.endpointUrl = (config.endpointUrl ?? envUrl ?? DEFAULT_WISPR_ENDPOINT).trim();
    this.timeoutMs = config.timeoutMs ?? (envTimeout && !Number.isNaN(envTimeout) ? envTimeout : 6000);
  }

  hasCredentials(): boolean {
    return Boolean(this.apiKey) && this.apiKey !== 'your_wispr_flow_api_key_here';
  }

  async transcribeAudio(audioBlob: Blob, context: TranscriptionContext = {}): Promise<TranscriptionResult> {
    if (!this.hasCredentials()) {
      throw new Error('Wispr Flow API key not set');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const base64Audio = await blobToBase64(audioBlob);
      const mergedDictionary = Array.from(
        new Set([...DEFAULT_DICTIONARY, ...(context.dictionaryTerms ?? [])])
      );

      const payload = {
        audio_base64: base64Audio,
        mime_type: audioBlob.type || 'audio/webm',
        language: context.languages ?? ['hi', 'mr', 'en'],
        context: {
          dictionary_context: mergedDictionary,
          market_hub: context.marketHub ?? 'Naigaon Fish Market',
          recent_utterances: context.recentUtterances?.slice(-5) ?? [],
        },
      };

      const response = await fetch(this.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Wispr Flow HTTP ${response.status}`);
      }

      const data = (await response.json()) as {
        text?: string;
        transcript?: string;
        language?: string;
        confidence?: number;
      };

      const text = (data.text ?? data.transcript ?? '').trim();
      if (!text) {
        throw new Error('Empty transcript returned by Wispr Flow');
      }

      return {
        text,
        detectedLanguage: data.language,
        source: 'wispr-flow',
        confidence: data.confidence ?? 0.95,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async transcribeSample(
    sampleKey: 'clean' | 'hinglish' | 'noisy' | 'correction' = 'clean'
  ): Promise<TranscriptionResult> {
    const fallback = new MockTranscriberService();
    const res = await fallback.transcribeSample(sampleKey);
    return {
      ...res,
      source: this.hasCredentials() ? 'wispr-flow' : 'mock-fallback',
    };
  }
}

export class MockTranscriberService implements TranscriberService {
  readonly name = 'Mock / Fallback Transcriber';
  private index = 0;

  private readonly scriptedUtterances: Array<{
    key: 'clean' | 'hinglish' | 'noisy' | 'correction';
    text: string;
    confidence: number;
  }> = [
    { key: 'clean', text: 'Surmai peti, 420, Ramesh', confidence: 0.96 },
    { key: 'hinglish', text: 'Pomfret crate saade char sau, Suresh bhai', confidence: 0.91 },
    { key: 'clean', text: 'Rawas tray, 680, Deepak', confidence: 0.94 },
    { key: 'noisy', text: 'Halwa ... [noise] ... Mahesh', confidence: 0.48 },
    { key: 'correction', text: 'Change buyer to Mahesh', confidence: 0.93 },
    { key: 'hinglish', text: 'Jhinga basket, 1250, Salim', confidence: 0.92 },
  ];

  async transcribeAudio(_audioBlob: Blob, _context?: TranscriptionContext): Promise<TranscriptionResult> {
    const browserResult = await this.tryBrowserSpeechOnce();
    if (browserResult) {
      return browserResult;
    }
    return this.transcribeSample();
  }

  async transcribeSample(
    sampleKey?: 'clean' | 'hinglish' | 'noisy' | 'correction'
  ): Promise<TranscriptionResult> {
    await new Promise((resolve) => setTimeout(resolve, 160));

    if (sampleKey) {
      const matched = this.scriptedUtterances.find((item) => item.key === sampleKey);
      if (matched) {
        return {
          text: matched.text,
          detectedLanguage: 'hi-en-mr',
          source: 'mock-fallback',
          confidence: matched.confidence,
        };
      }
    }

    const current = this.scriptedUtterances[this.index % this.scriptedUtterances.length];
    this.index += 1;

    return {
      text: current.text,
      detectedLanguage: 'hi-en-mr',
      source: 'mock-fallback',
      confidence: current.confidence,
    };
  }

  private tryBrowserSpeechOnce(): Promise<TranscriptionResult | null> {
    if (typeof window === 'undefined') return Promise.resolve(null);

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ??
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) return Promise.resolve(null);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (val: TranscriptionResult | null) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      };

      const timer = setTimeout(() => {
        finish(null);
      }, 3000);

      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const recognition = new (SpeechRecognitionCtor as any)();
        recognition.lang = 'hi-IN';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
          if (transcript) {
            finish({
              text: transcript,
              source: 'browser-speech',
              confidence: event?.results?.[0]?.[0]?.confidence ?? 0.85,
            });
          } else {
            finish(null);
          }
        };

        recognition.onerror = () => finish(null);
        recognition.onend = () => finish(null);
        recognition.start();
      } catch {
        finish(null);
      }
    });
  }
}

export class ResilientTranscriber implements TranscriberService {
  readonly name = 'Resilient Auction Transcriber';
  private readonly primary: WisprFlowService;
  private readonly fallback: MockTranscriberService;
  private forceMock = false;

  constructor(config: WisprFlowConfig = {}) {
    this.primary = new WisprFlowService(config);
    this.fallback = new MockTranscriberService();
  }

  hasApiKey(): boolean {
    return this.primary.hasCredentials();
  }

  setForceMock(enabled: boolean): void {
    this.forceMock = enabled;
  }

  isUsingFallback(): boolean {
    return this.forceMock || !this.primary.hasCredentials();
  }

  async transcribeAudio(audioBlob: Blob, context?: TranscriptionContext): Promise<TranscriptionResult> {
    if (this.isUsingFallback()) {
      const res = await this.fallback.transcribeAudio(audioBlob, context);
      return {
        ...res,
        fallbackReason: this.forceMock ? 'Fallback mode enabled' : 'Wispr Flow API key not set',
      };
    }

    try {
      return await this.primary.transcribeAudio(audioBlob, context);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Wispr Flow transcription failed';
      const res = await this.fallback.transcribeAudio(audioBlob, context);
      return {
        ...res,
        fallbackReason: reason,
      };
    }
  }

  async transcribeSample(
    sampleKey?: 'clean' | 'hinglish' | 'noisy' | 'correction'
  ): Promise<TranscriptionResult> {
    if (this.isUsingFallback()) {
      const res = await this.fallback.transcribeSample(sampleKey);
      return {
        ...res,
        fallbackReason: this.forceMock ? 'Fallback mode enabled' : 'Wispr Flow API key not set',
      };
    }
    return this.primary.transcribeSample(sampleKey);
  }
}