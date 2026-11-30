class CorrectRateManager {
  constructor() {
    this.api = 'https://quizgame-api.b1bunksu.workers.dev/correct-rate';
    this.statsApi = 'https://quizgame-api.b1bunksu.workers.dev/question-stats';
    this.stats = null;
    this.sequence = 0;
    this.snapshot = null;
  }
  reset() { ++this.sequence; this.snapshot = null; }
  freeze() { ++this.sequence; return this.snapshot; }
  key(q) {
    const type = String(q?.type ?? '');
    const id = String(q?.id ?? '');
    return /^[A-Z][A-Z0-9_-]{0,39}$/.test(type) && /^[1-9]\d{0,11}$/.test(id)
      ? { type, id } : null;
  }

  async loadStats() {
    this.stats = null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(this.statsApi, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.success !== true || !data.stats || typeof data.stats !== 'object' ||
        Array.isArray(data.stats) || Object.keys(data.stats).length !== data.count) throw Error('invalid snapshot');
      for (const row of Object.values(data.stats)) {
        if (!row || !Number.isSafeInteger(row.total) || row.total < 0 ||
          !Number.isSafeInteger(row.correct) || row.correct < 0 || row.correct > row.total) throw Error('invalid stats');
      }
      this.stats = data.stats;
    } catch (error) {
      console.warn('全国統計の取得失敗（通常抽選）:', error);
    } finally { clearTimeout(timer); }
  }

  entry(q) {
    const key = this.key(q);
    return key && this.stats ? this.stats[`${key.type}__${key.id}`] : null;
  }

  isRareCorrect(q) {
    const ENABLE_RARE_CORRECT = false;

    if (!ENABLE_RARE_CORRECT) return false;

    const row = this.entry(q);

    return !!row &&
      row.total >= 10 &&
      row.correct / row.total < 0.1;
  }

  weightedOrder(questions) {
    if (!this.stats) return shuffle([...questions]);
    // 指数乱数による重み付き非復元抽選（O(N log N)）
    const K = 5, ALPHA = 0.5;
    return questions.map(q => ({
      q, priority: -Math.log(1 - Math.random()) *
        Math.pow((this.entry(q)?.total ?? 0) + K, ALPHA)
    }))
      .sort((a, b) => a.priority - b.priority).map(row => row.q);
  }

  async load(q, isLocked) {
    const seq = ++this.sequence;
    this.snapshot = null;
    const key = this.key(q);
    if (!key) return;
    if (this.stats) {
      const row = this.entry(q);
      this.snapshot = row?.total ? Math.round(row.correct / row.total * 100) : null;
      return;
    }
    try {
      const query = new URLSearchParams(key);
      const response = await fetch(`${this.api}?${query}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (seq === this.sequence && !isLocked() && data.success) {
        this.snapshot = Number.isInteger(data.rate) ? data.rate : null;
      }
    } catch (error) {
      console.warn('全国正解率の取得に失敗:', error);
    }
  }

  submit(q, correct, timeout) {
    const key = this.key(q);
    if (!key) return;
    const requestId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return fetch(this.api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...key, correct: Boolean(correct), timeout: Boolean(timeout), requestId }),
      keepalive: true
    }).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    }).catch(error => console.warn('全国正解率の送信に失敗:', error));
  }

}
