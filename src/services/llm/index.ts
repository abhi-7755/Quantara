/**
 * Quantara LLM Provider Abstraction
 *
 * Provides a unified interface for different LLM providers.
 * Isolates provider-specific code from the rest of the application.
 */

import type {
  LLMProvider,
  LLMProviderType,
  LLMGenerateOptions,
  LLMResponse,
  ToolDefinition,
} from "@/types/copilot";

// ── Provider Configuration ──

export function getProviderType(): LLMProviderType {
  const provider = process.env.NEXT_PUBLIC_LLM_PROVIDER || process.env.LLM_PROVIDER || "none";

  switch (provider.toLowerCase()) {
    case "openai":
      return "openai";
    case "anthropic":
      return "anthropic";
    case "google":
    case "gemini":
      return "google";
    case "ollama":
      return "ollama";
    default:
      return "none";
  }
}

export function isProviderConfigured(): boolean {
  const type = getProviderType();
  if (type === "none") return false;

  // Ollama needs a base URL, not an API key
  if (type === "ollama") {
    return !!(process.env.OLLAMA_BASE_URL || process.env.LLM_BASE_URL);
  }

  const apiKey = getApiKey();
  return !!apiKey;
}

function getApiKey(): string | undefined {
  // Server-side only
  if (typeof window !== "undefined") return undefined;

  const type = getProviderType();
  switch (type) {
    case "openai":
      return process.env.OPENAI_API_KEY || process.env.LLM_API_KEY;
    case "anthropic":
      return process.env.ANTHROPIC_API_KEY || process.env.LLM_API_KEY;
    case "google":
      return process.env.GOOGLE_AI_API_KEY || process.env.LLM_API_KEY;
    default:
      return process.env.LLM_API_KEY;
  }
}

function getBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  return process.env.OLLAMA_BASE_URL || process.env.LLM_BASE_URL || "http://localhost:11434";
}

function getModelName(): string {
  const type = getProviderType();
  const model = process.env.LLM_MODEL;

  if (model) return model;

  switch (type) {
    case "openai":
      return "gpt-4o";
    case "anthropic":
      return "claude-sonnet-4-20250514";
    case "google":
      return "gemini-1.5-pro";
    case "ollama":
      return "llama3.1";
    default:
      return "gpt-4o";
  }
}

// ── Tool Conversion ──

/**
 * Convert Quantara ToolDefinition[] to Ollama/OpenAI-compatible tool format.
 */
export function convertToolsForOllama(tools: ToolDefinition[]): Array<{
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}> {
  return tools.map((tool) => {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, schema] of Object.entries(tool.inputSchema)) {
      const s = schema as Record<string, unknown>;
      properties[key] = {
        type: s.type || "string",
        description: s.description || key,
      };
      if (s.required) {
        required.push(key);
      }
    }

    return {
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: {
          type: "object",
          properties,
          ...(required.length > 0 ? { required } : {}),
        },
      },
    };
  });
}

// ── Provider Factory ──

let providerInstance: LLMProvider | null = null;

export function getProvider(): LLMProvider | null {
  if (providerInstance) return providerInstance;

  const type = getProviderType();
  const apiKey = getApiKey();

  if (type === "none") return null;

  switch (type) {
    case "openai":
      if (!apiKey) return null;
      providerInstance = new OpenAIProvider(apiKey, getModelName());
      break;
    case "anthropic":
      if (!apiKey) return null;
      providerInstance = new AnthropicProvider(apiKey, getModelName());
      break;
    case "google":
      if (!apiKey) return null;
      providerInstance = new GoogleProvider(apiKey, getModelName());
      break;
    case "ollama":
      providerInstance = new OllamaProvider(getBaseUrl(), getModelName());
      break;
    default:
      return null;
  }

  return providerInstance;
}

// ── OpenAI Provider ──

class OpenAIProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  getProviderName(): string {
    return `OpenAI (${this.model})`;
  }

  async generate(options: LLMGenerateOptions): Promise<LLMResponse> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: options.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 4096,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const choice = data.choices?.[0];

    return {
      content: choice?.message?.content || null,
      toolCalls: choice?.message?.tool_calls,
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      } : undefined,
    };
  }
}

// ── Anthropic Provider ──

class AnthropicProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  getProviderName(): string {
    return `Anthropic (${this.model})`;
  }

  async generate(options: LLMGenerateOptions): Promise<LLMResponse> {
    // Separate system message from other messages
    const systemMessage = options.messages.find((m) => m.role === "system");
    const otherMessages = options.messages.filter((m) => m.role !== "system");

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        system: systemMessage?.content,
        messages: otherMessages.map((m) => ({
          role: m.role === "tool" ? "user" : m.role,
          content: m.content,
        })),
        max_tokens: options.maxTokens ?? 4096,
        temperature: options.temperature ?? 0.3,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const content = data.content?.[0]?.text;

    return {
      content: content || null,
      usage: data.usage ? {
        promptTokens: data.usage.input_tokens,
        completionTokens: data.usage.output_tokens,
        totalTokens: data.usage.input_tokens + data.usage.output_tokens,
      } : undefined,
    };
  }
}

// ── Google Provider ──

class GoogleProvider implements LLMProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  getProviderName(): string {
    return `Google (${this.model})`;
  }

  async generate(options: LLMGenerateOptions): Promise<LLMResponse> {
    const systemMessage = options.messages.find((m) => m.role === "system");
    const otherMessages = options.messages.filter((m) => m.role !== "system");

    const contents = otherMessages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        systemInstruction: systemMessage ? { parts: [{ text: systemMessage.content }] } : undefined,
        generationConfig: {
          temperature: options.temperature ?? 0.3,
          maxOutputTokens: options.maxTokens ?? 4096,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Google AI API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

    return {
      content: content || null,
      usage: data.usageMetadata ? {
        promptTokens: data.usageMetadata.promptTokenCount || 0,
        completionTokens: data.usageMetadata.candidatesTokenCount || 0,
        totalTokens: data.usageMetadata.totalTokenCount || 0,
      } : undefined,
    };
  }
}

// ── Ollama Provider (Local LLM) ──

class OllamaProvider implements LLMProvider {
  private baseUrl: string;
  private model: string;

  constructor(baseUrl: string, model: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.model = model;
  }

  isConfigured(): boolean {
    return !!this.baseUrl;
  }

  getProviderName(): string {
    return `Ollama (${this.model})`;
  }

  async generate(options: LLMGenerateOptions): Promise<LLMResponse> {
    const systemMessage = options.messages.find((m) => m.role === "system");
    const otherMessages = options.messages.filter((m) => m.role !== "system");

    const messages = [
      ...(systemMessage
        ? [{ role: "system" as const, content: systemMessage.content }]
        : []),
      ...otherMessages.map((m) => ({
        role: m.role as "user" | "assistant" | "tool",
        content: m.content,
        ...(m.tool_call_id ? { tool_call_id: m.tool_call_id } : {}),
      })),
    ];

    // Build request body
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      stream: false,
      options: {
        temperature: options.temperature ?? 0.3,
        num_predict: options.maxTokens ?? 4096,
      },
    };

    // Include tool definitions if provided
    if (options.tools && options.tools.length > 0) {
      body.tools = convertToolsForOllama(options.tools);
      // Disable thinking mode for qwen3 when using tools
      // (thinking consumes tokens before tool calls are generated)
      (body as Record<string, unknown>).think = false;
    }

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Ollama API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const msg = data.message;

    // Parse tool calls from Ollama response
    let toolCalls: LLMResponse["toolCalls"] = undefined;
    if (msg?.tool_calls && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      toolCalls = msg.tool_calls.map((tc: Record<string, unknown>, index: number) => {
        const func = tc.function as Record<string, unknown>;
        const args = func.arguments;
        // Ollama returns arguments as an object, not a string
        const argsStr = typeof args === "string" ? args : JSON.stringify(args || {});
        return {
          id: `call_${Date.now()}_${index}`,
          type: "function" as const,
          function: {
            name: func.name as string,
            arguments: argsStr,
          },
        };
      });
    }

    return {
      content: msg?.content || null,
      toolCalls: toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
      usage: data.prompt_eval_count != null ? {
        promptTokens: data.prompt_eval_count || 0,
        completionTokens: data.eval_count || 0,
        totalTokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
      } : undefined,
    };
  }
}
