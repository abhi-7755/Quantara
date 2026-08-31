/* ═══════════════════════════════════════════════════════════════
   QUANTARA — Centralized Mock Data Architecture
   Designed for easy replacement with API responses
   ═══════════════════════════════════════════════════════════════ */

// ── Company ──
export const mockCompany = {
  id: "comp_01H8X9K2M",
  name: "Acme Industries",
  slug: "acme-industries",
  logo: null,
  industry: "Retail & E-commerce",
  plan: "Enterprise",
  createdAt: "2024-06-15T00:00:00Z",
};

// ── User ──
export const mockUser = {
  id: "usr_01K2M8X9",
  name: "Priya Sharma",
  email: "priya.sharma@acmeindustries.com",
  role: "Chief Operating Officer",
  avatar: null,
  initials: "PS",
};

// ── Executive KPI Metrics ──
export interface KPIMetric {
  id: string;
  label: string;
  value: string;
  numericValue: number;
  changePercent: number;
  changeDirection: "up" | "down" | "neutral";
  period: string;
  sparklineData: number[];
  prefix?: string;
  suffix?: string;
}

export const mockMetrics: KPIMetric[] = [
  {
    id: "revenue",
    label: "Revenue",
    value: "₹1.42 Cr",
    numericValue: 14200000,
    changePercent: -8.4,
    changeDirection: "down",
    period: "Last 30 days",
    sparklineData: [18, 22, 20, 25, 19, 16, 17, 14, 15, 12, 13, 11, 10, 12],
  },
  {
    id: "orders",
    label: "Orders",
    value: "24,812",
    numericValue: 24812,
    changePercent: 3.1,
    changeDirection: "up",
    period: "Last 30 days",
    sparklineData: [8, 9, 10, 9, 11, 12, 10, 13, 12, 14, 13, 15, 14, 16],
  },
  {
    id: "aov",
    label: "Average Order Value",
    value: "₹5,720",
    numericValue: 5720,
    changePercent: -11.2,
    changeDirection: "down",
    period: "Last 30 days",
    sparklineData: [20, 18, 19, 16, 15, 17, 14, 13, 15, 12, 11, 13, 10, 9],
  },
  {
    id: "customers",
    label: "Customers",
    value: "12,481",
    numericValue: 12481,
    changePercent: 4.8,
    changeDirection: "up",
    period: "Last 30 days",
    sparklineData: [10, 11, 12, 11, 13, 14, 13, 15, 14, 16, 15, 17, 16, 18],
  },
];

// ── AI Executive Brief ──
export const mockExecutiveBrief = {
  updatedAt: "2026-08-31T09:42:00Z",
  updatedAtLabel: "Updated 8 min ago",
  summary:
    "Revenue declined 8.4% this period. The primary pressure came from Product A and the West region, while online orders continued to grow.",
  primarySignal: "Revenue pressure is concentrated, not broad-based.",
  supportingFacts: [
    "Product A contributed approximately 41% of the decline.",
    "West region revenue declined approximately 19%.",
    "Online orders increased 6.2%.",
  ],
};

// ── Business Signals ──
export type SignalSeverity = "high" | "medium" | "low" | "positive";
export type SignalCategory =
  | "Revenue Pressure"
  | "Product Risk"
  | "Growth Opportunity"
  | "Anomaly"
  | "Trend Shift";

export interface BusinessSignal {
  id: string;
  category: SignalCategory;
  severity: SignalSeverity;
  title: string;
  description: string;
  impact: string;
  timestamp: string;
  actionLabel: string;
  actionHref: string;
}

export const mockSignals: BusinessSignal[] = [
  {
    id: "sig_01",
    category: "Revenue Pressure",
    severity: "high",
    title: "West region revenue declined 19%",
    description:
      "West region revenue declined 19% over the last 14 days, primarily driven by reduced order volume in the retail channel.",
    impact: "High impact",
    timestamp: "2h ago",
    actionLabel: "Investigate",
    actionHref: "/insights",
  },
  {
    id: "sig_02",
    category: "Product Risk",
    severity: "medium",
    title: "Product A conversion dropped 12%",
    description:
      "Product A conversion dropped 12% while traffic remained stable, suggesting pricing or competitive pressure.",
    impact: "Medium impact",
    timestamp: "5h ago",
    actionLabel: "Investigate",
    actionHref: "/insights",
  },
  {
    id: "sig_03",
    category: "Growth Opportunity",
    severity: "positive",
    title: "South region online orders increased 14%",
    description:
      "South region online orders increased 14% over the last 14 days, with strong performance in the premium tier.",
    impact: "Positive",
    timestamp: "1d ago",
    actionLabel: "Explore",
    actionHref: "/insights",
  },
  {
    id: "sig_04",
    category: "Anomaly",
    severity: "medium",
    title: "Unusual spike in returns for Product C",
    description:
      "Product C returns increased 28% this week, significantly above the 90-day baseline. Potential quality issue.",
    impact: "Medium impact",
    timestamp: "12h ago",
    actionLabel: "Investigate",
    actionHref: "/insights",
  },
];

// ── Revenue Intelligence ──
export interface RevenueDataPoint {
  date: string;
  revenue: number;
  previousPeriod?: number;
  label?: string;
}

export const mockRevenueData: Record<string, RevenueDataPoint[]> = {
  "7D": [
    { date: "Mon", revenue: 480000, previousPeriod: 520000 },
    { date: "Tue", revenue: 510000, previousPeriod: 490000 },
    { date: "Wed", revenue: 460000, previousPeriod: 530000 },
    { date: "Thu", revenue: 520000, previousPeriod: 510000 },
    { date: "Fri", revenue: 490000, previousPeriod: 550000 },
    { date: "Sat", revenue: 430000, previousPeriod: 480000 },
    { date: "Sun", revenue: 380000, previousPeriod: 420000 },
  ],
  "30D": [
    { date: "Week 1", revenue: 3800000, previousPeriod: 4100000 },
    { date: "Week 2", revenue: 3600000, previousPeriod: 3900000 },
    { date: "Week 3", revenue: 3400000, previousPeriod: 3800000 },
    { date: "Week 4", revenue: 3400000, previousPeriod: 3700000 },
  ],
  "90D": [
    { date: "Jan", revenue: 12500000, previousPeriod: 13200000 },
    { date: "Feb", revenue: 11800000, previousPeriod: 12800000 },
    { date: "Mar", revenue: 13100000, previousPeriod: 13500000 },
  ],
  "12M": [
    { date: "Sep '25", revenue: 14200000, previousPeriod: 13800000 },
    { date: "Oct '25", revenue: 15100000, previousPeriod: 14200000 },
    { date: "Nov '25", revenue: 16800000, previousPeriod: 15100000 },
    { date: "Dec '25", revenue: 17100000, previousPeriod: 16800000 },
    { date: "Jan '26", revenue: 15500000, previousPeriod: 17100000 },
    { date: "Feb '26", revenue: 14800000, previousPeriod: 15500000 },
    { date: "Mar '26", revenue: 15200000, previousPeriod: 14800000 },
    { date: "Apr '26", revenue: 14500000, previousPeriod: 15200000 },
    { date: "May '26", revenue: 13900000, previousPeriod: 14500000 },
    { date: "Jun '26", revenue: 14200000, previousPeriod: 13900000 },
    { date: "Jul '26", revenue: 13600000, previousPeriod: 14200000 },
    { date: "Aug '26", revenue: 14200000, previousPeriod: 13600000 },
  ],
};

export const mockRevenueSummary = {
  currentTrend: -8.4,
  previousPeriod: "₹1.55 Cr",
  peak: "₹1.71 Cr",
};

// ── Contribution Analysis ──
export type ContributionDimension = "product" | "region" | "channel";

export interface ContributionItem {
  id: string;
  name: string;
  impact: number;
  impactFormatted: string;
  revenue?: number;
  percentOfTotal?: number;
}

export const mockContributions: Record<ContributionDimension, ContributionItem[]> = {
  product: [
    { id: "p1", name: "Product A", impact: -840000, impactFormatted: "−₹8.4L", revenue: 4200000, percentOfTotal: 29.6 },
    { id: "p2", name: "Product B", impact: 210000, impactFormatted: "+₹2.1L", revenue: 3800000, percentOfTotal: 26.8 },
    { id: "p3", name: "Product C", impact: -120000, impactFormatted: "−₹1.2L", revenue: 2100000, percentOfTotal: 14.8 },
    { id: "p4", name: "Product D", impact: 340000, impactFormatted: "+₹3.4L", revenue: 1900000, percentOfTotal: 13.4 },
    { id: "p5", name: "Other Products", impact: -80000, impactFormatted: "−₹0.8L", revenue: 2200000, percentOfTotal: 15.4 },
  ],
  region: [
    { id: "r1", name: "West", impact: -920000, impactFormatted: "−₹9.2L", revenue: 3100000, percentOfTotal: 21.8 },
    { id: "r2", name: "North", impact: -280000, impactFormatted: "−₹2.8L", revenue: 3500000, percentOfTotal: 24.6 },
    { id: "r3", name: "South", impact: 540000, impactFormatted: "+₹5.4L", revenue: 3200000, percentOfTotal: 22.5 },
    { id: "r4", name: "East", impact: 120000, impactFormatted: "+₹1.2L", revenue: 2800000, percentOfTotal: 19.7 },
    { id: "r5", name: "Online", impact: 380000, impactFormatted: "+₹3.8L", revenue: 1600000, percentOfTotal: 11.3 },
  ],
  channel: [
    { id: "c1", name: "Online", impact: 620000, impactFormatted: "+₹6.2L", revenue: 5100000, percentOfTotal: 35.9 },
    { id: "c2", name: "Retail", impact: -480000, impactFormatted: "−₹4.8L", revenue: 4800000, percentOfTotal: 33.8 },
    { id: "c3", name: "Wholesale", impact: -310000, impactFormatted: "−₹3.1L", revenue: 2900000, percentOfTotal: 20.4 },
    { id: "c4", name: "Direct", impact: 160000, impactFormatted: "+₹1.6L", revenue: 1400000, percentOfTotal: 9.9 },
  ],
};

// ── Recent Investigations ──
export type InvestigationStatus = "completed" | "in-progress" | "scheduled";

export interface Investigation {
  id: string;
  question: string;
  timestamp: string;
  dateLabel: string;
  status: InvestigationStatus;
  insightPreview: string;
  href: string;
}

export const mockInvestigations: Investigation[] = [
  {
    id: "inv_01",
    question: "Why did revenue fall last month?",
    timestamp: "2026-08-31T08:15:00Z",
    dateLabel: "Today, 8:15 AM",
    status: "completed",
    insightPreview:
      "Primary drivers: Product A decline (41%) and West region contraction (19%).",
    href: "/copilot",
  },
  {
    id: "inv_02",
    question: "Which products have the highest growth potential?",
    timestamp: "2026-08-30T14:30:00Z",
    dateLabel: "Yesterday, 2:30 PM",
    status: "completed",
    insightPreview:
      "Products D and E show strongest upward trajectory with 14% and 11% growth respectively.",
    href: "/copilot",
  },
  {
    id: "inv_03",
    question: "Show me customer churn by region.",
    timestamp: "2026-08-29T10:00:00Z",
    dateLabel: "Aug 29, 10:00 AM",
    status: "completed",
    insightPreview:
      "West region has highest churn at 8.2%, while South shows retention improvement.",
    href: "/copilot",
  },
  {
    id: "inv_04",
    question: "Forecast next quarter's revenue.",
    timestamp: "2026-08-31T10:00:00Z",
    dateLabel: "Scheduled",
    status: "in-progress",
    insightPreview: "Analysis in progress — estimated completion in ~12 minutes.",
    href: "/copilot",
  },
];

// ── Data Health ──
export type DataHealthStatus = "healthy" | "warning" | "critical";

export interface DatasetHealth {
  id: string;
  name: string;
  status: DataHealthStatus;
  statusLabel: string;
  rowCount: number;
  lastSynced: string;
  lastSyncedLabel: string;
  qualityScore: number;
  completeness: number;
  freshness: number;
  anomalies: number;
  duplicates: number;
  totalRecords: number;
}

export const mockDataHealth: DatasetHealth[] = [
  {
    id: "ds_01",
    name: "Sales Dataset",
    status: "healthy",
    statusLabel: "Healthy",
    rowCount: 125430,
    lastSynced: "2026-08-31T09:42:00Z",
    lastSyncedLabel: "Today, 09:42",
    qualityScore: 94,
    completeness: 97,
    freshness: 100,
    anomalies: 3,
    duplicates: 12,
    totalRecords: 125430,
  },
  {
    id: "ds_02",
    name: "Customer Profiles",
    status: "healthy",
    statusLabel: "Healthy",
    rowCount: 12481,
    lastSynced: "2026-08-31T08:00:00Z",
    lastSyncedLabel: "Today, 08:00",
    qualityScore: 91,
    completeness: 93,
    freshness: 100,
    anomalies: 1,
    duplicates: 45,
    totalRecords: 12481,
  },
  {
    id: "ds_03",
    name: "Inventory Data",
    status: "warning",
    statusLabel: "Needs attention",
    rowCount: 8340,
    lastSynced: "2026-08-30T23:15:00Z",
    lastSyncedLabel: "Yesterday, 23:15",
    qualityScore: 78,
    completeness: 82,
    freshness: 85,
    anomalies: 14,
    duplicates: 23,
    totalRecords: 8340,
  },
];

// ── Navigation ──
export interface NavItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  badge?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const mockNavigation: NavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { id: "command-center", label: "Command Center", href: "/dashboard", iconName: "LayoutDashboard" },
    ],
  },
  {
    id: "intelligence",
    label: "Intelligence",
    items: [
      { id: "copilot", label: "AI Copilot", href: "/copilot", iconName: "Sparkles" },
      { id: "insights", label: "Insights", href: "/insights", iconName: "Lightbulb", badge: "3" },
      { id: "alerts", label: "Alerts", href: "/alerts", iconName: "Bell", badge: "7" },
      { id: "forecasts", label: "Forecasts", href: "/forecasts", iconName: "TrendingUp" },
      { id: "what-if", label: "What-If Lab", href: "/what-if", iconName: "FlaskConical" },
    ],
  },
  {
    id: "data",
    label: "Data",
    items: [
      { id: "data-center", label: "Data Center", href: "/data", iconName: "Database" },
      { id: "datasets", label: "Datasets", href: "/datasets", iconName: "Table2" },
      { id: "data-quality", label: "Data Quality", href: "/data-quality", iconName: "ShieldCheck" },
    ],
  },
  {
    id: "reports",
    label: "Reports",
    items: [
      { id: "exec-reports", label: "Executive Reports", href: "/reports", iconName: "FileBarChart" },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "team", label: "Team", href: "/team", iconName: "Users" },
      { id: "settings", label: "Settings", href: "/settings", iconName: "Settings" },
    ],
  },
];

// ── Copilot Suggestions ──
export const mockCopilotSuggestions = [
  "Why did revenue fall last month?",
  "Which products are driving growth?",
  "What changed in the West region?",
  "Forecast next month's revenue.",
  "What should I investigate today?",
];

// ── Auth ──
export const mockOnboardingBusinessTypes = [
  "SaaS",
  "Retail",
  "E-commerce",
  "Manufacturing",
  "Financial Services",
  "Healthcare",
  "Other",
];

export const mockOnboardingDataSources = [
  { id: "csv", label: "CSV", description: "Upload CSV files" },
  { id: "excel", label: "Excel", description: "Upload Excel spreadsheets" },
  { id: "postgresql", label: "PostgreSQL", description: "Connect PostgreSQL database" },
  { id: "mysql", label: "MySQL", description: "Connect MySQL database" },
  { id: "google-sheets", label: "Google Sheets", description: "Connect Google Sheets" },
];
