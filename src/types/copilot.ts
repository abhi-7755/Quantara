/**
 * Quantara Copilot Types
 *
 * Core type definitions for the AI copilot, conversation engine,
 * tool registry, and agent execution architecture.
 */

// ── Copilot Status States ──
export type CopilotStatus =
  | "idle"
  | "preparing"
  | "analyzing"
  | "generating"
  | "complete"
  | "error"
  | "no-data"
  | "unauthorized";

// ── Message Metadata ──
export interface MessageMetadata {
  messageType?: "analysis" | "text" | "error" | "system";
  status?: CopilotStatus;
  agentRunId?: string;
  toolCalls?: ToolCallRecord[];
  evidence?: EvidenceItem[];
  metrics?: MetricResult[];
  confidence?: ConfidenceLevel;
  processingSteps?: ProcessingStep[];
}

// ── Evidence ──
export type SourceType = "dataset" | "calculated" | "external";

export interface EvidenceItem {
  sourceType: SourceType;
  datasetId?: string;
  datasetName?: string;
  description?: string;
  calculation?: string;
  period?: string;
  value?: string | number;
}

// ── Metrics ──
export interface MetricResult {
  name: string;
  value: string | number;
  change?: number;
  changeDirection?: "up" | "down" | "neutral";
  period?: string;
  formattedValue?: string;
}

// ── Confidence ──
export type ConfidenceLevel = "high" | "medium" | "low" | "unknown";

export interface Confidence {
  level: ConfidenceLevel;
  dataCompleteness?: number;
  analyticalConfidence?: number;
  notes?: string;
}

// ── Processing Steps ──
export interface ProcessingStep {
  id: string;
  label: string;
  status: "pending" | "active" | "completed" | "error";
}

// ── Tool System ──
export type ToolName =
  | "get_dataset_schema"
  | "list_datasets"
  | "get_data_quality"
  | "calculate_metric"
  | "compare_periods"
  | "analyze_dimension"
  | "detect_anomalies"
  | "forecast_metric"
  | "run_what_if";

export interface ToolDefinition {
  name: ToolName;
  description: string;
  inputSchema: Record<string, unknown>;
  authorizationRequired: string[];
}

export interface ToolInput {
  [key: string]: unknown;
}

export interface ToolResult {
  success: boolean;
  data?: Record<string, unknown>;
  evidence?: EvidenceItem[];
  metadata?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
  };
}

export interface ToolCallRecord {
  toolName: ToolName;
  input: ToolInput;
  output: ToolResult;
  startedAt: string;
  completedAt: string;
  durationMs: number;
}

// ── LLM Provider ──
export type LLMProviderType = "openai" | "anthropic" | "google" | "ollama" | "none";

export interface LLMGenerateOptions {
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  tools?: ToolDefinition[];
  tool_choice?: "auto" | "none" | { type: "function"; function: { name: string } };
}

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
}

export interface LLMResponse {
  content: string | null;
  toolCalls?: Array<{
    id: string;
    function: { name: string; arguments: string };
  }>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface LLMProvider {
  generate(options: LLMGenerateOptions): Promise<LLMResponse>;
  isConfigured(): boolean;
  getProviderName(): string;
}

// ── AI Orchestrator ──
export interface OrchestratorInput {
  companyId: string;
  userId: string;
  conversationId: string;
  message: string;
  recentMessages?: Array<{ role: string; content: string }>;
  datasets?: Array<{ id: string; name: string; rowCount?: number; status: string }>;
}

export interface OrchestratorOutput {
  response: string;
  evidence?: EvidenceItem[];
  metrics?: MetricResult[];
  toolCalls?: ToolCallRecord[];
  confidence?: Confidence;
  processingSteps?: ProcessingStep[];
  suggestedFollowUp?: string[];
}

// ── Conversation with messages ──
export interface ConversationWithMessages {
  id: string;
  company_id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  messages?: Array<{
    id: string;
    conversation_id: string;
    role: "user" | "assistant" | "system" | "tool";
    content: string;
    metadata: MessageMetadata | null;
    created_at: string;
  }>;
}

// ── Copilot Context ──
export interface CopilotContext {
  company: {
    id: string;
    name: string;
  };
  user: {
    id: string;
    role: string;
  };
  datasets: Array<{
    id: string;
    name: string;
    rowCount: number | null;
    status: string;
    qualityScore: number | null;
  }>;
}
