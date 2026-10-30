import {
  AnthropicMessages, GeminiGenerateContent, RuntimeState, defineRuntime, supportedModels,
  type Endpoint, type InferenceInput, type InferenceRunner,
} from '@mozaik-ai/core';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import type { Limits } from './runner.js';

export function liveRunner(provider: string, model: string, limits: Limits): InferenceRunner {
  const providerName = provider === 'gemini' ? 'google' : provider;
  const bundled = supportedModels.find(m => m.specification.name === model && m.specification.provider === providerName);
  if (!bundled) throw new Error(`Model ${model} is not registered for ${provider} in Mozaik 4.1.0`);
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
      if (google) {
        // The 4.1.0 Gemini mapper omits this field; explicitly forward the cap.
        request.config = { ...request.config, maxOutputTokens: input.maxOutputTokens };
        return mapper.toResponse(await google.models.generateContent(request));
      }
      return mapper.toResponse(await anthropic!.messages.create({ ...request, stream: false }));
    },
    async *stream() { throw new Error('RuleFork uses non-streaming structured output'); },
  };
  class HolderState extends RuntimeState {}
  return defineRuntime<HolderState>().initializeRuntime({ state: new HolderState(),
    inferenceRunnerConfig: { supportedModels: [{ ...bundled, endpoint }] },
  }).getInferenceRunner();
}
