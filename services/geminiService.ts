import { GoogleGenAI } from "@google/genai";
import { ValidationSummary, ValidationError } from "../types";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const generateFixStrategy = async (summary: ValidationSummary): Promise<string> => {
  const ai = getClient();
  if (!ai) return "API Key not configured. Please add your Gemini API Key to receive AI-powered fix strategies.";

  // Group errors by rule to summarize for the AI
  const errorGroups = summary.errors.reduce((acc, err) => {
    if (!acc[err.ruleId]) acc[err.ruleId] = 0;
    acc[err.ruleId]++;
    return acc;
  }, {} as Record<string, number>);

  const prompt = `
    You are a Data Quality Expert for the Department of Defense (CADE).
    A vendor has submitted a cost data file that failed validation.
    
    Data Summary:
    - Total Rows: ${summary.totalRows}
    - Score: ${summary.score}/100
    - Status: ${summary.status}
    
    Error Breakdown:
    ${Object.entries(errorGroups).map(([rule, count]) => `- ${rule}: ${count} occurrences`).join('\n')}

    Provide a concise, 3-bullet point strategy for the vendor to fix these issues so they can resubmit. 
    Focus on the root cause. Be professional and encouraging.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Could not generate advice.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Unable to contact the AI advisor at this time.";
  }
};