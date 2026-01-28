import { CostRow, ValidationError, ErrorSeverity, ValidationSummary, ValidationRule, RuleConfig } from '../types';
import * as XLSX from 'xlsx';

// Helper to check if a value is numeric
const isNumber = (n: any) => !isNaN(parseFloat(n)) && isFinite(n);

// --- RULES IMPLEMENTATION ---

export const AVAILABLE_RULES: ValidationRule[] = [
  {
    id: 'REQ_FIELDS',
    name: 'Required Fields Check',
    description: 'Checks for existence of WBS ID, Cost, and Date.',
    check: (rows: CostRow[]) => {
      const errors: ValidationError[] = [];
      rows.forEach((row) => {
        if (!row.wbs_id) {
          errors.push({
            rowId: row.id,
            field: 'wbs_id',
            ruleId: 'REQ_FIELDS',
            message: 'Missing WBS ID',
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Add a unique WBS Identifier'
          });
        }
        if (row.cost === undefined || row.cost === null || (row.cost as any) === '') {
          errors.push({
            rowId: row.id,
            field: 'cost',
            ruleId: 'REQ_FIELDS',
            message: 'Missing Cost value',
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Enter a numeric cost value'
          });
        }
      });
      return errors;
    }
  },
  {
    id: 'TYPE_COST',
    name: 'Cost Type Validity',
    description: 'Ensures Cost is a valid number.',
    check: (rows: CostRow[]) => {
      const errors: ValidationError[] = [];
      rows.forEach((row) => {
        if (row.cost && !isNumber(row.cost)) {
          errors.push({
            rowId: row.id,
            field: 'cost',
            ruleId: 'TYPE_COST',
            message: `Invalid cost format: "${row.cost}"`,
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Remove currency symbols or text'
          });
        }
      });
      return errors;
    }
  },
  {
    id: 'NO_DUPLICATES',
    name: 'Uniqueness Check',
    description: 'Ensures no duplicate WBS IDs exist.',
    check: (rows: CostRow[]) => {
      const errors: ValidationError[] = [];
      const seen = new Map<string, number>();
      
      rows.forEach((row) => {
        if (!row.wbs_id) return;
        if (seen.has(row.wbs_id)) {
          errors.push({
            rowId: row.id,
            field: 'wbs_id',
            ruleId: 'NO_DUPLICATES',
            message: `Duplicate WBS ID: ${row.wbs_id}`,
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Renumber this WBS ID to be unique'
          });
          // Also flag the original
          const originalId = seen.get(row.wbs_id);
          if (originalId) {
             errors.push({
              rowId: originalId,
              field: 'wbs_id',
              ruleId: 'NO_DUPLICATES',
              message: `Duplicate WBS ID: ${row.wbs_id}`,
              severity: ErrorSeverity.CRITICAL,
              suggestedFix: 'Renumber this WBS ID to be unique'
            });
          }
        } else {
          seen.set(row.wbs_id, row.id);
        }
      });
      return errors;
    }
  },
  {
    id: 'NON_NEGATIVE',
    name: 'Non-Negative Validation',
    description: 'Flag negative costs unless marked as adjustment.',
    check: (rows: CostRow[]) => {
      const errors: ValidationError[] = [];
      rows.forEach((row) => {
        // Simple mock check: if cost < 0 and description doesn't say "adj"
        if (isNumber(row.cost) && parseFloat(row.cost as any) < 0) {
          const desc = (row.description || '').toLowerCase();
          if (!desc.includes('adj') && !desc.includes('correction')) {
            errors.push({
              rowId: row.id,
              field: 'cost',
              ruleId: 'NON_NEGATIVE',
              message: 'Negative cost detected without adjustment note',
              severity: ErrorSeverity.WARNING,
              suggestedFix: 'Verify this is an intentional credit/adjustment'
            });
          }
        }
      });
      return errors;
    }
  },
  {
    id: 'ANOMALY_SPIKE',
    name: 'Statistical Anomaly Detection',
    description: 'Detects costs > 3 standard deviations from mean.',
    check: (rows: CostRow[]) => {
      const errors: ValidationError[] = [];
      const costs = rows
        .map(r => parseFloat(r.cost as any))
        .filter(n => !isNaN(n));
      
      if (costs.length < 5) return []; // Not enough data for stats

      const mean = costs.reduce((a, b) => a + b, 0) / costs.length;
      const variance = costs.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / costs.length;
      const stdDev = Math.sqrt(variance);
      const threshold = mean + (3 * stdDev);

      rows.forEach((row) => {
        const cost = parseFloat(row.cost as any);
        if (isNumber(cost) && cost > threshold && cost > 1000) { // arbitrary absolute floor
           errors.push({
              rowId: row.id,
              field: 'cost',
              ruleId: 'ANOMALY_SPIKE',
              message: `Cost outlier detected (${cost.toLocaleString()})`,
              severity: ErrorSeverity.WARNING,
              suggestedFix: 'Confirm this high value is correct'
            });
        }
      });
      return errors;
    }
  }
];

export const runValidation = (data: CostRow[], activeRulesConfig?: RuleConfig): ValidationSummary => {
  let allErrors: ValidationError[] = [];

  // Filter rules based on config
  const rulesToRun = activeRulesConfig 
    ? AVAILABLE_RULES.filter(r => activeRulesConfig[r.id] !== false)
    : AVAILABLE_RULES;

  rulesToRun.forEach(rule => {
    const ruleErrors = rule.check(data);
    allErrors = [...allErrors, ...ruleErrors];
  });

  const criticalErrors = allErrors.filter(e => e.severity === ErrorSeverity.CRITICAL);
  const totalRows = data.length;
  // Simple scoring logic
  const failedRows = new Set(allErrors.map(e => e.rowId)).size;
  const passedRows = totalRows - failedRows;
  
  // Score: 100 - (percentage of failed rows * 100) - (penalty for critical)
  let score = 100;
  if (totalRows > 0) {
     score = Math.round(((totalRows - failedRows) / totalRows) * 100);
  } else {
    score = 0;
  }

  let status: 'PASS' | 'FAIL' | 'WARN' = 'PASS';
  if (criticalErrors.length > 0) status = 'FAIL';
  else if (allErrors.length > 0) status = 'WARN';

  return {
    totalRows,
    passedRows,
    failedRows,
    score,
    errors: allErrors,
    status
  };
};

export const parseExcel = (buffer: ArrayBuffer): CostRow[] => {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  
  // Convert to JSON
  const rawData: any[] = XLSX.utils.sheet_to_json(worksheet);

  return rawData.map((row: any, index) => {
    // Create new row with internal ID
    const newRow: any = { id: index + 1 };
    
    Object.keys(row).forEach(key => {
        // Normalize keys similar to CSV parser
        const cleanKey = key.trim().toLowerCase().replace(/['"]+/g, '');
        
        let targetKey = cleanKey;
        if (cleanKey.includes('wbs')) targetKey = 'wbs_id';
        else if (cleanKey.includes('cost') || cleanKey.includes('amount')) targetKey = 'cost';
        else if (cleanKey.includes('desc')) targetKey = 'description';
        else if (cleanKey.includes('date')) targetKey = 'date';
        else if (cleanKey.includes('category')) targetKey = 'category';

        newRow[targetKey] = row[key];
    });

    return newRow;
  });
};

export const parseCSV = (csvText: string): CostRow[] => {
  const lines = csvText.split('\n');
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]+/g, ''));
  
  const data: CostRow[] = [];
  
  for(let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Simple regex for CSV splitting considering quotes (simplified for prototype)
    const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
    
    const row: any = { id: i }; // 1-based index roughly
    headers.forEach((h, index) => {
      let cleanHeader = h;
      if (h.includes('wbs')) cleanHeader = 'wbs_id';
      if (h.includes('cost') || h.includes('amount')) cleanHeader = 'cost';
      if (h.includes('desc')) cleanHeader = 'description';
      if (h.includes('date')) cleanHeader = 'date';
      
      row[cleanHeader] = values[index];
    });

    // Ensure we have at least the basic structure
    data.push(row);
  }
  return data;
};