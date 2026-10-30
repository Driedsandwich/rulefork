import {
  AnthropicMessages, GeminiGenerateContent, RuntimeState, defineRuntime, supportedModels,
  type Endpoint, type InferenceInput, type InferenceRunner,
} from '@mozaik-ai/core';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import type { Limits } from './runner.js';
import { providerFailure, retryAfter } from './provider-error.js';

export function liveRunner(provider: string, models: string | string[], limits: Limits): InferenceRunner {
  if (provider !== 'gemini' && provider !== 'anthropic') throw new Error('Unknown provider');
  const providerName = provider === 'gemini' ? 'google' : provider;
  const bundled = [...new Set(typeof models === 'string' ? [models] : models)].map(model => {
    const entry = supportedModels.find(m => m.specification.name === model && m.specification.provider === providerName);
    if (!entry) throw new Error(`Model ${model} is not registered for ${provider} in Mozaik 4.1.0`);
    return entry;
  });
  const keyName = provider === 'gemini' ? 'GEMINI_API_KEY' : 'ANTHROPIC_API_KEY';
  if (!process.env[keyName]) throw new Error(`Live mode requires ${keyName}`);
  // Use Mozaik's public native mappers and normal model validation. Own the SDK
  // transport so hidden SDK retries cannot bypass the shared request limiter.
  const mapper = (provider === 'gemini' ? new GeminiGenerateContent() : new AnthropicMessages()).endpointMapper;
  const google = provider === 'gemini' ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: limits.requestTimeoutMs, retryOptions: { attempts: 1 } } }) : undefined;
  const anthropic = provider === 'anthropic' ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: limits.requestTimeoutMs }) : undefined;
  const endpoint: Endpoint = {
    endpointMapper: mapper,
    async infer(input: InferenceInput) {
      const request = mapper.toRequest(input);
      let retryAfterMs: number | null = null;
      try {
        if (google) {
          // The 4.1.0 Gemini mapper omits this field; explicitly forward the cap.
          request.config = { ...request.config, maxOutputTokens: input.maxOutputTokens,
            httpOptions: { fetch: async (url: RequestInfo | URL, init?: RequestInit) => {
              const response = await globalThis.fetch(url, init);
              // GenAI's ApiError drops headers. Capture only this header per call;
              // concurrent requests never share response metadata.
              if (!response.ok) retryAfterMs = retryAfter(response.headers.get('retry-after'));
              return response;
            } } };
          return mapper.toResponse(await google.models.generateContent(request));
        }
        return mapper.toResponse(await anthropic!.messages.create({ ...request, stream: false }));
      } catch (error) {
        const failure = providerFailure(error);
        throw Object.assign(new Error('Provider call failed'), { status: failure.providerStatus,
          errorBody: failure.errorBody, retryAfterMs: retryAfterMs ?? failure.retryAfterMs });
      }
    },
    async *stream() { throw new Error('RuleFork uses non-streaming structured output'); },
  };
  class HolderState extends RuntimeState {}
  return defineRuntime<HolderState>().initializeRuntime({ state: new HolderState(),
    inferenceRunnerConfig: { supportedModels: bundled.map(entry => ({ ...entry, endpoint })) },
  }).getInferenceRunner();
}
