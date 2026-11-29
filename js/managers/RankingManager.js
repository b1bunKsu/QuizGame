class RankingManager {
  static api = 'https://quizgame-api.b1bunksu.workers.dev/ranking';
  static getPlayerId() {
    const key = 'quizgame_web_player_id';

    let id = localStorage.getItem(key);

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(key, id);
    }

    return id;
  }

  // ========================================
  // 全国ランキングへのスコア送信
  // ========================================

  static async load(signal) {
    const response = await fetch(this.api, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data.success || !Array.isArray(data.ranking)) throw new Error('ランキング取得失敗');
    return data.ranking.slice(0, 100);
  }

  static async submit(score, name, correctCount, questionCount) {
    const response = await fetch(this.api, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        playerId: this.getPlayerId(),
        name,
        score,
        correctCount,
        questionCount
      })
    });

    if (!response.ok) {
      throw new Error(`ランキング登録失敗: HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error('ランキング登録に失敗しました');
    }

    return data;
  }

}
