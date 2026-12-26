import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Pause,
  Play,
  QrCode,
  Smartphone,
} from 'lucide-react';
import type { FeudBank } from '../types/feud';
import { buildQrSharePayload } from '../utils/qr';

interface QrSharePanelProps {
  bank: FeudBank;
  compact?: boolean;
}

export function QrSharePanel({ bank, compact = false }: QrSharePanelProps) {
  const [chunkIndex, setChunkIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(false);
  const [cycleMs, setCycleMs] = useState(1800);
  const [hostLinkQrUrl, setHostLinkQrUrl] = useState('');
  const [chunkQrUrl, setChunkQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const baseUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.href : 'http://localhost:5173';
    return origin.split('?')[0].split('#')[0];
  }, []);

  const hostLinkUrl = `${baseUrl}#host`;

  const qrPayload = useMemo(() => {
    return buildQrSharePayload(bank, baseUrl);
  }, [bank, baseUrl]);

  const safeChunkIndex = Math.min(chunkIndex, Math.max(0, qrPayload.qrValues.length - 1));
  const currentChunkString = qrPayload.qrValues[safeChunkIndex] ?? '';

  // Auto-cycle through QR chunks when chunked mode and autoCycle are active
  useEffect(() => {
    if (qrPayload.mode !== 'chunked' || !autoCycle || qrPayload.qrValues.length <= 1) return;
    const id = window.setInterval(() => {
      setChunkIndex((prev) => (prev + 1) % qrPayload.qrValues.length);
    }, cycleMs);
    return () => window.clearInterval(id);
  }, [qrPayload.mode, qrPayload.qrValues.length, autoCycle, cycleMs]);

  // Generate QR 1: Open Host View link (#host)
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(hostLinkUrl, {
      width: compact ? 180 : 210,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b0c2a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setHostLinkQrUrl(url);
      })
      .catch(() => {
        if (active) setHostLinkQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [hostLinkUrl, compact]);

  // Generate QR 2: Question Bank Payload / Chunks
  useEffect(() => {
    let active = true;
    if (!currentChunkString) return;
    QRCode.toDataURL(currentChunkString, {
      width: compact ? 210 : 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b0c2a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setChunkQrUrl(url);
      })
      .catch(() => {
        if (active) setChunkQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [currentChunkString, compact]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(qrPayload.directUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="grid-2" style={{ gap: 16 }}>
        {/* QR 1: Open Host View (#host) */}
        <div
          style={{
            background: '#121324',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--gold)', marginBottom: 6 }}>
            <Smartphone size={16} />
            1. Open Host View (<code>#host</code>)
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
            Scan with phone camera to open the Host Reference page.
          </p>
          {hostLinkQrUrl && (
            <div style={{ background: '#fff', padding: 10, borderRadius: 12, marginBottom: 10 }}>
              <img
                src={hostLinkQrUrl}
                alt="Open Host View QR"
                style={{ display: 'block', width: compact ? 165 : 190, height: compact ? 165 : 190 }}
              />
            </div>
          )}
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => window.open(hostLinkUrl, '_blank')}
          >
            <ExternalLink size={14} /> Open <code>#host</code>
          </button>
        </div>

        {/* QR 2: Question Bank Chunks */}
        <div
          style={{
            background: '#121324',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--green)', marginBottom: 6 }}>
            <QrCode size={16} />
            2. Load Questions (Chunks)
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
            {qrPayload.mode === 'chunked'
              ? 'Inside #host, tap the QR icon to scan these auto-cycling chunks (450–550 chars).'
              : 'Scan to load the full question bank directly.'}
          </p>

          {chunkQrUrl && (
            <div style={{ background: '#fff', padding: 10, borderRadius: 12, marginBottom: 10 }}>
              <img
                src={chunkQrUrl}
                alt="Question Bank Chunk QR"
                style={{ display: 'block', width: compact ? 180 : 210, height: compact ? 180 : 210 }}
              />
            </div>
          )}

          {qrPayload.mode === 'chunked' && (
            <div style={{ display: 'grid', gap: 8, width: '100%', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setAutoCycle(false);
                    setChunkIndex((i) => (i - 1 + qrPayload.qrValues.length) % qrPayload.qrValues.length);
                  }}
                >
                  <ChevronLeft size={15} />
                </button>
                <span className="badge badge-gold">
                  {safeChunkIndex + 1} / {qrPayload.qrValues.length} ({currentChunkString.length} chars)
                </span>
                <button
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setAutoCycle(false);
                    setChunkIndex((i) => (i + 1) % qrPayload.qrValues.length);
                  }}
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <button
                  className={`btn btn-sm ${autoCycle ? 'btn-green' : 'btn-ghost'}`}
                  onClick={() => setAutoCycle((v) => !v)}
                >
                  {autoCycle ? <Pause size={13} /> : <Play size={13} />}
                  {autoCycle ? 'Auto-Cycling' : 'Paused'}
                </button>
                <select
                  value={cycleMs}
                  onChange={(e) => setCycleMs(Number(e.target.value))}
                  style={{ padding: '4px 6px', fontSize: '0.8rem' }}
                  aria-label="Auto-cycle speed"
                >
                  <option value={1200}>1.2s</option>
                  <option value={1800}>1.8s</option>
                  <option value={2800}>2.8s</option>
                </select>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="btn btn-sm btn-ghost" onClick={handleCopyLink}>
              <Copy size={13} />
              {copied ? 'Copied!' : 'Copy Full #host URL'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
