'use client';

import { useState } from 'react';
import { useUiStore } from '@/lib/store/useUiStore';
import { appendQuotes } from '@/lib/quotes';
import { toastSuccess } from '@/lib/store/useToastStore';

/** v3.0 — Quote capture popup, opened after a reading-habit session ends.
 *  The dialog is purely additive: skipping is allowed (closes without
 *  writing), so the user is never blocked from finishing a session if
 *  they don't have a quote to capture. */
export function QuotePromptDialog() {
  const taskId = useUiStore((s) => s.quotePromptTaskId);
  const close = useUiStore((s) => s.closeQuotePrompt);

  const [book, setBook] = useState('');
  const [quotes, setQuotesText] = useState('');

  if (!taskId) return null;

  function save() {
    const lines = quotes
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) {
      close();
      return;
    }
    const tag = book.trim();
    const formatted = lines.map((line) => (tag ? `“${line}” — ${tag}` : line));
    appendQuotes(formatted);
    toastSuccess(
      lines.length === 1 ? 'quote saved' : `${lines.length} quotes saved`,
    );
    setBook('');
    setQuotesText('');
    close();
  }

  function skip() {
    setBook('');
    setQuotesText('');
    close();
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: 'rgba(28, 24, 20, 0.55)', zIndex: 79 }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-dialog-title"
    >
      <div
        className="paper wobble col"
        style={{
          position: 'relative',
          border: '1.5px solid var(--ink-soft)',
          borderRadius: 10,
          width: 'min(520px, 94vw)',
          background: 'var(--paper)',
          boxShadow: 'var(--shadow)',
          padding: '24px 26px',
          gap: 14,
        }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="ui hover:bg-paper-warm transition-colors"
          style={{
            position: 'absolute', top: 10, right: 10,
            background: 'transparent', border: 'none',
            color: 'var(--ink-faint)', fontSize: 20, lineHeight: 1,
            padding: '4px 10px', borderRadius: 4, cursor: 'pointer',
          }}
        >
          ×
        </button>

        <div className="col" style={{ gap: 4, paddingRight: 28 }}>
          <span className="tiny" style={{ letterSpacing: '0.14em' }}>reading · session done</span>
          <h3
            id="quote-dialog-title"
            className="hand"
            style={{ fontSize: 24, fontWeight: 600, margin: 0, lineHeight: 1.15 }}
          >
            anything worth keeping?
          </h3>
        </div>

        <div className="col" style={{ gap: 4 }}>
          <label htmlFor="quote-book" className="tiny" style={{ letterSpacing: '0.1em' }}>
            book (optional)
          </label>
          <input
            id="quote-book"
            type="text"
            value={book}
            onChange={(e) => setBook(e.target.value)}
            placeholder="e.g. Atomic Habits"
            className="hand"
            style={{
              borderTop: 'none', borderLeft: 'none', borderRight: 'none',
              borderBottom: '1.5px solid var(--ink-faint)',
              background: 'transparent',
              fontSize: 16, padding: '4px 2px',
              outline: 'none', color: 'var(--ink)',
            }}
          />
        </div>

        <div className="col" style={{ gap: 4 }}>
          <label htmlFor="quote-text" className="tiny" style={{ letterSpacing: '0.1em' }}>
            quotes · one per line
          </label>
          <textarea
            id="quote-text"
            value={quotes}
            onChange={(e) => setQuotesText(e.target.value)}
            rows={5}
            placeholder="paste the lines that stood out…"
            className="hand"
            style={{
              border: '1.5px solid var(--ink-faint)',
              borderRadius: 6,
              background: 'var(--paper-warm)',
              fontSize: 15,
              padding: '8px 10px',
              outline: 'none',
              color: 'var(--ink)',
              resize: 'vertical',
              lineHeight: 1.4,
            }}
          />
        </div>

        <div className="row" style={{ gap: 10, marginTop: 2 }}>
          <button
            type="button"
            onClick={skip}
            className="ui-b wobble hover:bg-paper-warm transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--ink-soft)', background: 'var(--paper)',
              color: 'var(--ink)', padding: '10px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            skip
          </button>
          <button
            type="button"
            onClick={save}
            className="ui-b wobble transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--sage-deep)', background: 'var(--sage)',
              color: 'var(--paper)', padding: '10px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            save quotes
          </button>
        </div>
      </div>
    </div>
  );
}
