export interface Vendor {
  id: string;
  name: string;
  logo: string;
}

export interface CostRow {
  id: number; // Internal row ID
  wbs_id: string;
  description: string;
  cost: number;
  date: string;
  category: string;
  [key: string]: any;
}

export enum ErrorSeverity {
  CRITICAL = 'CRITICAL', // Blocks submission
  WARNING = 'WARNING',   // Needs review but allows submission
  INFO = 'INFO'          // FYI
}

export interface ValidationError {
  rowId: number;
  field: string;
  ruleId: string;
  message: string;
  severity: ErrorSeverity;
  suggestedFix?: string;
}

export interface ValidationSummary {
  totalRows: number;
  passedRows: number;
  failedRows: number;
  score: number; // 0-100
  errors: ValidationError[];
  status: 'PASS' | 'FAIL' | 'WARN';
}

export interface ValidationRule {
  id: string;
  name: string;
  description: string;
  check: (data: CostRow[]) => ValidationError[];
}

export type RuleConfig = Record<string, boolean>;

export interface SubmissionHistoryItem {
  id: string | number;
  filename: string;
  date: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  score: number;
  vendor: string;
}