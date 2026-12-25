import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { createDefaultBank, validateBank } from '../data/defaultBank';
import type { FeudBank, FeudQuestion } from '../types/feud';
import { getOrderedQuestions } from '../utils/storage';

interface EditorPageProps {
  bank: FeudBank;
  onUpdateBank: (next: FeudBank) => void;
}

export function EditorPage({ bank, onUpdateBank }: EditorPageProps) {
  const [tab, setTab] = useState<'main' | 'fast-money'>('main');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const orderedMain = getOrderedQuestions(bank);
  const validation = validateBank(bank);

  const activeList = tab === 'main' ? orderedMain : bank.fastMoneyQuestions;

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const updateQuestionsList = (nextList: FeudQuestion[], nextOrder?: string[]) => {
    if (tab === 'main') {
      onUpdateBank({
        ...bank,
        questions: nextList,
        order: nextOrder ?? nextList.map((q) => q.id),
      });
    } else {
      onUpdateBank({
        ...bank,
        fastMoneyQuestions: nextList,
      });
    }
  };

  const handleAddQuestion = () => {
    const id = `${tab === 'main' ? 'q' : 'fm'}-${Date.now()}`;
    const newQ: FeudQuestion = {
      id,
      question: 'New survey question...',
      multiplier: 1,
      answers: Array.from({ length: 4 }).map((_, i) => ({
        id: `${id}-a${i + 1}`,
        text: `Answer ${i + 1}`,
        points: Math.max(5, (4 - i) * 10),
      })),
    };
    const next = [...activeList, newQ];
    updateQuestionsList(next, tab === 'main' ? next.map((q) => q.id) : undefined);
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleDeleteQuestion = (id: string) => {
    const next = activeList.filter((q) => q.id !== id);
    updateQuestionsList(next, tab === 'main' ? next.map((q) => q.id) : undefined);
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= activeList.length) return;
    const copy = [...activeList];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateQuestionsList(copy, tab === 'main' ? copy.map((q) => q.id) : undefined);
  };

  const handleRandomizeOrder = () => {
    if (tab !== 'main') return;
    const ids = [...orderedMain.map((q) => q.id)];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    onUpdateBank({ ...bank, order: ids });
  };

  const handleUpdateQuestion = (id: string, patch: Partial<FeudQuestion>) => {
    const next = activeList.map((q) => (q.id === id ? { ...q, ...patch } : q));
    updateQuestionsList(next, tab === 'main' ? bank.order : undefined);
  };

  const handleSortAnswers = (qId: string) => {
    const q = activeList.find((item) => item.id === qId);
    if (!q) return;
    const sorted = [...q.answers].sort((a, b) => b.points - a.points);
    handleUpdateQuestion(qId, { answers: sorted });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(bank, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'family-feud-bank.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FeudBank;
        if (parsed && Array.isArray(parsed.questions) && parsed.config) {
          onUpdateBank({
            ...parsed,
            order:
              Array.isArray(parsed.order) && parsed.order.length > 0
                ? parsed.order
                : parsed.questions.map((q) => q.id),
          });
        }
      } catch {
        alert('Invalid JSON question bank file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.85rem', color: 'var(--gold)' }}>Question Bank Editor</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
            Click a question&apos;s Answers toggle to view or edit its ranked answers and points (minimum 3 per question).
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={handleImport}
          />
          <button className="btn btn-sm btn-ghost" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} />
            Import JSON
          </button>
          <button className="btn btn-sm btn-ghost" onClick={handleExport}>
            <Download size={14} />
            Export JSON
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => {
              if (confirm('Reset question bank to a random set of 7 SFW questions?')) {
                onUpdateBank(createDefaultBank());
              }
            }}
          >
            <RotateCcw size={14} />
            Reset Defaults
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`btn ${tab === 'main' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setTab('main')}
          >
            Main Questions ({orderedMain.length})
          </button>
          <button
            className={`btn ${tab === 'fast-money' ? 'btn-green' : 'btn-ghost'}`}
            onClick={() => setTab('fast-money')}
          >
            Fast Money ({bank.fastMoneyQuestions.length}/5)
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {tab === 'main' && (
            <button className="btn btn-sm btn-ghost" onClick={handleRandomizeOrder}>
              <Shuffle size={14} />
              Randomize Order
            </button>
          )}
          <button className="btn btn-sm btn-gold" onClick={handleAddQuestion}>
            <Plus size={14} />
            Add Question
          </button>
        </div>
      </div>

      {!validation.valid && (
        <div className="card" style={{ borderColor: 'var(--red)', padding: '12px 16px', marginBottom: 16 }}>
          <strong style={{ color: '#f87171' }}>Validation Warnings:</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.88rem', color: '#fecaca' }}>
            {validation.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {activeList.map((q, qIdx) => {
        const isExpanded = Boolean(expandedIds[q.id]);
        return (
          <div key={q.id} className={`card ${tab === 'fast-money' ? 'fm-card' : ''}`} style={{ padding: '14px 18px', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => toggleExpanded(q.id)}
                aria-expanded={isExpanded}
                title={isExpanded ? 'Collapse answers' : 'Expand answers'}
              >
                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                Answers ({q.answers.length})
              </button>
              <span className={`badge ${tab === 'fast-money' ? 'badge-green' : 'badge-gold'}`}>
                {tab === 'fast-money' ? `FM #${qIdx + 1}` : `Q${qIdx + 1}`}
              </span>
              <input
                value={q.question}
                onChange={(e) => handleUpdateQuestion(q.id, { question: e.target.value })}
                style={{ flex: 1, minWidth: 220, fontWeight: 600 }}
                placeholder="Enter survey question..."
              />
              {tab === 'main' && (
                <select
                  value={q.multiplier}
                  onChange={(e) =>
                    handleUpdateQuestion(q.id, {
                      multiplier: Number(e.target.value) as 1 | 2 | 3,
                    })
                  }
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                  <option value={3}>3x</option>
                </select>
              )}
              <button
                className="btn btn-sm btn-ghost"
                disabled={qIdx === 0}
                onClick={() => handleMoveQuestion(qIdx, -1)}
                title="Move up"
              >
                <ArrowUp size={14} />
              </button>
              <button
                className="btn btn-sm btn-ghost"
                disabled={qIdx === activeList.length - 1}
                onClick={() => handleMoveQuestion(qIdx, 1)}
                title="Move down"
              >
                <ArrowDown size={14} />
              </button>
              <button
                className="btn btn-sm btn-red"
                onClick={() => handleDeleteQuestion(q.id)}
                title="Delete question"
              >
                <Trash2 size={14} />
              </button>
            </div>

            {isExpanded && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'grid', gap: 8 }}>
                  {q.answers.map((ans, aIdx) => (
                    <div key={ans.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 26, textAlign: 'center', color: 'var(--text-muted)', fontWeight: 700 }}>
                        #{aIdx + 1}
                      </span>
                      <input
                        value={ans.text}
                        onChange={(e) => {
                          const nextAns = q.answers.map((a) =>
                            a.id === ans.id ? { ...a, text: e.target.value } : a
                          );
                          handleUpdateQuestion(q.id, { answers: nextAns });
                        }}
                        style={{ flex: 1 }}
                        placeholder="Answer text"
                      />
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={ans.points}
                        onChange={(e) => {
                          const nextAns = q.answers.map((a) =>
                            a.id === ans.id ? { ...a, points: Number(e.target.value) || 0 } : a
                          );
                          handleUpdateQuestion(q.id, { answers: nextAns });
                        }}
                        style={{ width: 84, textAlign: 'center' }}
                      />
                      <button
                        className="btn btn-sm btn-ghost"
                        disabled={q.answers.length <= 3}
                        onClick={() => {
                          const nextAns = q.answers.filter((a) => a.id !== ans.id);
                          handleUpdateQuestion(q.id, { answers: nextAns });
                        }}
                        title={q.answers.length <= 3 ? 'Minimum 3 answers required' : 'Remove answer'}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => {
                      const nextAns = [
                        ...q.answers,
                        { id: `${q.id}-a${Date.now()}`, text: '', points: 5 },
                      ];
                      handleUpdateQuestion(q.id, { answers: nextAns });
                    }}
                  >
                    <Plus size={14} />
                    Add Answer
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => handleSortAnswers(q.id)}>
                    Sort by Points Descending
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
