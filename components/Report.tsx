import React, { useState } from 'react';
import { ValidationSummary, ErrorSeverity, CostRow } from '../types';
import { CheckCircle, XCircle, AlertTriangle, ChevronRight, ChevronDown, BrainCircuit } from 'lucide-react';
import { generateFixStrategy } from '../services/geminiService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface ReportProps {
  summary: ValidationSummary;
  data: CostRow[];
  onReset: () => void;
}

const Report: React.FC<ReportProps> = ({ summary, data, onReset }) => {
  const [showErrors, setShowErrors] = useState(true);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PASS': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'FAIL': return 'bg-red-100 text-red-800 border-red-200';
      case 'WARN': return 'bg-amber-100 text-amber-800 border-amber-200';
      default: return 'bg-slate-100';
    }
  };

  const handleAskAI = async () => {
    setIsLoadingAi(true);
    const advice = await generateFixStrategy(summary);
    setAiAdvice(advice);
    setIsLoadingAi(false);
  };

  // Prepare chart data (Distribution of costs)
  const chartData = data
    .filter(d => !isNaN(parseFloat(d.cost)))
    .map(d => ({ name: d.wbs_id, cost: parseFloat(d.cost) }))
    .slice(0, 20); // Limit for view

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* Header Summary */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div>
            <h2 className="text-2xl font-bold text-slate-800">Validation Report</h2>
            <p className="text-slate-500">Processed {summary.totalRows} rows</p>
        </div>
        <div className="flex gap-3">
             <button onClick={onReset} className="px-4 py-2 text-slate-600 hover:text-slate-900 font-medium">
                Upload New File
            </button>
            <div className={`px-4 py-2 rounded-lg border font-bold flex items-center gap-2 ${getStatusColor(summary.status)}`}>
                {summary.status === 'PASS' && <CheckCircle size={20} />}
                {summary.status === 'FAIL' && <XCircle size={20} />}
                {summary.status === 'WARN' && <AlertTriangle size={20} />}
                {summary.status}
            </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-sm text-slate-500 font-medium">Data Quality Score</p>
            <p className={`text-3xl font-bold mt-1 ${summary.score < 80 ? 'text-red-600' : 'text-emerald-600'}`}>
                {summary.score}<span className="text-sm text-slate-400">/100</span>
            </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-sm text-slate-500 font-medium">Critical Errors</p>
            <p className="text-3xl font-bold mt-1 text-red-600">
                {summary.errors.filter(e => e.severity === ErrorSeverity.CRITICAL).length}
            </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-sm text-slate-500 font-medium">Warnings</p>
            <p className="text-3xl font-bold mt-1 text-amber-500">
                {summary.errors.filter(e => e.severity === ErrorSeverity.WARNING).length}
            </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-sm text-slate-500 font-medium">Passed Rows</p>
            <p className="text-3xl font-bold mt-1 text-slate-700">{summary.passedRows}</p>
        </div>
      </div>

      {/* AI Advisor Section */}
      {summary.status !== 'PASS' && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6">
            <div className="flex items-start gap-4">
                <div className="p-2 bg-white rounded-lg shadow-sm text-indigo-600">
                    <BrainCircuit size={24} />
                </div>
                <div className="flex-1">
                    <h3 className="text-lg font-semibold text-indigo-900">AI Data Quality Advisor</h3>
                    <p className="text-indigo-700 text-sm mt-1 mb-3">
                        Need help fixing these issues? Ask our automated advisor for a remediation strategy.
                    </p>
                    
                    {!aiAdvice && (
                        <button 
                            onClick={handleAskAI}
                            disabled={isLoadingAi}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            {isLoadingAi ? 'Analyzing Data...' : 'Generate Fix Strategy'}
                        </button>
                    )}

                    {aiAdvice && (
                        <div className="bg-white p-4 rounded-lg border border-indigo-100 text-slate-700 text-sm leading-relaxed mt-2 whitespace-pre-wrap">
                            {aiAdvice}
                        </div>
                    )}
                </div>
            </div>
        </div>
      )}

      {/* Detailed Errors */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <button 
            className="w-full flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200 hover:bg-slate-100 transition-colors"
            onClick={() => setShowErrors(!showErrors)}
        >
            <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                <AlertTriangle size={18} className="text-slate-400"/>
                Validation Details
            </h3>
            {showErrors ? <ChevronDown size={20} className="text-slate-400"/> : <ChevronRight size={20} className="text-slate-400"/>}
        </button>

        {showErrors && (
            <div className="overflow-x-auto">
                {summary.errors.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        <CheckCircle size={48} className="mx-auto text-emerald-200 mb-4"/>
                        <p>No validation errors found. Ready for submission.</p>
                    </div>
                ) : (
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-3">Severity</th>
                                <th className="px-6 py-3">Row</th>
                                <th className="px-6 py-3">Field</th>
                                <th className="px-6 py-3">Message</th>
                                <th className="px-6 py-3">Suggested Fix</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {summary.errors.map((err, idx) => (
                                <tr key={idx} className="hover:bg-slate-50">
                                    <td className="px-6 py-3">
                                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                            err.severity === 'CRITICAL' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {err.severity}
                                        </span>
                                    </td>
                                    <td className="px-6 py-3 font-mono text-slate-500">#{err.rowId}</td>
                                    <td className="px-6 py-3 font-medium text-slate-700">{err.field}</td>
                                    <td className="px-6 py-3 text-slate-600">{err.message}</td>
                                    <td className="px-6 py-3 text-indigo-600 bg-indigo-50/50">{err.suggestedFix}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        )}
      </div>

      {/* Visual Analysis */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
        <h3 className="font-semibold text-slate-800 mb-4">Cost Distribution (First 20 Items)</h3>
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{fontSize: 12, fill: '#64748B'}} />
                    <YAxis tick={{fontSize: 12, fill: '#64748B'}} tickFormatter={(value) => `$${value/1000}k`}/>
                    <Tooltip 
                        contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                        formatter={(value: number) => [`$${value.toLocaleString()}`, 'Cost']}
                    />
                    <Bar dataKey="cost" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Report;