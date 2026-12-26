import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Filter,
  QrCode,
  RotateCcw,
  Search,
  SkipForward,
  X,
  Zap,
} from 'lucide-react';
import type { FeudBank, PhoneProgress } from '../types/feud';
import { decompressBank, parseQrChunk } from '../utils/qr';
import {
  getOrderedQuestions,
  loadBank,
  loadPhoneBankCache,
  loadPhoneProgress,
  resetPhoneProgress,
  savePhoneBankCache,
  savePhoneProgress,
} from '../utils/storage';

function resolveInitialHostBank(): { bank: FeudBank; source: 'url' | 'cache' | 'local' } {
  if (typeof window !== 'undefined') {
    const combinedSearch = `${window.location.hash} ${window.location.search}`;
    const match = combinedSearch.match(/bank=([^&\s]+)/);
    if (match?.[1]) {
      const decoded = decompressBank(match[1]);
      if (decoded) {
        savePhoneBankCache(decoded);
        return { bank: decoded, source: 'url' };
      }
    }
  }
  const cached = loadPhoneBankCache();
  if (cached) return { bank: cached, source: 'cache' };
  return { bank: loadBank(), source: 'local' };
}

export function PhonePage({ onBackToSetup }: { onBackToSetup?: () => void }) {
  const initial = useMemo(() => resolveInitialHostBank(), []);
  const [bank, setBank] = useState<FeudBank>(initial.bank);
  const [bankSource, setBankSource] = useState<'url' | 'cache' | 'local'>(initial.source);
  const [progress, setProgress] = useState<PhoneProgress>(() => loadPhoneProgress());
  const [section, setSection] = useState<'main' | 'fast-money'>('main');
  const [onlyUndone, setOnlyUndone] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // QR Scanner / Chunk Collector state
  const [showScanner, setShowScanner] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [chunkInputs, setChunkInputs] = useState<Record<number, string>>({});
  const [chunkTotal, setChunkTotal] = useState<number | null>(null);
  const [scanMessage, setScanMessage] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const orderedMain = useMemo(() => getOrderedQuestions(bank), [bank]);
  const activeList = section === 'main' ? orderedMain : bank.fastMoneyQuestions;

  const filteredList = useMemo(() => {
    return activeList.filter((q) => {
      if (onlyUndone && progress.doneQuestionIds.includes(q.id)) return false;
      if (searchQuery.trim()) {
        const needle = searchQuery.toLowerCase();
        const inQuestion = q.question.toLowerCase().includes(needle);
        const inAnswers = q.answers.some((a) => a.text.toLowerCase().includes(needle));
        if (!inQuestion && !inAnswers) return false;
      }
      return true;
    });
  }, [activeList, onlyUndone, progress.doneQuestionIds, searchQuery]);

  const safeIndex = Math.min(
    Math.max(0, progress.currentIndex),
    Math.max(0, activeList.length - 1)
  );
  const currentQuestion = activeList[safeIndex] ?? null;

  const updateProgress = (next: PhoneProgress) => {
    setProgress(next);
    savePhoneProgress(next);
  };

  const setIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(activeList.length - 1, idx));
    updateProgress({ ...progress, currentIndex: clamped });
  };

  const toggleQuestionDone = (qId: string) => {
    const exists = progress.doneQuestionIds.includes(qId);
    const nextDone = exists
      ? progress.doneQuestionIds.filter((id) => id !== qId)
      : [...progress.doneQuestionIds, qId];
    updateProgress({ ...progress, doneQuestionIds: nextDone });
  };

  const toggleAnswerMarked = (qId: string, ansId: string) => {
    const currentMarked = progress.markedAnswerIdsByQuestion[qId] ?? [];
    const exists = currentMarked.includes(ansId);
    const nextMarked = exists
      ? currentMarked.filter((id) => id !== ansId)
      : [...currentMarked, ansId];
    updateProgress({
      ...progress,
      markedAnswerIdsByQuestion: {
        ...progress.markedAnswerIdsByQuestion,
        [qId]: nextMarked,
      },
    });
  };

  const markAllAnswersForQuestion = (qId: string, answerIds: string[]) => {
    updateProgress({
      ...progress,
      markedAnswerIdsByQuestion: {
        ...progress.markedAnswerIdsByQuestion,
        [qId]: answerIds,
      },
    });
  };

  const handleResetProgress = () => {
    if (confirm('Reset all question & answer marks on this phone? This does not affect the projector game.')) {
      setProgress(resetPhoneProgress());
    }
  };

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleScannedPayload = useCallback(
    (raw: string) => {
      const match = raw.match(/bank=([^&\s]+)/);
      if (match?.[1]) {
        const decoded = decompressBank(match[1]);
        if (decoded) {
          savePhoneBankCache(decoded);
          setBank(decoded);
          setBankSource('url');
          setShowScanner(false);
          stopCamera();
          setScanMessage('Loaded question bank!');
          return;
        }
      }

      const parsed = parseQrChunk(raw);
      if (!parsed) return;

      setChunkInputs((prev) => {
        if (prev[parsed.index] === parsed.data) return prev;
        const nextMap = { ...prev, [parsed.index]: parsed.data };
        setChunkTotal(parsed.total);

        if (Object.keys(nextMap).length === parsed.total) {
          let combined = '';
          for (let i = 1; i <= parsed.total; i++) {
            if (!nextMap[i]) return nextMap;
            combined += nextMap[i];
          }
          const decoded = decompressBank(combined);
          if (decoded) {
            savePhoneBankCache(decoded);
            setBank(decoded);
            setBankSource('url');
            setShowScanner(false);
            stopCamera();
            setChunkTotal(null);
            setScanMessage('All chunks scanned and bank loaded!');
            return {};
          } else {
            setScanMessage('All chunks received, but failed to decompress bank.');
          }
        }
        return nextMap;
      });
    },
    [stopCamera]
  );

  const startCameraScan = async () => {
    setScanMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanMessage('Camera access requires HTTPS (or localhost). Paste QR chunks below.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setScanMessage('Could not access camera. Check permissions or paste QR chunks below.');
    }
  };

  // Attach MediaStream to <video> after React mounts it, and run QR decode loop
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;

    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});

    let cancelled = false;
    let rafId = 0;
    let lastScanTime = 0;

    const Detector = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
        };
      }
    ).BarcodeDetector;

    const nativeDetector = Detector ? new Detector({ formats: ['qr_code'] }) : null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = async (now: number) => {
      if (cancelled) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && now - lastScanTime >= 120) {
        lastScanTime = now;
        let found = false;
        if (nativeDetector) {
          try {
            const codes = await nativeDetector.detect(video);
            for (const c of codes) {
              if (c.rawValue) {
                handleScannedPayload(c.rawValue);
                found = true;
              }
            }
          } catch {
            // fall through to jsQR
          }
        }
        if (!found && ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
            inversionAttempts: 'dontInvert',
          });
          if (decoded?.data) {
            handleScannedPayload(decoded.data);
          }
        }
      }
      if (!cancelled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [cameraActive, handleScannedPayload]);

  const doneCount = orderedMain.filter((q) => progress.doneQuestionIds.includes(q.id)).length;
  const currentMarkedIds = currentQuestion
    ? progress.markedAnswerIdsByQuestion[currentQuestion.id] ?? []
    : [];
  const currentAnswers = currentQuestion
    ? [...currentQuestion.answers].sort((a, b) => b.points - a.points)
    : [];

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '14px 14px 48px', width: '100%' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: '1.15rem', color: 'var(--gold)' }}>
            HOST MODE (`#host`)
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Read-only reference &amp; personal checklist · Game runs on `#public`
            {bankSource === 'url' ? ' · Loaded from QR' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className={`btn btn-sm ${showScanner ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => {
              if (showScanner) stopCamera();
              setShowScanner((v) => !v);
            }}
            title="Scan QR Chunks"
          >
            <QrCode size={15} />
          </button>
          <button className="btn btn-sm btn-ghost" onClick={handleResetProgress} title="Reset Progress">
            <RotateCcw size={15} />
          </button>
          {onBackToSetup && (
            <button className="btn btn-sm btn-ghost" onClick={onBackToSetup}>
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Camera QR Scanner & Chunk Collector */}
      {showScanner && (
        <div className="card" style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <strong style={{ color: 'var(--gold)' }}>Scan Auto-Cycling QR Chunks</strong>
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                stopCamera();
                setShowScanner(false);
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {!cameraActive ? (
              <button className="btn btn-sm btn-green" onClick={startCameraScan}>
                <Camera size={14} /> Start Camera Scanner
              </button>
            ) : (
              <button className="btn btn-sm btn-red" onClick={stopCamera}>
                Stop Camera
              </button>
            )}
          </div>

          {cameraActive && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', borderRadius: 10, marginBottom: 10, background: '#000', maxHeight: 260, objectFit: 'cover' }}
            />
          )}

          {chunkTotal && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--gold)', fontWeight: 700, marginBottom: 4 }}>
                Scanned {Object.keys(chunkInputs).length} of {chunkTotal} chunks
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {Array.from({ length: chunkTotal }).map((_, i) => {
                  const has = Boolean(chunkInputs[i + 1]);
                  return (
                    <span
                      key={i}
                      className={`badge ${has ? 'badge-green' : 'badge-muted'}`}
                    >
                      #{i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            rows={2}
            placeholder="Or paste FFCHUNK:... / #host?bank=... URL here"
            style={{ width: '100%', marginBottom: 6 }}
            onChange={(e) => {
              if (e.target.value.trim()) handleScannedPayload(e.target.value);
            }}
          />
          {scanMessage && <div style={{ fontSize: '0.82rem', color: '#fde68a' }}>{scanMessage}</div>}
        </div>
      )}

      {/* Progress Summary */}
      <div className="card" style={{ padding: '12px 14px', marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', flexWrap: 'wrap', gap: 6 }}>
          <span>
            Questions: <strong>{doneCount}/{orderedMain.length}</strong> done
          </span>
          {currentQuestion && (
            <span style={{ color: 'var(--text-muted)' }}>
              {section === 'main' ? `Q${safeIndex + 1}` : `FM ${safeIndex + 1}`} ({currentMarkedIds.length}/{currentAnswers.length} answers marked)
            </span>
          )}
        </div>
      </div>

      {/* Section Switcher (Main vs Fast Money) */}
      {bank.config.includeFastMoney && bank.fastMoneyQuestions.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button
            className={`btn btn-sm ${section === 'main' ? 'btn-gold' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSection('main');
              setIndex(0);
            }}
          >
            Main Questions ({orderedMain.length})
          </button>
          <button
            className={`btn btn-sm ${section === 'fast-money' ? 'btn-green' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => {
              setSection('fast-money');
              setIndex(0);
            }}
          >
            <Zap size={14} /> Fast Money ({bank.fastMoneyQuestions.length})
          </button>
        </div>
      )}

      {/* Current Question Card */}
      {currentQuestion ? (
        <div className={`card ${section === 'fast-money' ? 'fm-card' : ''}`} style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span className={`badge ${section === 'fast-money' ? 'badge-green' : 'badge-gold'}`}>
                {section === 'fast-money'
                  ? `FAST MONEY ${safeIndex + 1} OF ${activeList.length}`
                  : `Q${safeIndex + 1} OF ${activeList.length}`}
              </span>
              {section === 'main' && (
                <span className="badge badge-muted">{currentQuestion.multiplier}x</span>
              )}
            </div>

            <button
              className={`btn btn-sm ${progress.doneQuestionIds.includes(currentQuestion.id) ? 'btn-green' : 'btn-ghost'}`}
              onClick={() => toggleQuestionDone(currentQuestion.id)}
            >
              <Check size={14} />
              {progress.doneQuestionIds.includes(currentQuestion.id) ? 'Done' : 'Mark Done'}
            </button>
          </div>

          <div style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.35, marginBottom: 14 }}>
            {currentQuestion.question}
          </div>

          {/* Ranked Answers List */}
          <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
            {currentAnswers.map((ans, idx) => {
              const marked = currentMarkedIds.includes(ans.id);
              return (
                <button
                  key={ans.id}
                  onClick={() => toggleAnswerMarked(currentQuestion.id, ans.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: marked ? 'rgba(34, 197, 94, 0.16)' : '#121324',
                    border: `1px solid ${marked ? 'rgba(34, 197, 94, 0.55)' : 'var(--border)'}`,
                    color: 'var(--text)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 800, width: 24 }}>
                      #{idx + 1}
                    </span>
                    <span style={{ fontWeight: 700, textDecoration: marked ? 'line-through' : 'none', opacity: marked ? 0.75 : 1 }}>
                      {ans.text}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'var(--gold)', fontWeight: 900, fontSize: '1.05rem' }}>
                      {ans.points}
                    </span>
                    {marked && <Check size={16} color="var(--green)" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-sm btn-ghost"
              onClick={() =>
                markAllAnswersForQuestion(
                  currentQuestion.id,
                  currentAnswers.map((a) => a.id)
                )
              }
            >
              <CheckCheck size={14} />
              Mark All Answers
            </button>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn btn-sm btn-ghost"
                disabled={safeIndex === 0}
                onClick={() => setIndex(safeIndex - 1)}
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <button
                className="btn btn-sm btn-ghost"
                disabled={safeIndex >= activeList.length - 1}
                onClick={() => setIndex(safeIndex + 1)}
                title="Advance without marking done"
              >
                <SkipForward size={14} /> Skip
              </button>
              <button
                className="btn btn-sm btn-gold"
                disabled={safeIndex >= activeList.length - 1}
                onClick={() => setIndex(safeIndex + 1)}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">No questions available.</div>
      )}

      {/* Jump-to-Question Picker + Done Filter */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <strong style={{ fontSize: '0.95rem', color: 'var(--gold)' }}>Jump to Question</strong>
          <button
            className={`btn btn-sm ${onlyUndone ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setOnlyUndone((v) => !v)}
          >
            <Filter size={13} />
            {onlyUndone ? 'Showing Undone' : 'Show Undone Only'}
          </button>
        </div>

        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text-muted)' }} />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions or answers..."
            style={{ width: '100%', paddingLeft: 32 }}
          />
        </div>

        <div style={{ display: 'grid', gap: 6, maxHeight: 280, overflowY: 'auto' }}>
          {filteredList.map((q) => {
            const realIdx = activeList.findIndex((item) => item.id === q.id);
            const isDone = progress.doneQuestionIds.includes(q.id);
            const isSelected = realIdx === safeIndex;
            return (
              <button
                key={q.id}
                onClick={() => setIndex(realIdx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: isSelected ? 'rgba(255,215,0,0.16)' : '#121324',
                  border: `1px solid ${isSelected ? 'var(--gold)' : 'var(--border)'}`,
                  color: 'var(--text)',
                  textAlign: 'left',
                  fontSize: '0.88rem',
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <strong>{section === 'main' ? `Q${realIdx + 1}` : `FM${realIdx + 1}`}:</strong> {q.question}
                </span>
                {isDone && <Check size={15} color="var(--green)" style={{ flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
