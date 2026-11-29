// 全国ランキング画面（1ページ8件）
class RankingView {
  constructor(container, createButton, escape) {
    this.container = container;
    this.button = createButton;
    this.escape = escape;
    this.pageSize = 8;
    this.page = 0;
    this.rows = [];
    this.controller = null;
  }

  render(onBack) {
    this.container.innerHTML = `
      <section class="ranking-screen screen-enter">
        <header class="ranking-heading">全国ランキング <span>STANDARD MODE</span></header>
        <div class="ranking-columns ranking-labels"><span>順位</span><span>プレイヤー</span><span>正解数</span><span>スコア</span></div>
        <div class="ranking-list" aria-live="polite"></div>
        <div class="ranking-navigation">
          ${this.button('前へ', 'rank-prev')}
          <span class="ranking-page"></span>
          ${this.button('次へ', 'rank-next')}
        </div>
        <footer class="ranking-footer">
          ${this.button('タイトルへ戻る', 'rank-back')}
          ${this.button('再読み込み', 'rank-reload')}
        </footer>
      </section>`;
    this.root = this.container.querySelector('.ranking-screen');
    this.list = this.root.querySelector('.ranking-list');
    this.pageLabel = this.root.querySelector('.ranking-page');
    this.prev = this.root.querySelector('[data-action="rank-prev"]');
    this.next = this.root.querySelector('[data-action="rank-next"]');
    this.reload = this.root.querySelector('[data-action="rank-reload"]');
    this.prev.onclick = () => { if (this.page > 0) { this.page--; this.draw(); } };
    this.next.onclick = () => { if (this.page + 1 < this.pageCount) { this.page++; this.draw(); } };
    this.reload.onclick = () => this.load();
    this.root.querySelector('[data-action="rank-back"]').onclick = () => {
      this.controller?.abort();
      onBack();
    };
    this.load();
  }

  get pageCount() { return Math.max(1, Math.ceil(this.rows.length / this.pageSize)); }

  async load() {
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    this.prev.disabled = this.next.disabled = this.reload.disabled = true;
    this.pageLabel.textContent = '—';
    this.list.textContent = 'ランキング取得中…';
    try {
      const rows = await RankingManager.load(controller.signal);
      if (controller.signal.aborted || !this.root.isConnected) return;
      this.rows = rows;
      this.page = 0;
      this.draw();
    } catch (error) {
      if (controller.signal.aborted || !this.root.isConnected) return;
      this.list.textContent = 'ランキングを取得できませんでした。再読み込みしてください。';
      console.warn(error);
    } finally {
      if (this.controller === controller && this.root.isConnected) this.reload.disabled = false;
    }
  }

  draw() {
    const ownId = localStorage.getItem('quizgame_web_player_id');
    const rows = this.rows.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize);
    this.list.innerHTML = rows.length ? rows.map(row => {
      const perfect = row.perfect === true;
      const own = ownId && row.playerId === ownId;
      const count = Number.isInteger(row.correctCount) && Number.isInteger(row.questionCount)
        ? `${row.correctCount}/${row.questionCount}` : '—';
      return `<div class="ranking-columns ranking-entry${perfect ? ' ranking-perfect' : ''}${own ? ' ranking-own' : ''}">
        <span class="ranking-position rank-${Number(row.rank)}">${this.escape(row.rank)}</span>
        <span class="ranking-player"><span class="ranking-name">${this.escape(row.name)}</span>${own ? '<small class="ranking-you">YOU</small>' : ''}${perfect ? '<small class="ranking-perfect-label">PERFECT</small>' : ''}</span>
        <span>${this.escape(count)}</span>
        <span class="ranking-score">${this.escape(Number(row.score).toLocaleString('ja-JP'))}</span>
      </div>`;
    }).join('') : 'まだランキングが登録されていません。';
    this.pageLabel.textContent = `${this.page + 1} / ${this.pageCount}`;
    this.prev.disabled = this.page === 0;
    this.next.disabled = this.page + 1 >= this.pageCount;
  }
}
