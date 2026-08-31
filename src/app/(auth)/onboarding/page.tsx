"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCompany, completeOnboarding } from "@/services/companies";
import { useAuth } from "@/contexts/auth-context";
import { mockOnboardingBusinessTypes, mockOnboardingDataSources } from "@/lib/mock-data";
import type { BusinessType } from "@/types/database";
import {
  Building2,
  Database,
  ArrowRight,
  ArrowLeft,
  Check,
  Upload,
  FileSpreadsheet,
  Globe,
} from "lucide-react";

const dataSourceIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  csv: Upload,
  excel: FileSpreadsheet,
  postgresql: Database,
  mysql: Database,
  "google-sheets": Globe,
};

const steps = [
  { id: 1, title: "Welcome" },
  { id: 2, title: "Workspace" },
  { id: 3, title: "Business Type" },
  { id: 4, title: "Data Source" },
];

const BUSINESS_TYPE_MAP: Record<string, BusinessType> = {
  SaaS: "saas",
  Retail: "retail",
  "E-commerce": "ecommerce",
  Manufacturing: "manufacturing",
  "Financial Services": "financial_services",
  Healthcare: "healthcare",
  Other: "other",
};

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshCompanies } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedBusinessType, setSelectedBusinessType] = useState<string | null>(null);
  const [selectedDataSource, setSelectedDataSource] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goNext = () => setCurrentStep((s) => Math.min(s + 1, 4));
  const goBack = () => setCurrentStep((s) => Math.max(s - 1, 1));

  // Create company when moving past workspace step
  const handleCreateCompany = async () => {
    if (!companyName.trim()) {
      setError("Please enter a company name.");
      return false;
    }
    setLoading(true);
    setError(null);

    const result = await createCompany({ name: companyName.trim() });

    if (!result.success || !result.company) {
      setError(result.error || "Failed to create workspace.");
      setLoading(false);
      return false;
    }

    setCompanyId(result.company.id);
    setLoading(false);
    return true;
  };

  // Complete onboarding and redirect
  const handleFinish = async () => {
    if (!companyId) {
      setError("No workspace found. Please go back.");
      return;
    }
    setLoading(true);
    setError(null);

    const bt = selectedBusinessType ? BUSINESS_TYPE_MAP[selectedBusinessType] : undefined;
    const ds = selectedDataSource || undefined;

    const success = await completeOnboarding(companyId, bt || "other", ds);

    if (!success) {
      setError("Failed to save onboarding data. Please try again.");
      setLoading(false);
      return;
    }

    await refreshCompanies();
    router.push("/dashboard");
  };

  return (
    <div className="animate-fade-in">
      {/* Progress indicator */}
      <div className="mb-8">
        <div className="flex items-center gap-2">
          {steps.map((step, i) => (
            <div key={step.id} className="flex items-center gap-2 flex-1">
              <div
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300",
                  currentStep > step.id
                    ? "bg-brand-600 text-white"
                    : currentStep === step.id
                    ? "bg-brand-100 text-brand-700 ring-2 ring-brand-600 dark:bg-brand-950 dark:text-brand-400 dark:ring-brand-500"
                    : "bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500"
                )}
              >
                {currentStep > step.id ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  step.id
                )}
              </div>
              {i < steps.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 flex-1 rounded-full transition-all duration-300",
                    currentStep > step.id
                      ? "bg-brand-600"
                      : "bg-neutral-200 dark:bg-neutral-750"
                  )}
                />
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-neutral-400 dark:text-neutral-500">
          Step {currentStep} of {steps.length}
        </p>
      </div>

      {/* Step 1: Welcome */}
      {currentStep === 1 && (
        <div className="text-center animate-slide-up">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-100 dark:bg-brand-950/50">
            <span className="text-2xl font-bold text-brand-600 dark:text-brand-400">Q</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Welcome to Quantara
          </h1>
          <p className="mt-2 max-w-sm mx-auto text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            The AI Business Analytics Copilot that transforms business questions into evidence-backed decisions.
          </p>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Let&apos;s set up your workspace in just a few steps.
          </p>
          <div className="mt-8">
            <Button size="lg" onClick={goNext} icon={<ArrowRight className="h-4 w-4" />}>
              Get started
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Workspace */}
      {currentStep === 2 && (
        <div className="animate-slide-up">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Create your workspace
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
            Name your company workspace. This is how your team will identify it.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700 dark:border-danger-800 dark:bg-danger-500/10 dark:text-danger-400">
              {error}
            </div>
          )}

          <div className="mt-6">
            <Input
              label="Company name"
              type="text"
              value={companyName}
              onChange={(e) => { setCompanyName(e.target.value); setError(null); }}
              placeholder="e.g., Acme Industries"
              icon={<Building2 className="h-4 w-4" />}
              required
            />
          </div>

          <div className="mt-8 flex items-center gap-3">
            <Button variant="ghost" onClick={goBack} icon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            <Button
              size="lg"
              onClick={async () => {
                const ok = await handleCreateCompany();
                if (ok) goNext();
              }}
              loading={loading}
              disabled={!companyName.trim()}
              icon={<ArrowRight className="h-4 w-4" />}
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Business Type */}
      {currentStep === 3 && (
        <div className="animate-slide-up">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Choose your business type
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
            This helps Quantara tailor insights to your industry.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {mockOnboardingBusinessTypes.map((type) => (
              <button
                key={type}
                onClick={() => setSelectedBusinessType(type)}
                className={cn(
                  "rounded-xl border p-4 text-left text-sm font-medium transition-all duration-150",
                  selectedBusinessType === type
                    ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/50 dark:text-brand-400"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-750 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-600"
                )}
              >
                {type}
              </button>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-3">
            <Button variant="ghost" onClick={goBack} icon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            <Button
              size="lg"
              onClick={goNext}
              disabled={!selectedBusinessType}
              icon={<ArrowRight className="h-4 w-4" />}
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Data Source */}
      {currentStep === 4 && (
        <div className="animate-slide-up">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Connect your first data source
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
            You can always add more data sources later.
          </p>

          <div className="mt-6 space-y-3">
            {mockOnboardingDataSources.map((ds) => {
              const Icon = dataSourceIcons[ds.id] || Database;
              return (
                <button
                  key={ds.id}
                  onClick={() => setSelectedDataSource(ds.id)}
                  className={cn(
                    "flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-all duration-150",
                    selectedDataSource === ds.id
                      ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/50"
                      : "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-750 dark:bg-neutral-900 dark:hover:border-neutral-600"
                  )}
                >
                  <div className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                    selectedDataSource === ds.id
                      ? "bg-brand-100 text-brand-600 dark:bg-brand-900 dark:text-brand-400"
                      : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
                  )}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className={cn(
                      "text-sm font-medium",
                      selectedDataSource === ds.id
                        ? "text-brand-700 dark:text-brand-400"
                        : "text-neutral-900 dark:text-neutral-100"
                    )}>
                      {ds.label}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {ds.description}
                    </p>
                  </div>
                  {selectedDataSource === ds.id && (
                    <Check className="ml-auto h-5 w-5 text-brand-600 dark:text-brand-400" />
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700 dark:border-danger-800 dark:bg-danger-500/10 dark:text-danger-400">
              {error}
            </div>
          )}

          <div className="mt-8 flex items-center gap-3">
            <Button variant="ghost" onClick={goBack} icon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            <Button
              size="lg"
              onClick={handleFinish}
              loading={loading}
              disabled={!selectedDataSource}
              icon={<ArrowRight className="h-4 w-4" />}
            >
              {selectedDataSource ? "Connect & continue" : "Select a data source"}
            </Button>
          </div>

          <button
            onClick={handleFinish}
            className="mt-4 text-sm text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-300 underline"
          >
            Skip for now
          </button>
        </div>
      )}
    </div>
  );
}
