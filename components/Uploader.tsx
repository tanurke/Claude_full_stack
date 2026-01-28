import React, { useCallback, useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, RefreshCw, FileSpreadsheet } from 'lucide-react';
import { CostRow } from '../types';
import { parseCSV, parseExcel } from '../services/validationEngine';

interface UploaderProps {
  onDataLoaded: (data: CostRow[], fileName: string) => void;
}

const Uploader: React.FC<UploaderProps> = ({ onDataLoaded }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = (file: File) => {
    setError(null);
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (file.type !== "text/csv" && !file.name.endsWith('.csv') && file.type !== "application/json" && !isExcel) {
      setError("Prototype supports CSV, JSON, and Excel (.xlsx, .xls) files.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (!result) return;

      try {
        let parsedData: CostRow[] = [];
        if (isExcel) {
             // result is ArrayBuffer
             parsedData = parseExcel(result as ArrayBuffer);
        } else if (file.name.endsWith('.json')) {
            // result is string
            parsedData = JSON.parse(result as string);
            parsedData = parsedData.map((r, idx) => ({...r, id: idx + 1}));
        } else {
            // result is string
            parsedData = parseCSV(result as string);
        }
        onDataLoaded(parsedData, file.name);
      } catch (err) {
        console.error(err);
        setError("Failed to parse file. Please check structure.");
      }
    };

    if (isExcel) {
        reader.readAsArrayBuffer(file);
    } else {
        reader.readAsText(file);
    }
  };

  const loadSampleData = () => {
     const sampleCSV = `wbs_id,description,cost,date,category
1.1,Design,50000,2023-01-01,Labor
1.1,Design,50000,2023-01-01,Labor
1.2,Engineering,120000,2023-01-15,Labor
1.3,Materials,four-thousand,2023-02-01,Material
1.4,Testing,-5000,2023-03-01,Other
1.5,Management,9999999,2023-03-15,Overhead
1.6,Logistics,25000,2023-04-01,Labor`;
     const file = new File([sampleCSV], "sample_with_errors.csv", { type: "text/csv" });
     processFile(file);
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
          isDragging 
            ? 'border-indigo-500 bg-indigo-50' 
            : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
        }`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.[0]) {
            processFile(e.dataTransfer.files[0]);
          }
        }}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="p-4 bg-indigo-100 rounded-full text-indigo-600">
            <Upload size={32} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-800">
              Upload Contractor Cost Data
            </h3>
            <p className="text-slate-500 mt-1">
              Drag and drop your file here
            </p>
            <p className="text-xs text-slate-400 mt-2">
              Supports CSV, JSON, Excel (.xlsx, .xls)
            </p>
          </div>
          
          <div className="relative">
            <input
              type="file"
              id="file-upload"
              className="hidden"
              accept=".csv,.json,.xlsx,.xls"
              onChange={(e) => {
                if (e.target.files?.[0]) processFile(e.target.files[0]);
              }}
            />
            <label
              htmlFor="file-upload"
              className="px-6 py-2 bg-white border border-slate-300 text-slate-700 font-medium rounded-lg hover:bg-slate-50 cursor-pointer shadow-sm transition-colors"
            >
              Browse Files
            </label>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-6 text-center">
        <button 
          onClick={loadSampleData}
          className="text-sm text-indigo-600 hover:text-indigo-800 underline flex items-center justify-center gap-1 mx-auto"
        >
          <RefreshCw size={14} />
          Use Sample CSV (Contains Errors)
        </button>
      </div>
    </div>
  );
};

export default Uploader;