import LZString from 'lz-string';
import type { FeudBank, FeudQuestion } from '../types/feud';

// Keep each QR chunk between 450-550 characters for reliable camera scanning
const MAX_SINGLE_QR_PAYLOAD = 540;
const CHUNK_DATA_SIZE = 480;

function stripQuestions(questions: FeudQuestion[]): FeudQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    question: q.question,
    multiplier: q.multiplier,
    answers: [...q.answers]
      .sort((a, b) => b.points - a.points)
      .map((a) => ({
        id: a.id,
        text: a.text,
        points: a.points,
      })),
  }));
}

/**
 * Strip runtime state (`revealed`, `used`) before sharing to host phone.
 * Preserves `order`, `config`, `questions`, and `fastMoneyQuestions`.
 */
export function stripBankForShare(bank: FeudBank): FeudBank {
  return {
    config: { ...bank.config },
    questions: stripQuestions(bank.questions),
    order: [...bank.order],
    fastMoneyQuestions: bank.config.includeFastMoney
      ? stripQuestions(bank.fastMoneyQuestions)
      : [],
  };
}

export function compressBank(bank: FeudBank): string {
  const clean = stripBankForShare(bank);
  return LZString.compressToEncodedURIComponent(JSON.stringify(clean));
}

export function decompressBank(encoded: string): FeudBank | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded.trim());
    if (!json) return null;
    const parsed = JSON.parse(json) as FeudBank;
    if (!parsed || !Array.isArray(parsed.questions) || !parsed.config) {
      return null;
    }
    if (!Array.isArray(parsed.order) || parsed.order.length === 0) {
      parsed.order = parsed.questions.map((q) => q.id);
    }
    if (!Array.isArray(parsed.fastMoneyQuestions)) {
      parsed.fastMoneyQuestions = [];
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface QrShareResult {
  mode: 'single' | 'chunked';
  qrValues: string[];
  directUrl: string;
  compressedLength: number;
}

/**
 * Builds either a single direct `#host?bank=...` URL QR (when <= 540 chars) or
 * chunked QR strings (`FFCHUNK:<idx>:<total>:<slice>`) of ~480-500 chars each
 * that can be auto-cycled during scanning.
 */
export function buildQrSharePayload(bank: FeudBank, originUrl: string): QrShareResult {
  const compressed = compressBank(bank);
  const baseUrl = originUrl.split('?')[0].split('#')[0];
  const directUrl = `${baseUrl}#host?bank=${compressed}`;

  if (directUrl.length <= MAX_SINGLE_QR_PAYLOAD) {
    return {
      mode: 'single',
      qrValues: [directUrl],
      directUrl,
      compressedLength: compressed.length,
    };
  }

  const total = Math.ceil(compressed.length / CHUNK_DATA_SIZE);
  const qrValues: string[] = [];
  for (let i = 0; i < total; i++) {
    const slice = compressed.slice(i * CHUNK_DATA_SIZE, (i + 1) * CHUNK_DATA_SIZE);
    qrValues.push(`FFCHUNK:${i + 1}:${total}:${slice}`);
  }

  return {
    mode: 'chunked',
    qrValues,
    directUrl,
    compressedLength: compressed.length,
  };
}

export interface ParsedChunk {
  index: number; // 1-indexed
  total: number;
  data: string;
}

export function parseQrChunk(raw: string): ParsedChunk | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('FFCHUNK:')) return null;
  const parts = trimmed.split(':');
  if (parts.length < 4) return null;
  const index = Number(parts[1]);
  const total = Number(parts[2]);
  const data = parts.slice(3).join(':');
  if (!Number.isInteger(index) || !Number.isInteger(total) || index < 1 || index > total) {
    return null;
  }
  return { index, total, data };
}
