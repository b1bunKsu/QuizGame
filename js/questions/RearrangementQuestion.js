// REARRANGEMENT: extracted from Phase 9, behavior preserved.

// ========================================
// バリデーション
// ========================================

function validRearrangement(q) {
  if (
    q.type !== 'REARRANGEMENT' ||
    typeof q.answer !== 'string'
  ) return false;

  const letters = Array.from(q.answer);

  return letters.length >= 3
    && letters.length <= 9
    && new Set(letters).size > 1;
}

// ========================================
// 並べ替えクイズ専用シャッフル
// ========================================

function shuffleRearrangement(original) {

  const TRIAL_COUNT = 100;
  const CANDIDATE_COUNT = 10;

  const n = original.length;
  const candidates = new Map();

  // シャッフル結果の評価
  const evaluate = letters => {

    let mismatch = 0;
    let brokenPairs = 0;

    // 正解と異なる位置の文字数
    for (let i = 0; i < n; i++) {
      if (letters[i] !== original[i]) {
        mismatch++;
      }
    }

    // 正解に存在しない隣接文字の数
    for (let i = 0; i < n - 1; i++) {

      let found = false;

      for (let j = 0; j < n - 1; j++) {

        if (
          letters[i] === original[j] &&
          letters[i + 1] === original[j + 1]
        ) {
          found = true;
          break;
        }
      }

      if (!found) {
        brokenPairs++;
      }
    }

    // 混ざり具合のスコア
    return mismatch * 3 + brokenPairs * 2;
  };

  // 複数のシャッフル候補を生成
  for (let i = 0; i < TRIAL_COUNT; i++) {

    const letters = shuffle([...original]);

    // 正解と完全に一致する候補は除外
    if (letters.every((x, j) => x === original[j])) {
      continue;
    }

    const key = JSON.stringify(letters);

    if (candidates.has(key)) continue;

    candidates.set(key, {
      letters,
      score: evaluate(letters)
    });
  }

  // スコアが高い順に並べる
  const ranked = [...candidates.values()]
    .sort((a, b) => b.score - a.score);

  // 十分に混ざった候補を抽出
  if (ranked.length > 0) {

    const bestScore = ranked[0].score;

    const pool = ranked
      .filter(x => x.score >= bestScore * 0.8)
      .slice(0, CANDIDATE_COUNT);

    return pool[
      Math.floor(Math.random() * pool.length)
    ].letters;
  }

  // 万が一、有効な候補がない場合
  const fallback = [...original];
  const index = fallback.findIndex(x => x !== fallback[0]);

  [fallback[0], fallback[index]] =
    [fallback[index], fallback[0]];

  return fallback;
}

// ========================================
// UI生成
// ========================================

function createRearrangementUI(q, ui) {

  // ========================================
  // 文字のシャッフル
  // ========================================

  const original = Array.from(q.answer);
  const letters = shuffleRearrangement(original);

  // 最初から正解の並びにならないようにする
  if (letters.every((x, i) => x === original[i])) {
    const i = letters.findIndex(x => x !== letters[0]);

    [letters[0], letters[i]] = [letters[i], letters[0]];
  }

  let selected = -1;
  let swapping = false;

  // ========================================
  // UI生成
  // ========================================

  ui.innerHTML = `
    <div class="rearrange-cards">
      ${letters.map((x, i) => `
        <button class="rearrange-card" data-card="${i}">
          ${esc(x)}
        </button>
      `).join('')}
    </div>

    <button class="btn rearrange-ok" id="rearrange-ok">
      OK
    </button>
  `;

  const cards = [...ui.querySelectorAll('[data-card]')];

  // ========================================
  // カード表示更新
  // ========================================

  const render = () => {
    cards.forEach((el, i) => {
      el.textContent = letters[i];
      el.classList.toggle('selected', i === selected);
    });
  };

  // ========================================
  // カードクリック処理
  // ========================================

  cards.forEach((card, i) => {

    card.addEventListener('click', () => {

      if (state.locked || swapping) return;

      // ========================================
      // 同じカードをクリック：選択解除
      // ========================================

      if (selected === i) {

        SoundManager.playSe("click");

        selected = -1;
        render();
        return;
      }

      // ========================================
      // 1枚目のカードを選択
      // ========================================

      if (selected === -1) {

        SoundManager.playSe("click");

        selected = i;
        render();
        return;
      }

      // ========================================
      // 2枚目のカードを選択：交換開始
      // ========================================
      SoundManager.playSe("click");
      SoundManager.playSe("shuffle");

      const a = selected;
      const b = i;

      swapping = true;
      selected = -1;

      // 内部データは即座に交換する
      [letters[a], letters[b]] = [letters[b], letters[a]];

      // カード間の距離
      const distance = cards[b].offsetLeft - cards[a].offsetLeft;

      // アニメーション設定
      const animationOpts = {
        duration: 150,
        easing: 'ease-in-out'
      };

      // ========================================
      // 1枚目のカードの移動
      // ========================================

      const aAnim = cards[a].animate(
        [
          {
            transform: 'translate(0,0)'
          },
          {
            transform: `translate(${distance / 2}px,-42px)`,
            offset: 0.5
          },
          {
            transform: `translate(${distance}px,0)`
          }
        ],
        animationOpts
      );

      // ========================================
      // 2枚目のカードの移動
      // ========================================

      const bAnim = cards[b].animate(
        [
          {
            transform: 'translate(0,0)'
          },
          {
            transform: `translate(${-distance / 2}px,42px)`,
            offset: 0.5
          },
          {
            transform: `translate(${-distance}px,0)`
          }
        ],
        animationOpts
      );

      // ========================================
      // アニメーション終了後に文字を交換
      // ========================================

      Promise.allSettled([
        aAnim.finished,
        bAnim.finished
      ]).then(() => {

        swapping = false;

        if (
          state.questions[state.index] === q &&
          ui.isConnected
        ) {
          render();
        }
      });

    });
  });

  // ========================================
  // OKボタン
  // ========================================

  ui.querySelector('#rearrange-ok').addEventListener('click', () => {

    if (state.locked) return;

    answer(letters.join(''));
  });
}

// ========================================
// REARRANGEMENTクラス
// ========================================

class RearrangementQuestion extends BaseQuestion {

  render() {
    const q = this.question;
    const ui = this.container;

    createRearrangementUI(q, ui);
  }
}