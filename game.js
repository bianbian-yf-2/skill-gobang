const BOARD_SIZE = 15;
const CELL_SIZE = 50;
const PIECE_RADIUS = 20;

const SKILLS = {
    FLYING_SAND: {id: 'FLYING_SAND', name: '🌪️ 飞沙走石', desc: '移除对方棋子', maxUses: 3},
    CALM_WATER: {id: 'CALM_WATER', name: '🧘 静如止水', desc: '速冻对方', maxUses: 1},
    MIGHTY_POWER: {id: 'MIGHTY_POWER', name: '💪 力拔山兮', desc: '摔坏棋盘获胜', maxUses: 1},
    POLAR_REVERSE: {id: 'POLAR_REVERSE', name: '🔄 两极反转', desc: '黑白互换', maxUses: 1},
    THUNDER: {id: 'THUNDER', name: '⚡ 雷霆万钧', desc: '随机落3子', maxUses: 999},
    MOVE_PIECE: {id: 'MOVE_PIECE', name: '🌀 乾坤挪移', desc: '移动己方棋子', maxUses: 1},
    IRON_SHIELD: {id: 'IRON_SHIELD', name: '🛡️ 金钟罩铁布衫', desc: '保护3颗棋子', maxUses: 1}
};

class SoundSystem {
    constructor() {
        this.context = null;
        this.init();
    }
    
    init() {
        try {
            this.context = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('音效系统初始化失败');
        }
    }
    
    playTone(frequency, duration, type = 'sine') {
        if (!this.context) return;
        const oscillator = this.context.createOscillator();
        const gainNode = this.context.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(this.context.destination);
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        gainNode.gain.setValueAtTime(0.3, this.context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);
        oscillator.start(this.context.currentTime);
        oscillator.stop(this.context.currentTime + duration);
    }
    
    placePiece() { this.playTone(440, 0.1); }
    useSkill() { this.playTone(660, 0.2, 'square'); }
    win() {
        this.playTone(523, 0.15);
        setTimeout(() => this.playTone(659, 0.15), 150);
        setTimeout(() => this.playTone(784, 0.3), 300);
    }
    explosion() {
        for (let i = 0; i < 5; i++) {
            setTimeout(() => this.playTone(Math.random() * 200 + 100, 0.1, 'sawtooth'), i * 50);
        }
    }
}

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(0));
        this.currentPlayer = 1;
        this.gameOver = false;
        this.history = [];
        this.activeSkill = null;
        this.frozenPlayer = null;
        this.frozenTurns = 0;
        this.protectedPieces = {1: [], 2: []};
        this.protectedTurns = {1: 0, 2: 0};
        this.moveFromPiece = null;
        this.shichahai = {1: [], 2: []};
        this.sound = new SoundSystem();
        this.player1Skills = this.generateSkills();
        this.player2Skills = this.generateSkills();
        
        // AI模式相关
        this.gameMode = 'pvp';
        this.aiPlayer = 2;
        this.isAiThinking = false;
        
        this.init();
    }
    
    init() {
        this.drawBoard();
        this.renderSkills();
        this.updateStatus();
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        
        const modal = document.getElementById('rulesModal');
        const btn = document.getElementById('rulesBtn');
        const span = document.getElementsByClassName('close')[0];
        btn.onclick = () => modal.style.display = 'block';
        span.onclick = () => modal.style.display = 'none';
        window.onclick = (e) => {
            if (e.target == modal) modal.style.display = 'none';
        };
        
        // 模式切换按钮
        const pvpBtn = document.getElementById('pvpMode');
        const pvcBtn = document.getElementById('pvcMode');
        if (pvpBtn) pvpBtn.onclick = () => this.switchMode('pvp');
        if (pvcBtn) pvcBtn.onclick = () => this.switchMode('pvc');
    }
    
    switchMode(mode) {
        this.gameMode = mode;
        const pvpBtn = document.getElementById('pvpMode');
        const pvcBtn = document.getElementById('pvcMode');
        if (pvpBtn) pvpBtn.classList.toggle('active', mode === 'pvp');
        if (pvcBtn) pvcBtn.classList.toggle('active', mode === 'pvc');
        this.showMessage(mode === 'pvp' ? '已切换到双人模式' : '已切换到单人模式');
        this.reset();
    }
    
    generateSkills() {
        return Object.values(SKILLS).map(skill => ({...skill, usesLeft: skill.maxUses}));
    }
    
    drawBoard() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.strokeStyle = '#8B4513';
        ctx.lineWidth = 1;
        
        for (let i = 0; i < BOARD_SIZE; i++) {
            ctx.beginPath();
            ctx.moveTo(CELL_SIZE, CELL_SIZE + i * CELL_SIZE);
            ctx.lineTo(CELL_SIZE + (BOARD_SIZE - 1) * CELL_SIZE, CELL_SIZE + i * CELL_SIZE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(CELL_SIZE + i * CELL_SIZE, CELL_SIZE);
            ctx.lineTo(CELL_SIZE + i * CELL_SIZE, CELL_SIZE + (BOARD_SIZE - 1) * CELL_SIZE);
            ctx.stroke();
        }
        
        const stars = [3, 7, 11];
        ctx.fillStyle = '#8B4513';
        stars.forEach(x => {
            stars.forEach(y => {
                ctx.beginPath();
                ctx.arc(CELL_SIZE + x * CELL_SIZE, CELL_SIZE + y * CELL_SIZE, 4, 0, Math.PI * 2);
                ctx.fill();
            });
        });
        
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] !== 0) {
                    this.drawPiece(i, j, this.board[i][j]);
                }
            }
        }
        
        if (this.history.length > 0) {
            const lastMove = this.history[this.history.length - 1];
            if (lastMove.type === 'move' && lastMove.x !== undefined) {
                ctx.strokeStyle = '#FF0000';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(CELL_SIZE + lastMove.x * CELL_SIZE, CELL_SIZE + lastMove.y * CELL_SIZE, PIECE_RADIUS + 3, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }
    
    drawPiece(x, y, player) {
        const ctx = this.ctx;
        const centerX = CELL_SIZE + x * CELL_SIZE;
        const centerY = CELL_SIZE + y * CELL_SIZE;
        const isProtected = this.protectedPieces[player].some(p => p.x === x && p.y === y);
        
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;
        
        ctx.beginPath();
        ctx.arc(centerX, centerY, PIECE_RADIUS, 0, Math.PI * 2);
        
        if (player === 1) {
            const gradient = ctx.createRadialGradient(centerX - 5, centerY - 5, 0, centerX, centerY, PIECE_RADIUS);
            gradient.addColorStop(0, '#666');
            gradient.addColorStop(1, '#000');
            ctx.fillStyle = gradient;
        } else {
            const gradient = ctx.createRadialGradient(centerX - 5, centerY - 5, 0, centerX, centerY, PIECE_RADIUS);
            gradient.addColorStop(0, '#fff');
            gradient.addColorStop(1, '#ddd');
            ctx.fillStyle = gradient;
        }
        ctx.fill();
        ctx.shadowColor = 'transparent';
        
        if (isProtected) {
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(centerX, centerY, PIECE_RADIUS + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#FFD700';
            ctx.font = '16px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🛡️', centerX, centerY - PIECE_RADIUS - 10);
        }
    }
    
    handleClick(e) {
        if (this.gameOver) return;
        
        // 单人模式下，如果是AI回合，阻止玩家操作
        if (this.gameMode === 'pvc' && this.currentPlayer === this.aiPlayer && !this.activeSkill) {
            return;
        }
        
        const rect = this.canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;
        const x = Math.round((clickX - CELL_SIZE) / CELL_SIZE);
        const y = Math.round((clickY - CELL_SIZE) / CELL_SIZE);
        
        if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return;
        
        if (this.activeSkill) {
            this.handleSkillAction(x, y);
            return;
        }
        
        if (this.board[x][y] === 0) {
            this.placePiece(x, y);
        }
    }
    
    placePiece(x, y) {
        this.board[x][y] = this.currentPlayer;
        this.sound.placePiece();
        this.history.push({
            type: 'move',
            x: x,
            y: y,
            player: this.currentPlayer,
            boardState: JSON.parse(JSON.stringify(this.board))
        });
        this.addHistory(`${this.getPlayerName(this.currentPlayer)} 在 (${x}, ${y}) 落子`);
        
        if (this.checkWin(x, y)) {
            this.gameOver = true;
            this.drawBoard();
            this.sound.win();
            this.showWinEffect();
            return;
        }
        
        if (this.checkAlmostWin(x, y)) {
            this.showExplosionAlert();
        }
        
        this.switchPlayer();
        this.drawBoard();
        this.updateStatus();
    }
    
    switchPlayer() {
        if (this.frozenPlayer && this.frozenTurns > 0) {
            this.frozenTurns--;
            if (this.frozenTurns === 0) {
                // 速冻解除，切换到被冻结的玩家
                this.frozenPlayer = null;
                this.hideFrozenEffect();
                this.showMessage('速冻效果已解除');
                // 继续执行下面的玩家切换逻辑
            } else {
                this.showMessage(`${this.getPlayerName(this.frozenPlayer)} 仍被速冻中...`);
                // 如果是AI在使用静如止水，需要继续触发AI落子
                if (this.gameMode === 'pvc' && this.currentPlayer === this.aiPlayer && !this.gameOver) {
                    setTimeout(() => this.aiMove(), 200);
                }
                return;
            }
        }
        
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        
        for (let player of [1, 2]) {
            if (this.protectedTurns[player] > 0) {
                this.protectedTurns[player]--;
                if (this.protectedTurns[player] === 0) {
                    this.protectedPieces[player] = [];
                }
            }
        }
        
        // AI模式：轮到AI时自动落子
        if (this.gameMode === 'pvc' && this.currentPlayer === this.aiPlayer && !this.gameOver) {
            this.aiMove();
        }
    }
    
    handleSkillAction(x, y) {
        const skill = this.activeSkill;
        
        switch (skill.id) {
            case 'FLYING_SAND':
                if (this.board[x][y] !== 0 && this.board[x][y] !== this.currentPlayer) {
                    const opponent = this.board[x][y];
                    const isProtected = this.protectedPieces[opponent].some(p => p.x === x && p.y === y);
                    if (isProtected) {
                        this.showMessage('该棋子被金钟罩铁布衫保护！');
                        return;
                    }
                    this.board[x][y] = 0;
                    this.addToShichahai(opponent);
                    this.addHistory(`${this.getPlayerName(this.currentPlayer)} 使用飞沙走石`);
                    this.deactivateSkill();
                    this.switchPlayer();
                } else {
                    this.showMessage('请选择对方的棋子！');
                }
                break;
                
            case 'MOVE_PIECE':
                if (!this.moveFromPiece) {
                    if (this.board[x][y] === this.currentPlayer) {
                        this.moveFromPiece = {x, y};
                        this.showMessage('请选择目标位置');
                    } else {
                        this.showMessage('请选择己方的棋子！');
                    }
                } else {
                    if (this.board[x][y] === 0) {
                        this.board[this.moveFromPiece.x][this.moveFromPiece.y] = 0;
                        this.board[x][y] = this.currentPlayer;
                        this.addHistory(`${this.getPlayerName(this.currentPlayer)} 使用乾坤挪移`);
                        this.moveFromPiece = null;
                        this.deactivateSkill();
                        this.switchPlayer();
                    } else {
                        this.showMessage('目标位置必须为空！');
                    }
                }
                break;
                
            case 'IRON_SHIELD':
                if (this.board[x][y] === this.currentPlayer) {
                    if (this.protectedPieces[this.currentPlayer].length < 3) {
                        if (!this.protectedPieces[this.currentPlayer].some(p => p.x === x && p.y === y)) {
                            this.protectedPieces[this.currentPlayer].push({x, y});
                            this.showMessage(`已保护 ${this.protectedPieces[this.currentPlayer].length}/3 颗棋子`);
                            if (this.protectedPieces[this.currentPlayer].length === 3) {
                                this.protectedTurns[this.currentPlayer] = 3;
                                this.addHistory(`${this.getPlayerName(this.currentPlayer)} 使用金钟罩铁布衫`);
                                this.deactivateSkill();
                                this.switchPlayer();
                            }
                        }
                    }
                } else {
                    this.showMessage('请选择己方的棋子！');
                }
                break;
        }
        
        this.drawBoard();
        this.updateStatus();
    }
    
    addToShichahai(player) {
        this.shichahai[player].push(player);
        const container = player === 1 ? 'leftShichahai' : 'rightShichahai';
        const piece = document.createElement('div');
        piece.className = `shichahai-piece ${player === 1 ? 'black' : 'white'}`;
        document.getElementById(container).appendChild(piece);
    }
    
    checkWin(x, y) {
        const directions = [
            [[0, 1], [0, -1]],
            [[1, 0], [-1, 0]],
            [[1, 1], [-1, -1]],
            [[1, -1], [-1, 1]]
        ];
        
        for (let dir of directions) {
            let count = 1;
            for (let [dx, dy] of dir) {
                let nx = x + dx, ny = y + dy;
                while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE && this.board[nx][ny] === this.currentPlayer) {
                    count++;
                    nx += dx;
                    ny += dy;
                }
            }
            if (count >= 5) return true;
        }
        return false;
    }
    
    checkAlmostWin(x, y) {
        const directions = [
            [[0, 1], [0, -1]],
            [[1, 0], [-1, 0]],
            [[1, 1], [-1, -1]],
            [[1, -1], [-1, 1]]
        ];
        
        for (let dir of directions) {
            let count = 1;
            for (let [dx, dy] of dir) {
                let nx = x + dx, ny = y + dy;
                while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE && this.board[nx][ny] === this.currentPlayer) {
                    count++;
                    nx += dx;
                    ny += dy;
                }
            }
            if (count >= 4) return true;
        }
        return false;
    }
    
    hasThreeOrFourInRow(player) {
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] === player) {
                    const directions = [
                        [[0, 1], [0, -1]],
                        [[1, 0], [-1, 0]],
                        [[1, 1], [-1, -1]],
                        [[1, -1], [-1, 1]]
                    ];
                    for (let dir of directions) {
                        let count = 1;
                        for (let [dx, dy] of dir) {
                            let nx = i + dx, ny = j + dy;
                            while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE && this.board[nx][ny] === player) {
                                count++;
                                nx += dx;
                                ny += dy;
                            }
                        }
                        if (count >= 3) return true;
                    }
                }
            }
        }
        return false;
    }
    
    useSkill(player, skillIndex) {
        if (this.gameOver) return;
        if (this.activeSkill) {
            this.showMessage('请先完成当前技能操作！');
            return;
        }
        
        const skills = player === 1 ? this.player1Skills : this.player2Skills;
        const skill = skills[skillIndex];
        
        if (skill.usesLeft <= 0) {
            this.showMessage('该技能已用完！');
            return;
        }
        
        if (player !== this.currentPlayer) {
            this.showMessage('还没轮到你！');
            return;
        }
        
        if (skill.id === 'MIGHTY_POWER' && !this.hasThreeOrFourInRow(player)) {
            this.showMessage('需要至少一条3连或4连才能使用力拔山兮！');
            return;
        }
        
        skill.usesLeft--;
        this.sound.useSkill();
        
        switch (skill.id) {
            case 'FLYING_SAND':
                this.activeSkill = skill;
                this.showMessage('请点击要移除的对方棋子');
                break;
                
            case 'CALM_WATER':
                this.frozenPlayer = player === 1 ? 2 : 1;
                this.frozenTurns = 2;
                this.showFrozenEffect();
                this.addHistory(`${this.getPlayerName(player)} 使用静如止水`);
                this.showMessage('你可以连续落两子！');
                // 如果是AI使用静如止水，需要触发AI继续落子
                if (this.gameMode === 'pvc' && player === this.aiPlayer && !this.gameOver) {
                    setTimeout(() => this.aiMove(), 200);
                }
                break;
                
            case 'MIGHTY_POWER':
                this.gameOver = true;
                this.sound.explosion();
                this.showBoardCrack();
                this.addHistory(`${this.getPlayerName(player)} 使用力拔山兮`);
                setTimeout(() => this.showMessage(`💥 ${this.getPlayerName(player)} 获胜！`), 1000);
                break;
                
            case 'POLAR_REVERSE':
                this.reversePieces();
                this.addHistory(`${this.getPlayerName(player)} 使用两极反转`);
                this.showMessage('黑白棋子已互换！');
                this.switchPlayer();
                break;
                
            case 'THUNDER':
                this.placeRandomPieces(player, 3);
                this.addHistory(`${this.getPlayerName(player)} 使用雷霆万钧`);
                this.switchPlayer();
                break;
                
            case 'MOVE_PIECE':
                this.activeSkill = skill;
                this.showMessage('请选择要移动的己方棋子');
                break;
                
            case 'IRON_SHIELD':
                this.activeSkill = skill;
                this.showMessage('请选择要保护的3颗棋子');
                break;
        }
        
        this.renderSkills();
        this.updateStatus();
        this.drawBoard();
    }
    
    reversePieces() {
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] === 1) this.board[i][j] = 2;
                else if (this.board[i][j] === 2) this.board[i][j] = 1;
            }
        }
        [this.protectedPieces[1], this.protectedPieces[2]] = [this.protectedPieces[2], this.protectedPieces[1]];
        [this.protectedTurns[1], this.protectedTurns[2]] = [this.protectedTurns[2], this.protectedTurns[1]];
    }
    
    placeRandomPieces(player, count) {
        let placed = 0;
        let attempts = 0;
        while (placed < count && attempts < 100) {
            const x = Math.floor(Math.random() * BOARD_SIZE);
            const y = Math.floor(Math.random() * BOARD_SIZE);
            if (this.board[x][y] === 0) {
                this.board[x][y] = player;
                placed++;
                this.sound.placePiece();
            }
            attempts++;
        }
    }
    
    deactivateSkill() {
        this.activeSkill = null;
        this.moveFromPiece = null;
    }
    
    showExplosionAlert() {
        const alert = document.getElementById('explosionAlert');
        alert.textContent = '💥 要爆啦！';
        alert.classList.add('show');
        setTimeout(() => alert.classList.remove('show'), 2000);
    }
    
    showFrozenEffect() {
        document.getElementById('frozenEffect').classList.add('show');
    }
    
    hideFrozenEffect() {
        document.getElementById('frozenEffect').classList.remove('show');
    }
    
    showBoardCrack() {
        const crack = document.getElementById('boardCrack');
        crack.classList.add('cracking');
        setTimeout(() => crack.classList.remove('cracking'), 1000);
    }
    
    showWinEffect() {
        // 取消速冻效果
        this.frozenPlayer = null;
        this.frozenTurns = 0;
        this.hideFrozenEffect();
        
        const alert = document.getElementById('explosionAlert');
        alert.textContent = '💥 爆啦！';
        alert.classList.add('show');
        
        // 创建彩带特效
        this.createConfetti();
        
        setTimeout(() => {
            this.showMessage(`🎉 ${this.getPlayerName(this.currentPlayer)} 获胜！`);
        }, 1500);
        
        setTimeout(() => {
            alert.classList.remove('show');
            this.clearConfetti();
        }, 5000);
    }
    
    createConfetti() {
        const container = document.querySelector('.container');
        const confettiCount = 50;
        
        for (let i = 0; i < confettiCount; i++) {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = Math.random() * 100 + '%';
            confetti.style.animationDuration = (2 + Math.random() * 2) + 's';
            confetti.style.animationDelay = (Math.random() * 0.5) + 's';
            confetti.style.width = (5 + Math.random() * 10) + 'px';
            confetti.style.height = (20 + Math.random() * 20) + 'px';
            container.appendChild(confetti);
        }
    }
    
    clearConfetti() {
        const confettis = document.querySelectorAll('.confetti');
        confettis.forEach(c => c.remove());
    }
    
    renderSkills() {
        this.renderPlayerSkills(1, this.player1Skills, 'blackSkills');
        this.renderPlayerSkills(2, this.player2Skills, 'whiteSkills');
    }
    
    renderPlayerSkills(player, skills, containerId) {
        const container = document.getElementById(containerId);
        container.innerHTML = '';
        
        skills.forEach((skill, index) => {
            const card = document.createElement('div');
            card.className = 'skill-card';
            
            if (skill.usesLeft <= 0) {
                card.classList.add('used');
            } else if (skill.id === 'MIGHTY_POWER' && !this.hasThreeOrFourInRow(player)) {
                card.classList.add('disabled');
            }
            
            if (this.activeSkill && this.activeSkill.id === skill.id) {
                card.classList.add('active');
            }
            
            const countHtml = skill.maxUses > 1 ? `<div class="skill-count">${skill.usesLeft}</div>` : '';
            card.innerHTML = `
                ${countHtml}
                <div class="skill-name">${skill.name}</div>
                <div class="skill-desc">${skill.desc}</div>
            `;
            
            if (skill.usesLeft > 0) {
                card.onclick = () => this.useSkill(player, index);
            }
            
            container.appendChild(card);
        });
    }
    
    getPlayerName(player) {
        return player === 1 ? '⚫ 技能五' : '⚪ 子棋';
    }
    
    updateStatus() {
        document.getElementById('currentPlayer').textContent = `当前回合：${this.getPlayerName(this.currentPlayer)}`;
    }
    
    showMessage(msg) {
        const msgEl = document.getElementById('gameMessage');
        msgEl.textContent = msg;
        setTimeout(() => {
            if (msgEl.textContent === msg) msgEl.textContent = '';
        }, 3000);
    }
    
    addHistory(text) {
        const historyList = document.getElementById('historyList');
        const item = document.createElement('div');
        item.className = 'history-item';
        item.textContent = `${this.history.length}. ${text}`;
        historyList.insertBefore(item, historyList.firstChild);
    }
    
    reset() {
        this.board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(0));
        this.currentPlayer = 1;
        this.gameOver = false;
        this.history = [];
        this.activeSkill = null;
        this.frozenPlayer = null;
        this.frozenTurns = 0;
        this.protectedPieces = {1: [], 2: []};
        this.protectedTurns = {1: 0, 2: 0};
        this.moveFromPiece = null;
        this.shichahai = {1: [], 2: []};
        this.isAiThinking = false;
        this.player1Skills = this.generateSkills();
        this.player2Skills = this.generateSkills();
        
        document.getElementById('historyList').innerHTML = '';
        document.getElementById('gameMessage').textContent = '';
        document.getElementById('leftShichahai').innerHTML = '';
        document.getElementById('rightShichahai').innerHTML = '';
        document.getElementById('explosionAlert').classList.remove('show');
        document.getElementById('frozenEffect').classList.remove('show');
        this.clearConfetti();
        
        this.drawBoard();
        this.renderSkills();
        this.updateStatus();
    }
    
    // ========== AI相关方法 ==========
    
    aiMove() {
        if (this.isAiThinking) return;
        this.isAiThinking = true;
        this.showMessage('电脑思考中...');
        
        setTimeout(() => {
            // 30%概率使用技能
            if (Math.random() < 0.3) {
                const skillUsed = this.aiUseSkill();
                if (skillUsed) {
                    this.isAiThinking = false;
                    return;
                }
            }
            
            // 正常落子
            const move = this.findBestMove();
            if (move) {
                this.placePiece(move.x, move.y);
            }
            this.isAiThinking = false;
        }, 600 + Math.random() * 400);
    }
    
    aiUseSkill() {
        const skills = this.player2Skills;
        const available = skills.filter((s) => {
            if (s.usesLeft <= 0) return false;
            if (s.id === 'MIGHTY_POWER' && !this.hasThreeOrFourInRow(this.aiPlayer)) return false;
            return ['THUNDER', 'POLAR_REVERSE', 'CALM_WATER', 'MIGHTY_POWER'].includes(s.id);
        });
        
        if (available.length === 0) return false;
        
        const skill = available[Math.floor(Math.random() * available.length)];
        this.useSkill(this.aiPlayer, skills.indexOf(skill));
        return true;
    }
    
    findBestMove() {
        let move = this.findWinningMove(this.aiPlayer);
        if (move) return move;
        
        const opponent = this.aiPlayer === 1 ? 2 : 1;
        move = this.findWinningMove(opponent);
        if (move) return move;
        
        move = this.findAttackMove(this.aiPlayer);
        if (move) return move;
        
        return this.findRandomMove();
    }
    
    findWinningMove(player) {
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] === 0) {
                    this.board[i][j] = player;
                    const isWin = this.checkWin(i, j);
                    this.board[i][j] = 0;
                    if (isWin) return {x: i, y: j};
                }
            }
        }
        return null;
    }
    
    findAttackMove(player) {
        const moves = [];
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] === 0) {
                    const score = this.evaluatePosition(i, j, player);
                    if (score > 0) {
                        moves.push({x: i, y: j, score: score});
                    }
                }
            }
        }
        
        if (moves.length > 0) {
            moves.sort((a, b) => b.score - a.score);
            return moves[0];
        }
        return null;
    }
    
    evaluatePosition(x, y, player) {
        let score = 0;
        const opponent = player === 1 ? 2 : 1;
        const directions = [
            [[0, 1], [0, -1]],
            [[1, 0], [-1, 0]],
            [[1, 1], [-1, -1]],
            [[1, -1], [-1, 1]]
        ];
        
        this.board[x][y] = player;
        
        for (let dir of directions) {
            let myCount = 1;
            let myBlocked = 0;
            
            for (let [dx, dy] of dir) {
                let nx = x + dx, ny = y + dy;
                while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE && this.board[nx][ny] === player) {
                    myCount++;
                    nx += dx;
                    ny += dy;
                }
                if (nx < 0 || nx >= BOARD_SIZE || ny < 0 || ny >= BOARD_SIZE || this.board[nx][ny] === opponent) {
                    myBlocked++;
                }
            }
            
            if (myCount >= 5) score += 100000;
            else if (myCount === 4) {
                if (myBlocked === 0) score += 10000;
                else if (myBlocked === 1) score += 1000;
            }
            else if (myCount === 3) {
                if (myBlocked === 0) score += 1000;
                else if (myBlocked === 1) score += 100;
            }
            else if (myCount === 2) {
                if (myBlocked === 0) score += 100;
                else if (myBlocked === 1) score += 10;
            }
        }
        
        this.board[x][y] = opponent;
        for (let dir of directions) {
            let oppCount = 1;
            for (let [dx, dy] of dir) {
                let nx = x + dx, ny = y + dy;
                while (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE && this.board[nx][ny] === opponent) {
                    oppCount++;
                    nx += dx;
                    ny += dy;
                }
            }
            if (oppCount >= 4) score += 5000;
            else if (oppCount === 3) score += 500;
        }
        
        this.board[x][y] = 0;
        
        const centerDist = Math.abs(x - 7) + Math.abs(y - 7);
        score += (14 - centerDist) * 2;
        
        for (let dx = -2; dx <= 2; dx++) {
            for (let dy = -2; dy <= 2; dy++) {
                const nx = x + dx, ny = y + dy;
                if (nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE) {
                    if (this.board[nx][ny] === player) score += 5;
                    if (this.board[nx][ny] === opponent) score += 3;
                }
            }
        }
        
        return score;
    }
    
    findRandomMove() {
        const empty = [];
        for (let i = 0; i < BOARD_SIZE; i++) {
            for (let j = 0; j < BOARD_SIZE; j++) {
                if (this.board[i][j] === 0) {
                    const centerDist = Math.abs(i - 7) + Math.abs(j - 7);
                    const weight = centerDist < 5 ? 3 : 1;
                    for (let w = 0; w < weight; w++) {
                        empty.push({x: i, y: j});
                    }
                }
            }
        }
        return empty.length > 0 ? empty[Math.floor(Math.random() * empty.length)] : null;
    }
}

window.onload = () => {
    new Game();
};
