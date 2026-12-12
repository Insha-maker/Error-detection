import { useCallback, useState } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { VerdictPanel } from './components/VerdictPanel';
import type {
  DemoPresetId,
  ForensicApiResponse,
  ForensicScanResult,
  LoadedReceiptImage,
} from './types/forensic';
import { applyReplayAndContextGuardrails } from './utils/forensicGuardrail';
import { generatePresetReceiptImage } from './utils/receiptGenerator';

const ALLOWED_UPLOAD_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export default function App() {
  const [expectedAmount, setExpectedAmount] = useState('5,000');
  const [expectedRecipient, setExpectedRecipient] = useState('Ali Traders');

  const [loadedImage, setLoadedImage] = useState<LoadedReceiptImage | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [seenTransactionIds, setSeenTransactionIds] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ForensicScanResult | null>(null);
  const [rawApiResponse, setRawApiResponse] = useState<ForensicApiResponse | null>(
    null,
  );
  const [isReplayDetected, setIsReplayDetected] = useState(false);

  const handleSelectPreset = useCallback((presetId: DemoPresetId) => {
    setUploadError(null);
    setScanError(null);
    const generated = generatePresetReceiptImage(presetId);
    setLoadedImage({
      ...generated,
      presetId,
    });
  }, []);

  const handleUploadFile = useCallback((file: File) => {
    setUploadError(null);
    setScanError(null);

    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      setUploadError('Unsupported file format. Please select a PNG, JPG, or WEBP image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.split(',')[1] ?? '';
      if (!base64) {
        setUploadError('Could not read the selected image file.');
        return;
      }
      setLoadedImage({
        dataUrl,
        base64,
        mimeType: file.type,
        sourceName: file.name,
      });
    };
    reader.onerror = () => {
      setUploadError('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleResetReplayHistory = useCallback(() => {
    setSeenTransactionIds(new Set<string>());
  }, []);

  const handleRunScan = useCallback(async () => {
    if (!loadedImage) {
      return;
    }

    setIsScanning(true);
    setScanError(null);

    try {
      const response = await fetch('/api/forensic-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: loadedImage.base64,
          mimeType: loadedImage.mimeType,
          expectedAmount,
          expectedRecipient,
        }),
      });

      const payload = (await response.json()) as Partial<ForensicApiResponse> & {
        error?: string;
      };

      if (!response.ok || !payload.result || !payload.telemetry) {
        throw new Error(
          payload.error || `Forensic scan failed with status ${response.status}.`,
        );
      }

      const apiData: ForensicApiResponse = {
        result: payload.result,
        telemetry: payload.telemetry,
      };

      const evaluation = applyReplayAndContextGuardrails(
        apiData.result,
        seenTransactionIds,
        expectedAmount,
        expectedRecipient,
      );

      if (evaluation.normalizedTxnId && !evaluation.isReplay) {
        setSeenTransactionIds((prev) => {
          const next = new Set(prev);
          next.add(evaluation.normalizedTxnId!);
          return next;
        });
      }

      setRawApiResponse(apiData);
      setScanResult(evaluation.result);
      setIsReplayDetected(evaluation.isReplay);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to complete forensic verification.';
      setScanError(message);
    } finally {
      setIsScanning(false);
    }
  }, [expectedAmount, expectedRecipient, loadedImage, seenTransactionIds]);

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      <Header />
      <main className="mx-auto max-w-[1380px] px-6 py-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <InputPanel
              expectedAmount={expectedAmount}
              expectedRecipient={expectedRecipient}
              onExpectedAmountChange={setExpectedAmount}
              onExpectedRecipientChange={setExpectedRecipient}
              loadedImage={loadedImage}
              onSelectPreset={handleSelectPreset}
              onUploadFile={handleUploadFile}
              uploadError={uploadError}
              cachedTxnCount={seenTransactionIds.size}
              onResetReplayHistory={handleResetReplayHistory}
              onRunScan={handleRunScan}
              isScanning={isScanning}
            />
          </div>
          <div className="lg:col-span-6">
            <VerdictPanel
              scanResult={scanResult}
              rawApiResponse={rawApiResponse}
              isScanning={isScanning}
              scanError={scanError}
              isReplayDetected={isReplayDetected}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
