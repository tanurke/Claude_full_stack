import React, { useState, useEffect } from 'react';
import Uploader from './components/Uploader';
import Report from './components/Report';
import SubmissionsView from './components/SubmissionsView';
import RulesConfigView from './components/RulesConfig';
import { runValidation, AVAILABLE_RULES } from './services/validationEngine';
import { CostRow, ValidationSummary, RuleConfig, SubmissionHistoryItem, ErrorSeverity } from './types';
import { ShieldCheck, LogOut, FileSpreadsheet, Home, Settings, Menu, X } from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import { supabase } from './services/supabase';
import type { TenantRow } from './contexts/AuthContext';

type ViewState = 'dashboard' | 'submissions' | 'settings';

const defaultRulesConfig: RuleConfig = AVAILABLE_RULES.reduce(
  (acc, rule) => ({ ...acc, [rule.id]: true }),
  {} as RuleConfig
);

function App() {
  const { vendor, tenant, session, loading: authLoading, signIn, signUp, signOut } = useAuth();
  const [data, setData] = useState<CostRow[] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentView, setCurrentView] = useState<ViewState>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rulesConfig, setRulesConfig] = useState<RuleConfig>(defaultRulesConfig);

  // Auth UI state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authTenantId, setAuthTenantId] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [tenantsList, setTenantsList] = useState<TenantRow[]>([]);
  const [signingOut, setSigningOut] = useState(false);

  // Load tenants for signup dropdown
  useEffect(() => {
    if (authMode !== 'signup') return;
    supabase.from('tenants').select('id, name, logo').then(({ data: list }) => {
      setTenantsList(list ?? []);
      if (list?.length && !authTenantId) setAuthTenantId(list[0].id);
    });
  }, [authMode]);

  // Load rule config from Supabase when tenant is set
  useEffect(() => {
    if (!tenant?.id) return;
    supabase
      .from('rule_config')
      .select('rule_id, enabled')
      .eq('tenant_id', tenant.id)
      .then(({ data: rows }) => {
        if (!rows?.length) {
          setRulesConfig(defaultRulesConfig);
          return;
        }
        const next: RuleConfig = { ...defaultRulesConfig };
        rows.forEach((r: { rule_id: string; enabled: boolean }) => {
          next[r.rule_id] = r.enabled;
        });
        setRulesConfig(next);
      });
  }, [tenant?.id]);

  const handleToggleRule = async (ruleId: string) => {
    if (!tenant?.id) return;
    const nextEnabled = !rulesConfig[ruleId];
    setRulesConfig(prev => ({ ...prev, [ruleId]: nextEnabled }));
    await supabase.from('rule_config').upsert(
      { tenant_id: tenant.id, rule_id: ruleId, enabled: nextEnabled },
      { onConflict: 'tenant_id,rule_id' }
    );
  };

  const handleDataLoaded = (rows: CostRow[], name: string) => {
    setIsProcessing(true);
    setFileName(name);
    setData(rows);

    setTimeout(async () => {
      const results = runValidation(rows, rulesConfig);
      setSummary(results);
      setIsProcessing(false);

      if (tenant?.id) {
        const { error: insertError } = await supabase.from('submissions').insert({
          tenant_id: tenant.id,
          filename: name,
          status: results.status,
          score: results.score,
          summary_json: results,
          rows_json: rows,
        });
        if (insertError) {
          console.error('Failed to save submission:', insertError);
        }
      }
    }, 800);
  };

  const handleReset = () => {
    setData(null);
    setSummary(null);
    setFileName(null);
  };

  const handleViewHistoricalReport = async (item: SubmissionHistoryItem) => {
    setCurrentView('dashboard');
    setFileName(item.filename);
    const id = typeof item.id === 'string' ? item.id : null;

    if (id && tenant?.id) {
      const { data: sub } = await supabase
        .from('submissions')
        .select('summary_json, rows_json')
        .eq('id', id)
        .eq('tenant_id', tenant.id)
        .single();

      if (sub?.summary_json && sub?.rows_json) {
        setSummary(sub.summary_json as ValidationSummary);
        setData(sub.rows_json as CostRow[]);
        return;
      }
    }

    // Fallback: mock data when no stored report
    setIsProcessing(true);
    const mockRows: CostRow[] = Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      wbs_id: `1.${i + 1}`,
      description: `Work Package ${i + 1}`,
      cost: Math.floor(Math.random() * 50000) + 1000,
      date: '2023-10-24',
      category: 'Labor',
    }));

    const mockErrors: any[] = [];
    if (item.status === 'FAIL') {
      mockErrors.push({
        rowId: 3,
        field: 'wbs_id',
        ruleId: 'NO_DUPLICATES',
        message: 'Duplicate WBS ID: 1.3',
        severity: ErrorSeverity.CRITICAL,
        suggestedFix: 'Renumber this WBS ID',
      });
      mockErrors.push({
        rowId: 12,
        field: 'cost',
        ruleId: 'TYPE_COST',
        message: 'Invalid cost format: "TBD"',
        severity: ErrorSeverity.CRITICAL,
        suggestedFix: 'Enter numeric value',
      });
    }
    if (item.status === 'WARN' || item.status === 'FAIL') {
      mockErrors.push({
        rowId: 8,
        field: 'cost',
        ruleId: 'ANOMALY_SPIKE',
        message: 'Cost outlier detected (45000)',
        severity: ErrorSeverity.WARNING,
        suggestedFix: 'Confirm high value',
      });
    }

    const mockSummary: ValidationSummary = {
      totalRows: 50,
      passedRows: 50 - mockErrors.length,
      failedRows: mockErrors.length,
      score: item.score,
      status: item.status,
      errors: mockErrors,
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
        return <SubmissionsView onViewReport={handleViewHistoricalReport} vendorName={vendor?.name ?? ''} />;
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

  // Auth loading
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  // Sign In / Sign Up screen (based on session, not vendor)
  if (!session) {
    const handleAuthSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      setAuthSubmitting(true);
      try {
        if (authMode === 'signin') {
          const { error } = await signIn(authEmail, authPassword);
          setAuthError(error?.message ?? null);
        } else {
          const { error } = await signUp(authEmail, authPassword, authDisplayName, authTenantId);
          setAuthError(error?.message ?? null);
        }
      } catch (err: any) {
        setAuthError(err?.message ?? 'Unexpected error during authentication');
      } finally {
        setAuthSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full">
          <div className="w-16 h-16 bg-indigo-600 rounded-xl flex items-center justify-center mx-auto mb-6 text-white shadow-lg">
            <ShieldCheck size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2 text-center">Alchem DQ Portal</h1>
          <p className="text-slate-500 mb-6 text-center">Secure Contractor Submission Gateway</p>

          <div className="flex gap-2 mb-6">
            <button
              type="button"
              onClick={() => { setAuthMode('signin'); setAuthError(null); }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium ${authMode === 'signin' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('signup'); setAuthError(null); }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium ${authMode === 'signup' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
                className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
            {authMode === 'signup' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Display name</label>
                  <input
                    type="text"
                    value={authDisplayName}
                    onChange={(e) => setAuthDisplayName(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Organization</label>
                  <select
                    value={authTenantId}
                    onChange={(e) => setAuthTenantId(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    {tenantsList.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            {authError && (
              <p className="text-sm text-red-600">{authError}</p>
            )}
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {authSubmitting ? 'Please wait...' : authMode === 'signin' ? 'Sign In' : 'Sign Up'}
            </button>
          </form>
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
        <div className="w-64 bg-slate-900 text-slate-300 hidden sm:flex flex-col shadow-2xl z-10">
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
                        {(vendor?.logo ?? 'U').slice(0, 3)}
                    </div>
                    <div>
                        <p className="text-white text-sm font-medium">{vendor?.name ?? 'User'}</p>
                        <p className="text-xs text-slate-500">Contractor</p>
                    </div>
                </div>
                <button 
                    onClick={async () => {
                      if (signingOut) return;
                      setSigningOut(true);
                      await signOut();
                      setSigningOut(false);
                    }}
                    disabled={signingOut}
                    className="flex items-center gap-2 text-sm text-slate-500 hover:text-white transition-colors w-full disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <LogOut size={16} /> {signingOut ? 'Signing out...' : 'Sign Out'}
                </button>
            </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
            {/* Mobile Header + Menu */}
            <header className="bg-white border-b border-slate-200 p-4 sm:hidden flex justify-between items-center sticky top-0 z-20">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                    <ShieldCheck className="text-indigo-600" />
                    <span>Alchem DQ</span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                    <button 
                      onClick={async () => {
                        if (signingOut) return;
                        setSigningOut(true);
                        await signOut();
                        setSigningOut(false);
                      }}
                      disabled={signingOut}
                      className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg disabled:opacity-50"
                      aria-label="Sign out"
                    >
                      <LogOut size={20} />
                    </button>
                </div>
            </header>
            {/* Mobile nav dropdown */}
            {mobileMenuOpen && (
                <div className="sm:hidden absolute top-[57px] left-0 right-0 bg-white border-b border-slate-200 shadow-lg z-20 py-3 px-4">
                    <nav className="space-y-1">
                        <button
                            onClick={() => { setCurrentView('dashboard'); setMobileMenuOpen(false); }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left ${currentView === 'dashboard' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                        >
                            <Home size={20} /> Dashboard
                        </button>
                        <button
                            onClick={() => { setCurrentView('submissions'); setMobileMenuOpen(false); }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left ${currentView === 'submissions' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                        >
                            <FileSpreadsheet size={20} /> Submissions
                        </button>
                        <button
                            onClick={() => { setCurrentView('settings'); setMobileMenuOpen(false); }}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left ${currentView === 'settings' ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                        >
                            <Settings size={20} /> Rules Config
                        </button>
                    </nav>
                </div>
            )}

            {/* Content Area */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-8">
                <div className="max-w-5xl mx-auto">
                    {renderContent()}
                </div>
            </main>
        </div>
    </div>
  );
}

export default App;