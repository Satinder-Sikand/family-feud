# Family Feud

A pure-frontend **Family Feud** game built with React, TypeScript, and Vite — designed for zero-backend play on a projector/laptop (`#public`) paired with a read-only host phone reference (`#host`) via QR codes.

Available at: https://satinder-sikand.github.io/family-feud/

## How It Works

### 1. Play / Projector Mode (`#public`) — Full Game Control
- The laptop/projector screen is the single interactive control surface.
- Unrevealed answer slots only display their rank number (`1`, `2`, `3`...), so unrevealed answers are never leaked on the big screen.
- When a player guesses an answer, the host checks their phone (`#host`), sees the matching rank, and clicks that slot directly on `#public` to flip and reveal it.
- Includes built-in controls for **Face-off** team selection, **Strikes** (`X X X` with buzzer and full-screen flash), **Steal** resolution, **Round Multipliers** (`1x` / `2x` / `3x`), manual score adjustments, **Fast Money**, and synthesized **Web Audio** sound effects.

### 2. Host Mode (`#host`) — Read-Only Phone Reference & Checklist
- Loaded onto the host's phone via two QR codes (available in **Setup** and **Play**):
  1. **Host Link QR**: Opens `#host` directly on the phone.
  2. **Question Chunks QR**: Auto-cycling compressed QR chunks (`450–550` chars each) scanned from inside `#host` to transfer the fixed-order question bank.
- Shows the question text, all ranked answers with points, multiplier, Next/Previous/Skip navigation, and a searchable jump picker.
- Includes local `localStorage` **Mark Done** toggles for questions and answers as a personal checklist—no runtime cross-device sync is needed.

### 3. Question Pools & Editor (`#setup` & `#editor`)
- First load populates a random set of **7 SFW questions**.
- **Setup** includes a pool loader to populate any number of questions from built-in **SFW** (`112`), **Mixed** (`162`), or **Adult Only** (`50`) libraries.
- **Question Bank Editor** supports varying answer counts per question (minimum **3** answers), point editing, descending sort, reordering, and JSON import/export.

---

## Official Game Rules

1. **Survey Ranking (On Board vs. Not on Board):** Answers are judged by survey popularity, not logic. Wrong guesses never deduct points—they only add Strikes.
2. **Face-Off:** One player from each team faces off. Reveal any matching slot given, then assign control to the team with the higher-ranked answer.
3. **Playing the Board & 3 Strikes:** The controlling team guesses remaining answers. Each miss adds a Strike (**X**). At **3 Strikes**, play enters a **Steal** opportunity.
4. **Steal (All-or-Nothing):** The opposing team gives one answer:
   - **Steal Success:** Answer is on the board → Opponent steals **all** accumulated points for the question.
   - **Steal Failed:** Answer is not on the board → Controlling team keeps **all** accumulated points.
5. **Multipliers:** Later rounds multiply board points by **2x** (Double) or **3x** (Triple).
6. **Fast Money Bonus Round:** Two members from the winning team answer 5 rapid-fire questions (`20s` for Member A, `25s` for Member B with no duplicate answers allowed). Reaching **200+ combined points** wins!

---

## Development & Deployment

```bash
npm install
npm run dev      # Start local dev server
npm run build    # Type-check and build dist/
npm run lint     # Run ESLint
```

### GitHub Pages Deployment
Pushes or merges to `main` automatically build and deploy `dist/` to GitHub Pages via `.github/workflows/deploy.yml`. (Ensure **Settings → Pages → Source** is set to **GitHub Actions** in the repository.)
