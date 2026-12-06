class StandardMode extends BaseGameMode {
    get name() { return 'ノンジャンル検定'; }
    get background() { return 'assets/images/background.jpg'; }
    nationalRecord = null;

    async loadNationalRecord() {
        this.nationalRecord = null;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
            const ranking = await RankingManager.load(controller.signal);
            const score = ranking[0]?.score;
            if (Number.isSafeInteger(score) && score >= 0) {
                this.nationalRecord = score;
            }
        } catch (error) {
            console.warn('全国記録の取得失敗:', error);
        } finally {
            clearTimeout(timer);
        }
    }

    rankCaption() {
        if (rank(state.score) !== 'SSS') return super.rankCaption();
        return '全国記録';
    }

    rankTarget() {
        if (rank(state.score) !== 'SSS') return super.rankTarget();
        return this.nationalRecord ?? '—';
    }

    onResult(abandoned) {
        const score = state.score;
        const key = 'quizgame_web_best_STANDARD';
        let previousBest = 0;
        try { previousBest = Number(localStorage.getItem(key)) || 0; }
        catch (e) { console.warn(e); }
        if (!abandoned) {

            if (score > previousBest) {
                try {
                    localStorage.setItem(key, String(score));
                } catch (e) {
                    console.warn(e);
                }
            }

            // 全国ランキングへ送信
            // 自己ベスト以外でも送信可能。
            // サーバー側で最高記録のみ保存する。
            return submitRanking(score, state.name, state.correct, state.questions.length)
                .then(data => {
                    console.log('全国ランキング登録結果:', data);
                    return data;
                })
                .catch(error => {
                    console.warn('全国ランキング登録失敗:', error);
                    return null;
                });
        }
    }
}
