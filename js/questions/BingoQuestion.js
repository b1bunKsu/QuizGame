// ========================================
// BINGO：ビンゴクイズ
// ========================================

class BingoQuestion extends BaseQuestion {

    static LINES = [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],

        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],

        [0, 4, 8],
        [2, 4, 6]
    ];

    // ========================================
    // 問題データのバリデーション
    // ========================================

    static isValid(q) {

        if (!q || q.type !== "BINGO") return false;

        if (!Array.isArray(q.answer)) return false;
        if (!Array.isArray(q.choices)) return false;

        if (q.answer.length < 3) return false;
        if (q.answer.length > 6) return false;

        const all = [...q.answer, ...q.choices];

        if (all.length !== 9) return false;

        if (!all.every(v =>
            typeof v === "string" && v.trim().length > 0
        )) return false;

        return new Set(all).size === 9;
    }

    // ========================================
    // ビンゴ可能な盤面を生成
    // ========================================

    static createBoard(q) {

        const answers = shuffle([...q.answer]);
        const wrong = shuffle([...q.choices]);

        const patterns = [];

        // 9マスの全配置パターンを調べる
        for (let mask = 0; mask < 512; mask++) {

            const positions = [];

            for (let i = 0; i < 9; i++) {
                if (mask & (1 << i)) {
                    positions.push(i);
                }
            }

            if (positions.length !== answers.length) {
                continue;
            }

            const validLines = BingoQuestion.LINES.filter(
                line => line.every(i => positions.includes(i))
            );

            // ビンゴ不可能な配置は除外
            if (validLines.length === 0) continue;

            // ビンゴに使用できない正解候補が存在するか
            const linePositions = new Set(validLines.flat());

            const hasTrap = positions.some(
                i => !linePositions.has(i)
            );

            // 正解候補が4個以上の場合のみ罠を必須とする
            if (answers.length >= 4 && !hasTrap) continue;

            patterns.push(positions);
        }

        if (patterns.length === 0) {
            throw new Error("BINGO: 盤面生成失敗");
        }

        // 有効な配置からランダムに選択
        const positions = patterns[
            Math.floor(Math.random() * patterns.length)
        ];

        const board = [];

        let a = 0;
        let w = 0;

        for (let i = 0; i < 9; i++) {

            const correct = positions.includes(i);

            board.push({
                text: correct ? answers[a++] : wrong[w++],
                correct
            });
        }

        return board;
    }

    // ========================================
    // UI生成
    // ========================================

    render() {

        const q = this.question;
        const ui = this.container;

        const board = BingoQuestion.createBoard(q);

        const selected = new Set();

        let submitted = false;

        ui.innerHTML = `
            <div class="fx-bingo">

                <div class="fx-bingo-grid">

                    ${board.map((cell, i) => `
                        <button
                            type="button"
                            class="fx-bingo-cell"
                            data-bingo="${i}"
                            aria-pressed="false"
                        >
                            ${esc(cell.text)}
                        </button>
                    `).join("")}

                </div>

                <div class="fx-bingo-counter">

                    <span class="fx-bingo-dot"></span>
                    <span class="fx-bingo-dot"></span>
                    <span class="fx-bingo-dot"></span>

                </div>

            </div>
        `;

        const buttons = ui.querySelectorAll(
            "[data-bingo]"
        );

        const dots = ui.querySelectorAll(
            ".fx-bingo-dot"
        );

        // ========================================
        // パネル選択
        // ========================================

        const select = index => {

            if (state.locked) return;
            if (!state.inputEnabled) return;
            if (submitted) return;

            SoundManager.playSe("click");

            // 選択済みの場合は取り消す
            if (selected.has(index)) {

                selected.delete(index);

                buttons[index].classList.remove("selected");

                buttons[index].setAttribute(
                    "aria-pressed",
                    "false"
                );

            } else {

                // 未選択の場合は選択する
                selected.add(index);

                buttons[index].classList.add("selected");

                buttons[index].setAttribute(
                    "aria-pressed",
                    "true"
                );
            }

            // ビンゴ成立ラインを更新
            this.drawBingoLine(
                ui.querySelector(".fx-bingo-grid")
            );

            dots.forEach((dot, i) => {
                dot.classList.toggle(
                    "active",
                    i < selected.size
                );
            });

            // 3枚選択するまでは判定しない
            if (selected.size < 3) return;

            submitted = true;

            // ========================================
            // ビンゴ判定
            // ========================================

            const isBingo = BingoQuestion.LINES.some(
                line => line.every(i => selected.has(i))
            );

            const allCorrect = [...selected].every(
                i => board[i].correct
            );

            const isCorrect = isBingo && allCorrect;

            if (isBingo && !allCorrect) {

                selected.forEach(index => {

                    if (!board[index].correct) {

                        buttons[index].classList.add("bingo-wrong");

                    }
                });

                this.drawWrongMarks(
                    ui.querySelector(".fx-bingo-grid")
                );
            }

            // 全て正しい選択肢だがビンゴ不成立
            if (allCorrect && !isBingo) {

                this.drawBingoFailed(
                    ui.querySelector(".fx-bingo-grid")
                );
            }
            // 解答確定
            answer(isCorrect);
        };

        buttons.forEach(button => {

            button.addEventListener("click", () => {

                select(Number(button.dataset.bingo));

            });
        });
    }

    drawBingoLine(grid) {

        if (!grid) return;

        // 既存のラインを削除
        grid.querySelector(".fx-bingo-line-layer")?.remove();

        const cells = Array.from(
            grid.querySelectorAll(".fx-bingo-cell")
        );

        if (cells.length !== 9) return;

        // ビンゴ成立パターン
        const lines = [
            [0, 1, 2],
            [3, 4, 5],
            [6, 7, 8],

            [0, 3, 6],
            [1, 4, 7],
            [2, 5, 8],

            [0, 4, 8],
            [2, 4, 6]
        ];

        // 選択済みパネルから成立ラインを探す
        const bingoLine = lines.find(line =>
            line.every(index =>
                cells[index].classList.contains("selected")
            )
        );

        if (!bingoLine) return;

        const ns = "http://www.w3.org/2000/svg";

        const svg = document.createElementNS(ns, "svg");

        svg.classList.add("fx-bingo-line-layer");

        svg.setAttribute(
            "viewBox",
            `0 0 ${grid.clientWidth} ${grid.clientHeight}`
        );

        // パネルの中心座標
        const getCenter = index => {

            const cell = cells[index];

            return {
                x: cell.offsetLeft + cell.offsetWidth / 2,
                y: cell.offsetTop + cell.offsetHeight / 2
            };
        };

        const start = getCenter(bingoLine[0]);
        const end = getCenter(bingoLine[2]);

        // ラインの延長量（片側あたりのpx）
        const EXTENSION = 30;

        // ラインの方向ベクトル
        const dx = end.x - start.x;
        const dy = end.y - start.y;

        const length = Math.hypot(dx, dy);

        // 単位ベクトル
        const ux = dx / length;
        const uy = dy / length;

        // 両端を延長
        start.x -= ux * EXTENSION;
        start.y -= uy * EXTENSION;

        end.x += ux * EXTENSION;
        end.y += uy * EXTENSION;

        const line = document.createElementNS(ns, "line");

        line.classList.add("fx-bingo-line");

        line.setAttribute("x1", start.x);
        line.setAttribute("y1", start.y);
        line.setAttribute("x2", end.x);
        line.setAttribute("y2", end.y);

        line.setAttribute("pathLength", "1");

        svg.appendChild(line);
        grid.appendChild(svg);
    }

    drawWrongMarks(grid) {

        if (!grid) return;

        grid.querySelector(".fx-bingo-wrong-layer")?.remove();

        const cells = grid.querySelectorAll(".fx-bingo-cell");

        const ns = "http://www.w3.org/2000/svg";

        const svg = document.createElementNS(ns, "svg");

        svg.classList.add("fx-bingo-wrong-layer");

        svg.setAttribute(
            "viewBox",
            `0 0 ${grid.clientWidth} ${grid.clientHeight}`
        );

        // ========================================
        // ×マークの設定
        // ========================================

        const LENGTH = 70;
        const THICKNESS = 8;
        const COLOR = "#0000ff";
        const LINE_CAP = "butt";

        const offset = LENGTH / (2 * Math.sqrt(2));

        cells.forEach(cell => {

            // 選択した不正解パネルのみ
            if (!cell.classList.contains("bingo-wrong")) return;

            const x = cell.offsetLeft + cell.offsetWidth / 2;
            const y = cell.offsetTop + cell.offsetHeight / 2;

            // 線を生成する関数
            const createLine = (x1, y1, x2, y2) => {

                const line = document.createElementNS(ns, "line");

                line.setAttribute("x1", x1);
                line.setAttribute("y1", y1);
                line.setAttribute("x2", x2);
                line.setAttribute("y2", y2);

                line.setAttribute("stroke", COLOR);
                line.setAttribute("stroke-width", THICKNESS);
                line.setAttribute("stroke-linecap", LINE_CAP);

                svg.appendChild(line);
            };

            // 右下がりの線
            createLine(
                x - offset,
                y - offset,
                x + offset,
                y + offset
            );

            // 右上がりの線
            createLine(
                x - offset,
                y + offset,
                x + offset,
                y - offset
            );
        });

        grid.appendChild(svg);
    }

    drawBingoFailed(grid) {

        if (!grid) return;

        grid.querySelector(".fx-bingo-failed")?.remove();

        const label = document.createElement("div");

        label.className = "fx-bingo-failed";
        label.textContent = "ビンゴ不成立";

        grid.appendChild(label);
    }
}