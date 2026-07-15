/* ==========================================================================
   Neon Tic Tac Toe JS - Premium Game Engine & AI
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Game State
    let board = Array(9).fill('');
    let currentPlayer = 'X'; // X always starts
    let gameMode = 'pvp'; // 'pvp' or 'ai'
    let aiDifficulty = 'easy'; // 'easy', 'medium', 'hard' (Unbeatable)
    let isGameOver = false;
    let isAiThinking = false;
    let soundEnabled = true;
    
    // Scores
    let scores = {
        X: 0,
        O: 0,
        ties: 0
    };

    // Audio System
    let audioCtx = null;

    // Winning Combinations
    const WINNING_COMBOS = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    // DOM Elements
    const cells = document.querySelectorAll('.cell');
    const boardElement = document.getElementById('board');
    
    // Scoreboard Elements
    const scoreXEl = document.getElementById('score-x');
    const scoreOEl = document.getElementById('score-o');
    const scoreTiesEl = document.getElementById('score-ties');
    const cardX = document.getElementById('score-card-x');
    const cardO = document.getElementById('score-card-o');
    const labelO = document.getElementById('label-player-o');
    
    // Config Panel Elements
    const btnPvp = document.getElementById('btn-pvp');
    const btnAi = document.getElementById('btn-ai');
    const difficultyGroup = document.getElementById('difficulty-group');
    const diffButtons = difficultyGroup.querySelectorAll('.segment-btn');
    
    // Controls Elements
    const btnRestart = document.getElementById('btn-restart');
    const btnResetScores = document.getElementById('btn-reset-scores');
    const btnSound = document.getElementById('btn-sound');
    const soundOnIcon = document.getElementById('sound-on-icon');
    const soundOffIcon = document.getElementById('sound-off-icon');
    
    // Modal Elements
    const modal = document.getElementById('game-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const btnModalClose = document.getElementById('btn-modal-close');

    // Confetti Canvas
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    let confettiParticles = [];
    let confettiAnimationId = null;

    // Load Scores from LocalStorage
    initScores();

    // ==========================================================================
    // Audio Synthesis (Web Audio API)
    // ==========================================================================
    
    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }

    function playSynthTone(frequency, type, duration, volume, slideTo = 0) {
        if (!soundEnabled) return;
        try {
            initAudio();
            const osc = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
            
            if (slideTo > 0) {
                osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + duration);
            }

            gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
            // Smooth decay
            gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

            osc.connect(gainNode);
            gainNode.connect(audioCtx.destination);

            osc.start();
            osc.stop(audioCtx.currentTime + duration);
        } catch (e) {
            console.warn('Audio play failed:', e);
        }
    }

    // Play click / select sounds
    function playClickSound() {
        playSynthTone(600, 'sine', 0.08, 0.1, 800);
    }

    function playMarkSound(player) {
        if (player === 'X') {
            // Cool cyber sound
            playSynthTone(220, 'triangle', 0.15, 0.25, 440);
        } else {
            // O sound - slightly different frequency slope
            playSynthTone(392, 'triangle', 0.15, 0.25, 196);
        }
    }

    function playWinSound(winner) {
        if (winner === 'X' || (gameMode === 'ai' && winner === 'X') || (gameMode === 'pvp')) {
            // Happy major triad arpeggio
            setTimeout(() => playSynthTone(261.63, 'sine', 0.15, 0.2), 0);   // C4
            setTimeout(() => playSynthTone(329.63, 'sine', 0.15, 0.2), 100); // E4
            setTimeout(() => playSynthTone(392.00, 'sine', 0.15, 0.2), 200); // G4
            setTimeout(() => playSynthTone(523.25, 'sine', 0.4, 0.2), 300);  // C5
        } else {
            // Sad defeat sound for AI winning
            setTimeout(() => playSynthTone(293.66, 'sawtooth', 0.2, 0.15, 220), 0);   // D4 -> A3
            setTimeout(() => playSynthTone(220.00, 'sawtooth', 0.4, 0.15, 110), 180); // A3 -> A2
        }
    }

    function playDrawSound() {
        // Dull synth sound
        playSynthTone(180, 'sawtooth', 0.35, 0.15, 90);
    }

    function playResetSound() {
        playSynthTone(400, 'sine', 0.2, 0.15, 1200);
    }

    // ==========================================================================
    // Game Core Operations
    // ==========================================================================

    function initScores() {
        const stored = localStorage.getItem('neon_tic_tac_toe_scores');
        if (stored) {
            try {
                scores = JSON.parse(stored);
                updateScoreboardUI();
            } catch (e) {
                console.error(e);
            }
        }
    }

    function saveScores() {
        localStorage.setItem('neon_tic_tac_toe_scores', JSON.stringify(scores));
    }

    function updateScoreboardUI() {
        scoreXEl.textContent = scores.X;
        scoreOEl.textContent = scores.O;
        scoreTiesEl.textContent = scores.ties;
    }

    function toggleTurnUI() {
        if (currentPlayer === 'X') {
            cardX.classList.add('active');
            cardO.classList.remove('active');
        } else {
            cardO.classList.add('active');
            cardX.classList.remove('active');
            
            // If AI is thinking, update the turn indicator text dynamically
            const turnIndicatorO = cardO.querySelector('.turn-indicator');
            if (isAiThinking) {
                turnIndicatorO.textContent = 'Thinking...';
            } else {
                turnIndicatorO.textContent = 'Your Turn';
            }
        }
    }

    // Handle normal cell click
    function handleCellClick(e) {
        const cell = e.target;
        const index = parseInt(cell.getAttribute('data-index'));

        if (board[index] !== '' || isGameOver || isAiThinking) {
            return;
        }

        // Initialize Audio Context on first interaction
        initAudio();

        makeMove(index, currentPlayer);

        // Check outcome
        const winInfo = checkWin(board);
        if (winInfo) {
            endGame(winInfo);
        } else if (checkDraw(board)) {
            endGame(null); // Draw
        } else {
            // Swap turns
            currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
            toggleTurnUI();

            if (gameMode === 'ai' && currentPlayer === 'O') {
                triggerAiMove();
            }
        }
    }

    function makeMove(index, player) {
        board[index] = player;
        cells[index].classList.add(player.toLowerCase());
        cells[index].setAttribute('aria-label', `Cell ${index + 1} marked ${player}`);
        cells[index].disabled = true;
        playMarkSound(player);
    }

    // Check Win Helper
    function checkWin(currentBoard) {
        for (let i = 0; i < WINNING_COMBOS.length; i++) {
            const [a, b, c] = WINNING_COMBOS[i];
            if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
                return { winner: currentBoard[a], combo: WINNING_COMBOS[i] };
            }
        }
        return null;
    }

    // Check Draw Helper
    function checkDraw(currentBoard) {
        return currentBoard.every(cell => cell !== '');
    }

    // Trigger Game Ending
    function endGame(winInfo) {
        isGameOver = true;
        boardElement.classList.add('game-over');

        if (winInfo) {
            const { winner, combo } = winInfo;
            
            // Color code winner in scores
            scores[winner]++;
            saveScores();
            updateScoreboardUI();

            // Highlight winning cells
            combo.forEach(index => {
                cells[index].classList.add('winning-cell');
            });

            playWinSound(winner);

            if (winner === 'X' || (gameMode === 'pvp')) {
                // Celebrate human victory!
                launchConfetti();
            } else {
                // Screen shake on defeat
                boardElement.classList.add('shake');
                setTimeout(() => boardElement.classList.remove('shake'), 400);
            }

            // Show Announcement Modal after a short delay
            setTimeout(() => {
                modalTitle.textContent = `${winner} WINS!`;
                modalTitle.style.color = winner === 'X' ? 'var(--color-x)' : 'var(--color-o)';
                modalTitle.style.textShadow = winner === 'X' ? '0 0 15px var(--color-x-glow)' : '0 0 15px var(--color-o-glow)';
                modalMessage.textContent = winner === 'X' 
                    ? (gameMode === 'ai' ? 'Sensational victory against the artificial intelligence!' : 'Player 1 dominates the board!') 
                    : (gameMode === 'ai' ? 'The machine wins. Better luck next time.' : 'Player 2 claims ultimate victory!');
                showModal();
            }, 900);

        } else {
            // Draw
            scores.ties++;
            saveScores();
            updateScoreboardUI();
            playDrawSound();

            boardElement.classList.add('shake');
            setTimeout(() => boardElement.classList.remove('shake'), 400);

            setTimeout(() => {
                modalTitle.textContent = "IT'S A DRAW";
                modalTitle.style.color = 'var(--color-text-main)';
                modalTitle.style.textShadow = '0 0 10px rgba(255,255,255,0.2)';
                modalMessage.textContent = 'Perfectly balanced. Neither side yields ground.';
                showModal();
            }, 900);
        }
    }

    // Reset board for a new round
    function restartRound() {
        board = Array(9).fill('');
        currentPlayer = 'X';
        isGameOver = false;
        isAiThinking = false;
        boardElement.classList.remove('game-over');
        
        cells.forEach(cell => {
            cell.className = 'cell';
            cell.removeAttribute('aria-label');
            cell.disabled = false;
        });

        stopConfetti();
        toggleTurnUI();
        playResetSound();
    }

    function resetScores() {
        playClickSound();
        scores = { X: 0, O: 0, ties: 0 };
        saveScores();
        updateScoreboardUI();
        restartRound();
    }

    // ==========================================================================
    // AI Opponent Logic (Easy, Medium, Unbeatable Minimax)
    // ==========================================================================

    function triggerAiMove() {
        isAiThinking = true;
        toggleTurnUI();

        // Simulate thinking time for realism and better pace
        const delay = Math.random() * 400 + 400; // 400ms - 800ms
        setTimeout(() => {
            if (isGameOver) return;
            
            let bestIndex;
            if (aiDifficulty === 'easy') {
                bestIndex = getRandomMove();
            } else if (aiDifficulty === 'medium') {
                // Medium: 50% minimax block/win, 50% random
                if (Math.random() < 0.5) {
                    bestIndex = getBestMoveMinimax();
                } else {
                    bestIndex = getRandomMove();
                }
            } else {
                // Unbeatable Hard
                bestIndex = getBestMoveMinimax();
            }

            makeMove(bestIndex, 'O');
            isAiThinking = false;

            const winInfo = checkWin(board);
            if (winInfo) {
                endGame(winInfo);
            } else if (checkDraw(board)) {
                endGame(null);
            } else {
                currentPlayer = 'X';
                toggleTurnUI();
            }
        }, delay);
    }

    // AI Helper: Select random available cell
    function getRandomMove() {
        const available = [];
        board.forEach((val, idx) => {
            if (val === '') available.push(idx);
        });
        return available[Math.floor(Math.random() * available.length)];
    }

    // AI Helper: Minimax entry point
    function getBestMoveMinimax() {
        let bestScore = -Infinity;
        let move = -1;

        // Iterate through all slots to find best minimax score
        for (let i = 0; i < 9; i++) {
            if (board[i] === '') {
                board[i] = 'O'; // Simulate AI move
                let score = minimax(board, 0, false);
                board[i] = ''; // Revert simulation
                if (score > bestScore) {
                    bestScore = score;
                    move = i;
                }
            }
        }
        return move;
    }

    // Minimax recursive minimax algorithm
    function minimax(tempBoard, depth, isMaximizing) {
        // Evaluate Terminal Nodes
        const winInfo = checkWin(tempBoard);
        if (winInfo) {
            return winInfo.winner === 'O' ? (10 - depth) : (depth - 10);
        }
        if (checkDraw(tempBoard)) {
            return 0;
        }

        if (isMaximizing) {
            // AI wants to maximize the score
            let bestScore = -Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === '') {
                    tempBoard[i] = 'O';
                    let score = minimax(tempBoard, depth + 1, false);
                    tempBoard[i] = '';
                    bestScore = Math.max(score, bestScore);
                }
            }
            return bestScore;
        } else {
            // Opponent (Player X) wants to minimize the score
            let bestScore = Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === '') {
                    tempBoard[i] = 'X';
                    let score = minimax(tempBoard, depth + 1, true);
                    tempBoard[i] = '';
                    bestScore = Math.min(score, bestScore);
                }
            }
            return bestScore;
        }
    }

    // ==========================================================================
    // Custom Canvas Confetti System
    // ==========================================================================

    class ConfettiParticle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height - canvas.height;
            this.r = Math.random() * 6 + 4;
            this.d = Math.random() * canvas.height;
            
            // Nice neon-matched confetti colors
            const colors = ['#00f2fe', '#ec4899', '#6366f1', '#3b82f6', '#f43f5e', '#a855f7'];
            this.color = colors[Math.floor(Math.random() * colors.length)];
            
            this.tilt = Math.random() * 10 - 5;
            this.tiltAngleIncremental = Math.random() * 0.07 + 0.02;
            this.tiltAngle = 0;
            
            this.velocity = {
                x: Math.random() * 3 - 1.5,
                y: Math.random() * 3 + 2
            };
        }

        update() {
            this.tiltAngle += this.tiltAngleIncremental;
            this.y += this.velocity.y;
            this.x += this.velocity.x;
            this.tilt = Math.sin(this.tiltAngle) * 12;
            
            // Loop or finish
            return this.y < canvas.height + 20;
        }

        draw() {
            ctx.beginPath();
            ctx.lineWidth = this.r;
            ctx.strokeStyle = this.color;
            ctx.moveTo(this.x + this.tilt + this.r / 2, this.y);
            ctx.lineTo(this.x + this.tilt, this.y + this.tilt + this.r / 2);
            ctx.stroke();
        }
    }

    function resizeConfettiCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function animateConfetti() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        confettiParticles = confettiParticles.filter(p => {
            const active = p.update();
            if (active) p.draw();
            return active;
        });

        if (confettiParticles.length > 0) {
            confettiAnimationId = requestAnimationFrame(animateConfetti);
        } else {
            cancelAnimationFrame(confettiAnimationId);
            confettiAnimationId = null;
        }
    }

    function launchConfetti() {
        resizeConfettiCanvas();
        window.addEventListener('resize', resizeConfettiCanvas);
        
        confettiParticles = [];
        for (let i = 0; i < 150; i++) {
            confettiParticles.push(new ConfettiParticle());
        }

        if (!confettiAnimationId) {
            animateConfetti();
        }
    }

    function stopConfetti() {
        confettiParticles = [];
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (confettiAnimationId) {
            cancelAnimationFrame(confettiAnimationId);
            confettiAnimationId = null;
        }
        window.removeEventListener('resize', resizeConfettiCanvas);
    }

    // ==========================================================================
    // UI Event Handlers & Control Triggers
    // ==========================================================================

    // Segmented control - Mode toggle
    btnPvp.addEventListener('click', () => {
        if (gameMode === 'pvp') return;
        playClickSound();
        gameMode = 'pvp';
        btnPvp.classList.add('active');
        btnAi.classList.remove('active');
        difficultyGroup.classList.add('hidden');
        labelO.textContent = 'O (Player 2)';
        restartRound();
    });

    btnAi.addEventListener('click', () => {
        if (gameMode === 'ai') return;
        playClickSound();
        gameMode = 'ai';
        btnAi.classList.add('active');
        btnPvp.classList.remove('active');
        difficultyGroup.classList.remove('hidden');
        labelO.textContent = 'O (AI)';
        restartRound();
    });

    // Segmented control - Difficulty toggle
    diffButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const diff = btn.getAttribute('data-difficulty');
            if (aiDifficulty === diff) return;
            
            playClickSound();
            diffButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            aiDifficulty = diff;
            restartRound();
        });
    });

    // Restart Round Trigger
    btnRestart.addEventListener('click', restartRound);

    // Reset Scores Trigger
    btnResetScores.addEventListener('click', resetScores);

    // Sound toggle control
    btnSound.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        if (soundEnabled) {
            soundOnIcon.classList.remove('hidden');
            soundOffIcon.classList.add('hidden');
            playClickSound();
        } else {
            soundOnIcon.classList.add('hidden');
            soundOffIcon.classList.remove('hidden');
        }
    });

    // Board click handling
    cells.forEach(cell => {
        cell.addEventListener('click', handleCellClick);
    });

    // Modal control handlers
    function showModal() {
        modal.classList.add('show');
    }

    function hideModal() {
        modal.classList.remove('show');
    }

    btnModalClose.addEventListener('click', () => {
        playClickSound();
        hideModal();
        restartRound();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            playClickSound();
            hideModal();
            restartRound();
        }
    });
});
