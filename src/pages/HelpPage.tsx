import { AlertTriangle, Monitor, Smartphone, Trophy, Zap } from 'lucide-react';

export function HelpPage() {
  return (
    <div className="page-container">
      <h1 style={{ margin: '0 0 8px', fontSize: '1.85rem', color: 'var(--gold)' }}>
        Help &amp; Official Game Rules
      </h1>
      <p style={{ margin: '0 0 20px', color: 'var(--text-muted)' }}>
        How Play/Projector mode (<code>#public</code>) and Host Phone mode (<code>#host</code>) work together with zero backend.
      </p>

      <div className="card">
        <h2 className="card-title">
          <Monitor size={18} />
          How Control Works (<code>#public</code>)
        </h2>
        <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, lineHeight: 1.55 }}>
          <li>
            <strong>Play / Projector Mode (<code>#public</code>) has full game control.</strong> The host operates the game directly on the laptop/projector screen: drawing questions, clicking hidden slots (<code>#1</code>–<code>#6</code>) to reveal answers, firing Strikes, resolving Steals, adjusting scores, and running Fast Money.
          </li>
          <li>
            <strong>No unrevealed answer leaks:</strong> Unrevealed slots on <code>#public</code> only display their rank number (<code>1</code>, <code>2</code>, <code>3</code>...). When a player guesses an answer, the host checks their phone (<code>#host</code>) to see which rank it is (e.g. #2) and clicks slot <code>2</code> on the projector to flip it open.
          </li>
          <li>
            <strong>Fixed Question Order:</strong> Question order is randomized/locked in Setup or the Editor before the game starts and encoded into the QR payload so both <code>#public</code> and <code>#host</code> share the exact same order.
          </li>
        </ul>
      </div>

      <div className="card">
        <h2 className="card-title">
          <Smartphone size={18} />
          Host Phone Mode (<code>#host</code> — Reference + Personal Checklist)
        </h2>
        <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, lineHeight: 1.55 }}>
          <li>
            Open <code>#host</code> on your phone and scan the auto-cycling QR chunks (450–550 chars each) from Setup to load the full question bank in its fixed play order.
          </li>
          <li>
            <strong>Read-only reference:</strong> Shows question text, all ranked answers with points, multiplier (<code>1x</code>/<code>2x</code>/<code>3x</code>), position (e.g. Q3 of 7), Next/Previous/Skip, and a searchable Jump-to-Question picker.
          </li>
          <li>
            <strong>Personal checklist:</strong> You can mark questions and answers as &ldquo;done&rdquo; on your phone as you go. These marks are saved <em>only</em> in your phone&apos;s <code>localStorage</code> for your own tracking and never affect the game.
          </li>
          <li>
            <strong>No runtime cross-device sync:</strong> The phone never sends commands to the projector, and the projector never reads phone marks. Use &ldquo;Reset Progress&rdquo; on the phone if you want to clear your checklist.
          </li>
        </ul>
      </div>

      <div className="card" style={{ borderColor: 'rgba(255,215,0,0.35)' }}>
        <h2 className="card-title">
          <AlertTriangle size={18} />
          Why No Cross-Device Runtime Sync?
        </h2>
        <p style={{ margin: 0, lineHeight: 1.6, color: 'var(--text-muted)' }}>
          Keeping all game control in <code>#public</code> while using <code>#host</code> as a pre-loaded reference + personal checklist requires zero backend, zero polling, and zero WebRTC signaling. There are no sync bugs, race conditions, or &ldquo;phone didn&apos;t update&rdquo; failures mid-game.
        </p>
      </div>

      <div className="card">
        <h2 className="card-title">
          <Trophy size={18} />
          Core Family Feud Rules
        </h2>
        <div style={{ display: 'grid', gap: 12, lineHeight: 1.55 }}>
          <div>
            <strong>1. Survey Ranking (On Board vs. Not on Board):</strong> Answers are judged by survey popularity, not logic or factual correctness. Wrong answers never deduct points — they only produce Strikes.
          </div>
          <div>
            <strong>2. Face-Off:</strong> One player from each team faces off. Click any matching slot given, then select which team gains control of the board.
          </div>
          <div>
            <strong>3. Playing the Board &amp; 3 Strikes:</strong> The controlling team takes turns guessing remaining answers. Each miss adds a Strike (<strong>X</strong>). At 3 Strikes, play moves to a Steal opportunity.
          </div>
          <div>
            <strong>4. Steal (All-or-Nothing):</strong> The opposing team confers and gives one answer.
            <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
              <li><strong>Steal Success:</strong> Answer is on the board &rarr; Opponent steals ALL accumulated points for that question.</li>
              <li><strong>Steal Failed:</strong> Answer is not on the board &rarr; Controlling team keeps ALL accumulated points.</li>
            </ul>
          </div>
          <div>
            <strong>5. Multipliers:</strong> Later rounds multiply all board points by <strong>2x</strong> (Double) or <strong>3x</strong> (Triple).
          </div>
        </div>
      </div>

      <div className="card fm-card">
        <h2 className="card-title fm-title">
          <Zap size={18} />
          Fast Money Bonus Round
        </h2>
        <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, lineHeight: 1.55 }}>
          <li>The winning team selects two players: <strong>Member A</strong> and <strong>Member B</strong>.</li>
          <li><strong>Member A</strong> answers 5 rapid-fire survey questions in <strong>20 seconds</strong>.</li>
          <li><strong>Member B</strong> answers the same 5 questions in <strong>25 seconds</strong> and <strong>cannot repeat</strong> Member A&apos;s answers (duplicates are flagged).</li>
          <li>Reach a combined total of <strong>200 points or more</strong> to win the grand prize!</li>
        </ul>
      </div>
    </div>
  );
}
