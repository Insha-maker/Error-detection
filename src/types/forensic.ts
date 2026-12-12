export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type DemoPresetId = 'genuine' | 'edited_amount' | 'clock_trap';

export interface ExtractedReceiptFields {
  amount: string;
  currency: string;
  recipient: string;
  transaction_id: string;
  status: string;
  receipt_time: string;
  status_bar_time: string;
}

export interface ForensicScanResult {
  risk_level: RiskLevel;
  risk_score: number;
  extracted: ExtractedReceiptFields;
  red_flags: string[];
  action_advice: string;
}

export interface ForensicApiResponse {
  result: ForensicScanResult;
  telemetry: {
    model: string;
    durationMs: number;
    timestamp: string;
  };
}

export interface LoadedReceiptImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  sourceName: string;
  presetId?: DemoPresetId;
}
