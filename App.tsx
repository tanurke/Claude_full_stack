import React, { useState } from 'react';
import Uploader from './components/Uploader';
import Report from './components/Report';
import SubmissionsView from './components/SubmissionsView';
import RulesConfigView from './components/RulesConfig';
import { runValidation, AVAILABLE_RULES } from './services/validationEngine';
import { CostRow, ValidationSummary, Vendor, RuleConfig, SubmissionHistoryItem, ErrorSeverity } from './types';
import { ShieldCheck, LogOut, FileSpreadsheet, Home, Settings, Wrench } from 'lucide-react';

// Mock Vendors
const VENDORS: Vendor[] = [
  { id: 'v1', name: 'Acme Defense Corp', logo: 'ADC' },
  { id: 'v2', name: 'Cyberdyne Logistics', logo: 'CYB' },
];

type ViewState = 'dashboard' | 'submissions' | 'settings';

function App() {
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [data, setData] = useState<CostRow[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentView, setCurrentView] = useState<ViewState>('dashboard');
  
  // Rule Configuration State (persisted for session)
  const [rulesConfig, setRulesConfig] = useState<RuleConfig>(
    AVAILABLE_RULES.reduce((acc, rule) => ({ ...acc, [rule.id]: true }), {})
  );

  const handleLogin = (v: Vendor) => setVendor(v);

  const handleToggleRule = (ruleId: string) => {
    setRulesConfig(prev => ({
        ...prev,
        [ruleId]: !prev[ruleId]
    }));
  };

  const handleDataLoaded = (rows: CostRow[], name: string) => {
    setIsProcessing(true);
    setFileName(name);
    setData(rows);
    
    // Simulate processing delay for effect
    setTimeout(() => {
        const results = runValidation(rows, rulesConfig);
        setSummary(results);
        setIsProcessing(false);
    }, 800);
  };

  const handleReset = () => {
    setData(null);
    setSummary(null);
    setFileName(null);
  };

  // Generate mock data for historical reports
  const handleViewHistoricalReport = (item: SubmissionHistoryItem) => {
    setIsProcessing(true);
    setCurrentView('dashboard'); // Reuse dashboard view to show report
    setFileName(item.filename);

    // Mock generic data
    const mockRows: CostRow[] = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        wbs_id: `1.${i + 1}`,
        description: `Work Package ${i + 1}`,
        cost: Math.floor(Math.random() * 50000) + 1000,
        date: '2023-10-24',
        category: 'Labor'
    }));

    // Inject mock errors based on status to simulate the report
    const mockErrors: any[] = [];
    
    if (item.status === 'FAIL') {
        // Add critical errors
        mockErrors.push({
            rowId: 3,
            field: 'wbs_id',
            ruleId: 'NO_DUPLICATES',
            message: 'Duplicate WBS ID: 1.3',
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Renumber this WBS ID'
        });
        mockErrors.push({
            rowId: 12,
            field: 'cost',
            ruleId: 'TYPE_COST',
            message: 'Invalid cost format: "TBD"',
            severity: ErrorSeverity.CRITICAL,
            suggestedFix: 'Enter numeric value'
        });
    }

    if (item.status === 'WARN' || item.status === 'FAIL') {
        mockErrors.push({
            rowId: 8,
            field: 'cost',
            ruleId: 'ANOMALY_SPIKE',
            message: 'Cost outlier detected (45000)',
            severity: ErrorSeverity.WARNING,
            suggestedFix: 'Confirm high value'
        });
    }

    const mockSummary: ValidationSummary = {
        totalRows: 50,
        passedRows: 50 - mockErrors.length,
        failedRows: mockErrors.length,
        score: item.score,
        status: item.status,
        errors: mockErrors
    };

    setTimeout(() => {
        setData(mockRows);
        setSummary(mockSummary);
        setIsProcessing(false);
    }, 500);
  };

  // Render Content based on View
  const renderContent = () => {
    if (currentView === 'submissions') {
        return <SubmissionsView onViewReport={handleViewHistoricalReport} />;
    }
    
    if (currentView === 'settings') {
        return <RulesConfigView config={rulesConfig} onToggle={handleToggleRule} />;
    }

    // Default: Dashboard
    if (isProcessing) {
        return (
            <div className="flex flex-col items-center justify-center h-96 animate-fade-in">
                <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                <h3 className="text-lg font-semibold text-slate-700">Validating Data Structure...</h3>
                <p className="text-slate-500">Processing against {Object.values(rulesConfig).filter(Boolean).length} active rules</p>
            </div>
        );
    }

    if (data && summary) {
        return <Report summary={summary} data={data} onReset={handleReset} />;
    }

    return (
        <div className="animate-fade-in">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-800 mb-2">New Submission</h1>
                <p className="text-slate-500">
                    Upload your CADE-style cost data (CSV, Excel or JSON). The system will run automated checks locally.
                </p>
            </div>
             <Uploader onDataLoaded={handleDataLoaded} />
        </div>
    );
  };

  // Login Screen
  if (!vendor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
            <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center mx-auto mb-6 text-white shadow-lg">
                <ShieldCheck size={32} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Alchem DQ Portal</h1>
            <p className="text-slate-500 mb-8">Secure Contractor Submission Gateway</p>
            
            <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider text-left pl-1">Select Vendor Identity</p>
                {VENDORS.map(v => (
                    <button 
                        key={v.id}
                        onClick={() => handleLogin(v)}
                        className="w-full p-4 border border-slate-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-all flex items-center justify-between group"
                    >
                        <span className="font-semibold text-slate-700 group-hover:text-indigo-700">{v.name}</span>
                        <span className="text-xs px-2 py-1 bg-slate-100 text-slate-500 rounded group-hover:bg-white">Prototype</span>
                    </button>
                ))}
            </div>
        </div>
      </div>
    );
  }

  // Navigation Helper
  const NavItem = ({ view, icon: Icon, label }: { view: ViewState, icon: any, label: string }) => {
    const isActive = currentView === view;
    return (
        <button
            onClick={() => {
                setCurrentView(view);
                // Reset data state when navigating away from dashboard to prevent showing old report in dashboard view unintentionally, 
                // UNLESS we are navigating TO dashboard (handled by view logic).
                if (view !== 'dashboard' && data) {
                     // Optional: keep state alive or reset? 
                     // For this flow, let's keep it simple. If they click Dashboard, they see upload or current report.
                }
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                isActive 
                ? 'bg-indigo-600/20 text-indigo-300 font-medium' 
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
        >
            <Icon size={20} className={isActive ? 'text-indigo-400' : ''} />
            <span>{label}</span>
        </button>
    );
  };

  // Main Dashboard
  return (
    <div className="min-h-screen bg-slate-50 flex">
        {/* Sidebar */}
        <div className="w-64 bg-slate-900 text-slate-300 hidden md:flex flex-col shadow-2xl z-10">
            <div className="p-6">
                <div className="flex items-center gap-3 text-white font-bold text-lg mb-8">
                    <ShieldCheck className="text-indigo-400" />
                    <span>Alchem DQ</span>
                </div>
                <nav className="space-y-2">
                    <NavItem view="dashboard" icon={Home} label="Dashboard" />
                    <NavItem view="submissions" icon={FileSpreadsheet} label="Submissions" />
                    <NavItem view="settings" icon={Settings} label="Rules Config" />
                </nav>
            </div>
            <div className="mt-auto p-6 border-t border-slate-800">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold">
                        {vendor.logo}
                    </div>
                    <div>
                        <p className="text-white text-sm font-medium">{vendor.name}</p>
                        <p className="text-xs text-slate-500">Contractor</p>
                    </div>
                </div>
                <button 
                    onClick={() => setVendor(null)}
                    className="flex items-center gap-2 text-sm text-slate-500 hover:text-white transition-colors w-full"
                >
                    <LogOut size={16} /> Sign Out
                </button>
            </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
            {/* Mobile Header */}
            <header className="bg-white border-b border-slate-200 p-4 md:hidden flex justify-between items-center sticky top-0 z-20">
                 <div className="flex items-center gap-2 font-bold text-slate-800">
                    <ShieldCheck className="text-indigo-600" />
                    <span>Alchem DQ</span>
                </div>
                <button onClick={() => setVendor(null)} className="text-slate-500"><LogOut size={20} /></button>
            </header>

            {/* Content Area */}
            <main className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-5xl mx-auto">
                    {renderContent()}
                </div>
            </main>
        </div>
    </div>
  );
}

export default App;