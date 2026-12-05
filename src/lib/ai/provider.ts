import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { AiProvider, AgentConfig } from "@prisma/client";
import { decryptSecret } from "../crypto";
import type { LanguageModelV1, EmbeddingModel } from "ai";

export const DEFAULT_GOOGLE_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export const DEPRECATED_GOOGLE_MODELS: Record<string, string> = {
  "gemini-2.0-flash": DEFAULT_GOOGLE_MODEL,
  "gemini-2.0-flash-exp": DEFAULT_GOOGLE_MODEL,
  "gemini-2.0-flash-lite": DEFAULT_GOOGLE_MODEL,
  "gemini-1.5-flash": DEFAULT_GOOGLE_MODEL,
  "gemini-1.5-pro": DEFAULT_GOOGLE_MODEL,
  "gemini-2.5-flash": DEFAULT_GOOGLE_MODEL,
};

export function getPlatformDefaultProvider(): AiProvider {
  return process.env.DEFAULT_AI_PROVIDER === "GOOGLE" ? AiProvider.GOOGLE : AiProvider.OPENAI;
}

export function normalizeAiModel(
  provider: AiProvider | string,
  rawModel?: string | null
): string {
  if (provider === AiProvider.GOOGLE || provider === "GOOGLE") {
    const candidate =
      rawModel?.trim() || process.env.DEFAULT_GOOGLE_MODEL?.trim() || DEFAULT_GOOGLE_MODEL;
    return DEPRECATED_GOOGLE_MODELS[candidate] ?? candidate;
  }

  return rawModel?.trim() || process.env.DEFAULT_OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
}

export function getPlatformDefaultModel(
  provider: AiProvider = getPlatformDefaultProvider()
): string {
  return normalizeAiModel(provider, null);
}

export interface ResolvedAiRuntime {
  provider: AiProvider;
  modelName: string;
  apiKey: string;
  languageModel: LanguageModelV1 | null;
  embeddingModel: EmbeddingModel<string> | null;
  isLive: boolean;
  usingByok: boolean;
}

export function resolveAiRuntime(
  config: AgentConfig | null,
  options?: { allowByok?: boolean }
): ResolvedAiRuntime {
  const allowByok = options?.allowByok ?? true;
  const byokKey = allowByok ? decryptSecret(config?.byokApiKeyEncrypted) : null;
  const usingByok = Boolean(allowByok && byokKey);

  // Non-BYOK tenants always run on the platform-managed provider & model
  const provider: AiProvider = usingByok
    ? config?.provider ?? getPlatformDefaultProvider()
    : getPlatformDefaultProvider();
  const modelName = usingByok
    ? normalizeAiModel(provider, config?.model)
    : getPlatformDefaultModel(provider);

  if (provider === AiProvider.GOOGLE) {
    const apiKey = byokKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "";
    if (!apiKey) {
      return {
        provider,
        modelName,
        apiKey: "",
        languageModel: null,
        embeddingModel: null,
        isLive: false,
        usingByok,
      };
    }
    const google = createGoogleGenerativeAI({ apiKey });
    return {
      provider,
      modelName,
      apiKey,
      languageModel: google(modelName),
      embeddingModel: google.textEmbeddingModel("text-embedding-004"),
      isLive: true,
      usingByok,
    };
  }

  // Default: OPENAI
  const apiKey = byokKey || process.env.OPENAI_API_KEY || "";
  if (!apiKey) {
    return {
      provider: AiProvider.OPENAI,
      modelName,
      apiKey: "",
      languageModel: null,
      embeddingModel: null,
      isLive: false,
      usingByok,
    };
  }
  const openai = createOpenAI({ apiKey });
  return {
    provider: AiProvider.OPENAI,
    modelName,
    apiKey,
    languageModel: openai(modelName),
    embeddingModel: openai.embedding("text-embedding-3-small"),
    isLive: true,
    usingByok,
  };
}
