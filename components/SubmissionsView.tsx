import React from 'react';
import { FileText, CheckCircle, XCircle, AlertTriangle, Calendar, Download, Eye } from 'lucide-react';
import { SubmissionHistoryItem } from '../types';

interface SubmissionsViewProps {
    onViewReport: (item: SubmissionHistoryItem) => void;
}

const MOCK_HISTORY: SubmissionHistoryItem[] = [
    { id: 1, filename: 'Q3_Cost_Report_v2.csv', date: '2023-10-24', status: 'PASS', score: 98, vendor: 'Acme Defense' },
    { id: 2, filename: 'Q3_Cost_Report_v1.csv', date: '2023-10-23', status: 'FAIL', score: 45, vendor: 'Acme Defense' },
    { id: 3, filename: 'Sep_Materials_Batch.xlsx', date: '2023-09-15', status: 'WARN', score: 78, vendor: 'Acme Defense' },
    { id: 4, filename: 'Aug_Labor_Hours.json', date: '2023-08-30', status: 'PASS', score: 100, vendor: 'Acme Defense' },
];

const SubmissionsView: React.FC<SubmissionsViewProps> = ({ onViewReport }) => {
    return (
        <div className="animate-fade-in">
             <div className="mb-6 flex justify-between items-end">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Submission History</h2>
                    <p className="text-slate-500">Archive of past data quality checks and outcomes.</p>
                </div>
                <button className="text-sm font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-2">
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
                        {MOCK_HISTORY.map((item) => (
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
                                     <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                                        item.status === 'PASS' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                        item.status === 'FAIL' ? 'bg-red-50 text-red-700 border-red-200' :
                                        'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}>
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
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default SubmissionsView;