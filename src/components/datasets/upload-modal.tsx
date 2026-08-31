"use client";

import { useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import {
  Upload,
  FileSpreadsheet,
  FileText,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  CloudUpload,
} from "lucide-react";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (dataset: { id: string; name: string }) => void;
}

type UploadState = "idle" | "selected" | "uploading" | "processing" | "success" | "error";

export function UploadModal({ isOpen, onClose, onUploaded }: UploadModalProps) {
  const { currentCompany } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [state, setState] = useState<UploadState>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ id: string; name: string } | null>(null);

  const reset = () => {
    setState("idle");
    setFile(null);
    setName("");
    setError("");
    setProgress(0);
    setResult(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const validateFile = (f: File): string | null => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    const allowed = ["csv", "xlsx", "xls"];
    if (!ext || !allowed.includes(ext)) {
      return "Unsupported file type. Please upload CSV, XLSX, or XLS.";
    }
    if (f.size > 100 * 1024 * 1024) {
      return "File too large. Maximum size is 100MB.";
    }
    if (f.size === 0) {
      return "File is empty.";
    }
    return null;
  };

  const handleFileSelect = (f: File) => {
    const validationError = validateFile(f);
    if (validationError) {
      setError(validationError);
      setState("error");
      return;
    }

    setFile(f);
    setName(f.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " "));
    setState("selected");
    setError("");
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleUpload = async () => {
    if (!file || !currentCompany) return;

    setState("uploading");
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("companyId", currentCompany.id);
      formData.append("name", name);

      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch("/api/datasets/upload", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setProgress(100);
      setState("processing");

      // Wait briefly for processing
      setTimeout(() => {
        setState("success");
        setResult(data.dataset);
        onUploaded(data.dataset);
      }, 1500);
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext === "csv") return <FileText className="h-8 w-8 text-success-500" />;
    return <FileSpreadsheet className="h-8 w-8 text-brand-500" />;
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-neutral-150 bg-white shadow-xl dark:border-neutral-800 dark:bg-neutral-900 animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4 dark:border-neutral-800">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Add Business Data
          </h2>
          <button
            onClick={handleClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {state === "idle" && (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 p-12 text-center cursor-pointer",
                "transition-all duration-200",
                "hover:border-brand-300 hover:bg-brand-50/30",
                "dark:border-neutral-700 dark:bg-neutral-800/50 dark:hover:border-brand-600"
              )}
            >
              <CloudUpload className="mb-4 h-10 w-10 text-neutral-300 dark:text-neutral-600" />
              <p className="mb-1 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Drop your CSV or Excel file here
              </p>
              <p className="mb-4 text-xs text-neutral-400 dark:text-neutral-500">
                or
              </p>
              <Button variant="outline" size="sm">
                Browse files
              </Button>
              <p className="mt-4 text-[11px] text-neutral-400 dark:text-neutral-500">
                Supported: CSV, XLSX, XLS · Max 100MB
              </p>
            </div>
          )}

          {state === "selected" && file && (
            <div className="space-y-4">
              {/* File info */}
              <div className="flex items-center gap-4 rounded-xl border border-neutral-150 bg-neutral-50/50 p-4 dark:border-neutral-800 dark:bg-neutral-800/30">
                {getFileIcon(file.name)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">
                    {formatSize(file.size)} · {file.type || file.name.split(".").pop()?.toUpperCase()}
                  </p>
                </div>
                <button
                  onClick={() => { setFile(null); setState("idle"); }}
                  className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Name input */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Dataset name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-brand-300 focus:outline-none focus:ring-1 focus:ring-brand-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  placeholder="e.g., Sales 2026"
                />
              </div>
            </div>
          )}

          {state === "uploading" && (
            <div className="flex flex-col items-center py-8">
              <Loader2 className="mb-4 h-8 w-8 animate-spin text-brand-500" />
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Uploading...</p>
              <div className="mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-brand-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {state === "processing" && (
            <div className="flex flex-col items-center py-8">
              <Loader2 className="mb-4 h-8 w-8 animate-spin text-brand-500" />
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">Processing...</p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Analyzing schema and profiling data
              </p>
            </div>
          )}

          {state === "success" && result && (
            <div className="flex flex-col items-center py-8">
              <CheckCircle2 className="mb-4 h-10 w-10 text-success-500" />
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Dataset ready!
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {result.name} has been processed successfully.
              </p>
            </div>
          )}

          {state === "error" && (
            <div className="flex flex-col items-center py-8">
              <AlertCircle className="mb-4 h-10 w-10 text-danger-500" />
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Upload failed
              </p>
              <p className="mt-1 text-xs text-danger-600 dark:text-danger-400">
                {error}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-neutral-100 px-6 py-4 dark:border-neutral-800">
          <Button variant="ghost" size="sm" onClick={handleClose}>
            {state === "success" ? "Close" : "Cancel"}
          </Button>
          {state === "selected" && (
            <Button variant="primary" size="sm" onClick={handleUpload} icon={<Upload className="h-3.5 w-3.5" />}>
              Upload & Process
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
