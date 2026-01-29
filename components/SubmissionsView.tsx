import React, { useEffect, useState } from 'react';
import { FileText, CheckCircle, XCircle, AlertTriangle, Calendar, Download, Eye } from 'lucide-react';
import { SubmissionHistoryItem } from '../types';
import { supabase } from '../services/supabase';

interface SubmissionsViewProps {
  onViewReport: (item: SubmissionHistoryItem) => void;
  vendorName: string;
}

type SubmissionRow = {
  id: string;
  filename: string;
  submitted_at: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  score: number;
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return d.toISOString().slice(0, 10);
};

const SubmissionsView: React.FC<SubmissionsViewProps> = ({ onViewReport, vendorName }) => {
  const [items, setItems] = useState<SubmissionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    supabase
      .from('submissions')
      .select('id, filename, submitted_at, status, score')
      .order('submitted_at', { ascending: false })
      .then(({ data, error: e }) => {
        setLoading(false);
        if (e) {
          console.error('Failed to load submissions:', e);
          setError(e.message);
          return;
        }
        setItems(
          (data as SubmissionRow[]).map((row) => ({
            id: row.id,
            filename: row.filename,
            date: formatDate(row.submitted_at),
            status: row.status,
            score: row.score,
            vendor: vendorName,
          }))
        );
      });
  }, [vendorName]);

  const handleExportLog = () => {
    const header = ['File Name', 'Submission Date', 'Status', 'DQ Score'];
    const rows = items.map((i) => [i.filename, i.date, i.status, i.score]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `submissions-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center h-48">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="animate-fade-in text-red-600">
        <p>Failed to load submissions: {error}</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Submission History</h2>
          <p className="text-slate-500">Archive of past data quality checks and outcomes.</p>
        </div>
        <button
          onClick={handleExportLog}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-2"
        >
          <Download size={16} /> Export Log
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">File Name</th>
              <th className="px-6 py-4">Submission Date</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">DQ Score</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No submissions yet. Upload and validate a file from the Dashboard to see them here.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50 transition-colors cursor-pointer group"
                  onClick={() => onViewReport(item)}
                >
                  <td className="px-6 py-4 font-medium text-slate-700 flex items-center gap-3">
                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-100 transition-colors">
                      <FileText size={16} />
                    </div>
                    {item.filename}
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} />
                      {item.date}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                        item.status === 'PASS'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : item.status === 'FAIL'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {item.status === 'PASS' && <CheckCircle size={12} />}
                      {item.status === 'FAIL' && <XCircle size={12} />}
                      {item.status === 'WARN' && <AlertTriangle size={12} />}
                      {item.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.score >= 80 ? 'bg-emerald-500' : item.score >= 50 ? 'bg-amber-500' : 'bg-red-500'
                          }`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                      <span className="font-bold text-slate-600">{item.score}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      className="text-slate-400 hover:text-indigo-600 font-medium text-xs flex items-center gap-1 ml-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewReport(item);
                      }}
                    >
                      <Eye size={14} /> View Report
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SubmissionsView;
