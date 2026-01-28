import React from 'react';
import { AVAILABLE_RULES } from '../services/validationEngine';
import { RuleConfig } from '../types';
import { Shield, ToggleLeft, ToggleRight } from 'lucide-react';

interface RulesConfigProps {
  config: RuleConfig;
  onToggle: (ruleId: string) => void;
}

const RulesConfig: React.FC<RulesConfigProps> = ({ config, onToggle }) => {
  return (
    <div className="animate-fade-in max-w-3xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-800">Validation Rules Configuration</h2>
        <p className="text-slate-500">Enable or disable specific data quality checks for your submissions.</p>
      </div>

      <div className="space-y-4">
        {AVAILABLE_RULES.map((rule) => {
          const isEnabled = config[rule.id] !== false; // Default true if undefined
          return (
            <div 
              key={rule.id} 
              className={`p-6 bg-white border rounded-xl shadow-sm transition-all flex items-start justify-between gap-4 ${isEnabled ? 'border-slate-200' : 'border-slate-100 bg-slate-50'}`}
            >
              <div className="flex gap-4">
                <div className={`mt-1 p-2 rounded-lg ${isEnabled ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-400'}`}>
                    <Shield size={20} />
                </div>
                <div>
                    <h3 className={`text-lg font-semibold ${isEnabled ? 'text-slate-800' : 'text-slate-500'}`}>{rule.name}</h3>
                    <p className="text-slate-500 text-sm mt-1">{rule.description}</p>
                </div>
              </div>

              <button 
                onClick={() => onToggle(rule.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    isEnabled 
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700' 
                    : 'bg-slate-200 text-slate-500 hover:bg-slate-300'
                }`}
              >
                {isEnabled ? (
                    <>
                        <span>Enabled</span>
                        <ToggleRight size={20} />
                    </>
                ) : (
                    <>
                        <span>Disabled</span>
                        <ToggleLeft size={20} />
                    </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RulesConfig;