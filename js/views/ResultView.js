// リザルト画面の描画と画面内の操作を担当する。
class ResultView {
    constructor(container, createButton, onTitle) {
        this.container = container;
        this.createButton = createButton;
        this.onTitle = onTitle;
    }

    render(data) {
        const { abandoned, challenge, score, resultRank, correctCount } = data;
        this.container.innerHTML = `
      <div class="result-simple screen-enter">

          <div class="result-simple-title">RESULT</div>

          <div class="result-simple-board">

            ${abandoned ? `
                <div class="result-simple-label">RESULT</div>
                <div class="result-simple-rank">
                    途中放棄
                </div>
            ` : challenge ? `
                <div class="result-simple-label">正解数</div>
                <div class="result-simple-rank">
                    ${correctCount}問
                </div>
            ` : `
                <div class="result-simple-label">RANK</div>
                <div class="result-simple-rank">
                    ${resultRank}
                </div>
            `}

              <div class="result-simple-label">SCORE</div>
              <div class="result-simple-score">
                  ${score}
              </div>

            ${data.showCurrentRank ? `
                <div class="result-current-rank">
                    <div class="result-simple-label">今回の順位</div>
                    <div class="result-current-rank-value" aria-live="polite">順位取得中…</div>
                </div>
            ` : ''}
          </div>

          <div class="result-simple-actions">
              ${this.createButton('タイトル画面へ', 'title')}
              ${abandoned ? '' : this.createButton('Xでシェア', 'share-x')}
          </div>

      </div>
  `;

        const rankValue = this.container.querySelector('.result-current-rank-value');
        if (rankValue) {
            Promise.resolve(data.rankingResult).then(result => {
                if (!rankValue.isConnected) return;
                const rank = result?.currentRank;
                rankValue.textContent = Number.isSafeInteger(rank) && rank > 0
                    ? `${rank.toLocaleString('ja-JP')}位` : '順位取得不可';
            }).catch(() => {
                if (rankValue.isConnected) rankValue.textContent = '順位取得不可';
            });
        }

        this.container.querySelector('[data-action="title"]')
            ?.addEventListener('click', () => this.onTitle());
        if (!abandoned) {
            this.container.querySelector('[data-action="share-x"]')
                ?.addEventListener('click', () => {
                    const intent = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(this.shareText(data));
                    window.open(intent, '_blank', 'noopener,noreferrer');
                });
        }
    }

    shareText(d) {
        const perfect = !d.challenge && d.questionCount > 0 && d.correctCount === d.questionCount;
        const isPlicy =
            location.hostname === 'plicy.net' ||
            location.hostname.endsWith('.plicy.net');

        const url = isPlicy
            ? "https://plicy.net/GamePlay/243186"
            : "https://b1bunksu.github.io/RikeiKentei/";
        return ['ノンジャンル検定に挑戦しました！', d.modeName,
            `スコア：${d.score}点`,
            ...(d.challenge ? [] : [`ランク：${d.resultRank}`]),
            `正解数：${d.correctCount}${d.challenge ? '' : '/' + d.questionCount}問`,
            ...(perfect ? ['全問正解達成！'] : []), '#ノンジャンル検定', url].join('\n');
    }
}
