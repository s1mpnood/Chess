let socket;
let currentUser = null;
let currentRoom = null;
let currentColor = null;
let selectedSquare = null;
let gameBoard = null;
let isConnected = false;
let currentGameMode = null;
let selectedAIDifficulty = 'medium';

// Initialize Socket.IO connection
function initSocket() {
    socket = io();

    socket.on('connect', () => {
        console.log('Connected to server');
        isConnected = true;
    });

    socket.on('disconnect', () => {
        console.log('Disconnected from server');
        isConnected = false;
        showNotification('Mất kết nối với server!');
    });

    socket.on('connection_response', (data) => {
        console.log(data);
    });

    socket.on('room_joined', (data) => {
        currentRoom = data.room_id;
        currentColor = data.player_color;
        gameBoard = data.game_state;
        currentGameMode = gameBoard.game_mode;
        
        showScreen('gameScreen');
        
        // Update mode display
        const modeNames = {
            'ai': 'Máy vs Người',
            'local': 'Người vs Người (Cùng máy)',
            'online': 'Online'
        };
        
        let modeText = 'Chế độ: ' + modeNames[currentGameMode];
        if (currentGameMode === 'ai' && data.ai_difficulty) {
            const difficultyNames = {
                'easy': 'Dễ',
                'medium': 'Trung bình',
                'hard': 'Khó'
            };
            modeText += ` (${difficultyNames[data.ai_difficulty]})`;
        }
        document.getElementById('gameModeDisplay').textContent = modeText;
        
        // Update player names
        document.getElementById('whitePlayerName').textContent = currentUser.name;
        if (currentGameMode === 'ai') {
            const aiNames = {
                'easy': 'AI (Dễ)',
                'medium': 'AI (Trung bình)',
                'hard': 'AI (Khó)'
            };
            document.getElementById('blackPlayerName').textContent = aiNames[data.ai_difficulty] || 'AI';
        } else if (currentGameMode === 'local') {
            document.getElementById('blackPlayerName').textContent = 'Người chơi 2';
        } else {
            document.getElementById('blackPlayerName').textContent = 'Đang chờ...';
        }
        
        updateBoard();
        updateTurn();
    });

    socket.on('player_joined', (data) => {
        console.log('Player joined:', data);
        gameBoard = data.game_state;
        
        // Update opponent name
        if (data.player_color !== currentColor) {
            if (data.player_color === 'white') {
                document.getElementById('whitePlayerName').textContent = data.player_name;
            } else {
                document.getElementById('blackPlayerName').textContent = data.player_name;
            }
        }
        
        updateBoard();
        updateTurn();
        
        if (data.total_players === 2) {
            showNotification('Đã đủ 2 người chơi! Trò chơi bắt đầu!');
        }
    });

    socket.on('move_made', (data) => {
        gameBoard = data.game_state;
        updateBoard();
        updateTurn();
        addMoveToHistory(data.from, data.to, data.is_ai_move);
    });

    socket.on('game_reset', (data) => {
        gameBoard = data.game_state;
        selectedSquare = null;
        updateBoard();
        updateTurn();
        document.getElementById('movesList').innerHTML = '';
        showNotification('Trò chơi đã được bắt đầu lại!');
    });

    socket.on('player_left', (data) => {
        showNotification('Người chơi khác đã rời phòng!');
    });

    socket.on('error', (data) => {
        showNotification('Lỗi: ' + data.message);
    });

    socket.on('game_state', (data) => {
        gameBoard = data;
        updateBoard();
    });
}

// Auth Functions
function switchTab(tab) {
    document.querySelectorAll('.form-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById(tab + 'Form').classList.add('active');
    event.target.classList.add('active');
}

function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();

    if (!email || !password) {
        showNotification('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    currentUser = {
        name: email.split('@')[0],
        email: email
    };

    localStorage.setItem('user', JSON.stringify(currentUser));
    showScreen('modeScreen');
}

function handleRegister() {
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value.trim();
    const confirm = document.getElementById('registerConfirm').value.trim();

    if (!name || !email || !password || !confirm) {
        showNotification('Vui lòng điền đầy đủ thông tin!');
        return;
    }

    if (password !== confirm) {
        showNotification('Mật khẩu không khớp!');
        return;
    }

    currentUser = {
        name: name,
        email: email
    };

    localStorage.setItem('user', JSON.stringify(currentUser));
    showScreen('modeScreen');
}

function logout() {
    if (confirm('Bạn có chắc muốn đăng xuất?')) {
        // Disconnect socket first
        if (socket && isConnected) {
            socket.disconnect();
        }
        
        // Clear all game state
        currentUser = null;
        currentRoom = null;
        currentColor = null;
        currentGameMode = null;
        selectedAIDifficulty = 'medium';
        selectedSquare = null;
        gameBoard = null;
        
        // Clear localStorage
        localStorage.removeItem('user');
        
        // Clear all input fields
        document.getElementById('loginEmail').value = '';
        document.getElementById('loginPassword').value = '';
        document.getElementById('registerName').value = '';
        document.getElementById('registerEmail').value = '';
        document.getElementById('registerPassword').value = '';
        document.getElementById('registerConfirm').value = '';
        document.getElementById('roomIdInput').value = '';
        
        // Hide room info
        document.getElementById('roomInfo').classList.add('hidden');
        
        // Clear moves history
        const movesList = document.getElementById('movesList');
        if (movesList) {
            movesList.innerHTML = '';
        }
        
        // Show auth screen
        showScreen('authScreen');
        
        // Reinitialize socket connection
        setTimeout(() => {
            initSocket();
        }, 300);
    }
}

// Mode Selection Functions
function showAIDifficulty() {
    showScreen('aiDifficultyScreen');
}

function selectAIDifficulty(difficulty) {
    selectedAIDifficulty = difficulty;
    selectMode('ai');
}

function selectMode(mode) {
    if (!isConnected) {
        showNotification('Đang kết nối đến server...');
        setTimeout(() => {
            if (isConnected) {
                selectMode(mode);
            }
        }, 1000);
        return;
    }
    
    currentGameMode = mode;
    
    if (mode === 'online') {
        showScreen('roomScreen');
    } else {
        // For AI and Local modes, create a room automatically
        const roomId = 'GAME_' + Math.random().toString(36).substr(2, 9).toUpperCase();
        
        socket.emit('join_room', {
            room_id: roomId,
            player_name: currentUser.name,
            game_mode: mode,
            ai_difficulty: mode === 'ai' ? selectedAIDifficulty : null
        });
    }
}

function backToModeSelection() {
    // Clear room info
    document.getElementById('roomInfo').classList.add('hidden');
    document.getElementById('roomIdInput').value = '';
    
    // Reset game state if in a room
    if (currentRoom) {
        if (socket && isConnected) {
            socket.emit('leave_room', { room_id: currentRoom });
        }
        currentRoom = null;
        currentColor = null;
        currentGameMode = null;
        selectedSquare = null;
        gameBoard = null;
    }
    
    // Show mode selection screen
    showScreen('modeScreen');
}

// Room Functions
function createRoom() {
    if (!isConnected) {
        showNotification('Đang kết nối đến server...');
        return;
    }

    const roomId = 'ROOM_' + Math.random().toString(36).substr(2, 9).toUpperCase();
    
    socket.emit('join_room', {
        room_id: roomId,
        player_name: currentUser.name,
        game_mode: 'online'
    });

    document.getElementById('displayRoomId').textContent = roomId;
    document.getElementById('roomInfo').classList.remove('hidden');
    
    // Try to get local IP (won't work for actual IP, just show instruction)
    document.getElementById('localIP').textContent = 'http://[IP của bạn]:5000';
}

function joinRoom() {
    if (!isConnected) {
        showNotification('Đang kết nối đến server...');
        return;
    }

    const roomId = document.getElementById('roomIdInput').value.trim().toUpperCase();

    if (!roomId) {
        showNotification('Vui lòng nhập ID phòng!');
        return;
    }

    socket.emit('join_room', {
        room_id: roomId,
        player_name: currentUser.name,
        game_mode: 'online'
    });
}

function copyRoomId() {
    const roomId = document.getElementById('displayRoomId').textContent;
    navigator.clipboard.writeText(roomId).then(() => {
        showNotification('Đã copy ID phòng!');
    }).catch(() => {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = roomId;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showNotification('Đã copy ID phòng!');
    });
}

// Game Functions
function updateBoard() {
    if (!gameBoard) return;

    const board = document.getElementById('chessBoard');
    board.innerHTML = '';

    const fen = gameBoard.fen;
    const pieces = getPiecesFromFEN(fen);

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const squareName = getSquareName(row, col);
            const isLight = (row + col) % 2 === 0;

            const square = document.createElement('div');
            square.className = `chess-square ${isLight ? 'light' : 'dark'}`;
            square.dataset.square = squareName;
            
            if (selectedSquare === squareName) {
                square.classList.add('selected');
            }

            const piece = pieces[squareName] || '';
            square.textContent = piece;

            // Highlight legal moves
            if (selectedSquare && gameBoard.legal_moves) {
                const legalMoves = gameBoard.legal_moves.filter(move => 
                    move.startsWith(selectedSquare) && 
                    move.substring(selectedSquare.length).startsWith(squareName)
                );
                if (legalMoves.length > 0) {
                    square.classList.add('highlight');
                }
            }

            square.addEventListener('click', () => handleSquareClick(squareName, piece));
            board.appendChild(square);
        }
    }
}

function handleSquareClick(square, piece) {
    // For local mode, allow both players to move
    if (currentGameMode === 'local') {
        // No turn restriction for local mode
    } 
    // For AI and online modes, check turn
    else if (currentGameMode === 'ai') {
        if (gameBoard.turn !== 'white') {
            showNotification('Đang là lượt của AI!');
            return;
        }
    }
    else if (currentGameMode === 'online') {
        if (gameBoard.turn !== currentColor) {
            showNotification('Không phải lượt của bạn!');
            return;
        }
    }

    // Check if game is still active
    if (gameBoard.is_checkmate || gameBoard.is_stalemate) {
        showNotification('Trò chơi đã kết thúc!');
        return;
    }

    if (selectedSquare === null) {
        // Select a piece
        if (piece && canSelectPiece(piece)) {
            selectedSquare = square;
            updateBoard();
        }
    } else {
        // Move the piece or deselect
        if (square === selectedSquare) {
            selectedSquare = null;
            updateBoard();
        } else {
            makeMove(selectedSquare, square);
        }
    }
}

function canSelectPiece(piece) {
    const whiteSymbols = ['♙', '♘', '♗', '♖', '♕', '♔'];
    const blackSymbols = ['♟', '♞', '♝', '♜', 'q', 'k'];
    
    // For local mode, allow selecting pieces based on current turn
    if (currentGameMode === 'local') {
        if (gameBoard.turn === 'white') {
            return whiteSymbols.includes(piece);
        } else {
            return blackSymbols.includes(piece);
        }
    }
    
    // For AI mode, only white pieces
    if (currentGameMode === 'ai') {
        return whiteSymbols.includes(piece);
    }
    
    // For online mode, check color
    if (currentColor === 'white') {
        return whiteSymbols.includes(piece);
    } else {
        return blackSymbols.includes(piece);
    }
}

function makeMove(from, to) {
    socket.emit('make_move', {
        room_id: currentRoom,
        from: from,
        to: to,
        promotion: 'q' // Default to queen promotion
    });
    
    selectedSquare = null;
    updateBoard();
}

function getSquareName(row, col) {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const rank = 8 - row;
    return files[col] + rank;
}

function getPiecesFromFEN(fen) {
    const pieces = {};
    const boardPart = fen.split(' ')[0];
    const rows = boardPart.split('/');

    const pieceSymbols = {
        'P': '♙', 'N': '♘', 'B': '♗', 'R': '♖', 'Q': '♕', 'K': '♔',
        'p': '♟', 'n': '♞', 'b': '♝', 'r': '♜', 'q': '♛', 'k': '♚'
    };

    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    rows.forEach((row, rowIndex) => {
        let fileIndex = 0;
        for (let char of row) {
            if (isNaN(char)) {
                const squareName = files[fileIndex] + (8 - rowIndex);
                pieces[squareName] = pieceSymbols[char] || char;
                fileIndex++;
            } else {
                fileIndex += parseInt(char);
            }
        }
    });

    return pieces;
}

function updateTurn() {
    if (!gameBoard) return;

    const turnIndicator = document.getElementById('turnIndicator');
    if (gameBoard.turn === 'white') {
        turnIndicator.textContent = 'Lượt Trắng';
        turnIndicator.className = 'turn-indicator turn-white';
    } else {
        turnIndicator.textContent = 'Lượt Đen';
        turnIndicator.className = 'turn-indicator turn-black';
    }

    const statusDiv = document.getElementById('gameStatus');
    if (gameBoard.is_checkmate) {
        const winner = gameBoard.turn === 'white' ? 'Đen' : 'Trắng';
        statusDiv.textContent = `🏆 Chiếu tướng! ${winner} thắng!`;
        statusDiv.style.color = '#ff6b6b';
    } else if (gameBoard.is_stalemate) {
        statusDiv.textContent = '🤝 Hòa cờ!';
        statusDiv.style.color = '#ffa500';
    } else if (gameBoard.is_check) {
        statusDiv.textContent = '⚠️ Chiếu!';
        statusDiv.style.color = '#ffa500';
    } else {
        statusDiv.textContent = '';
    }
}

function addMoveToHistory(from, to, isAiMove) {
    const movesList = document.getElementById('movesList');
    const moveItem = document.createElement('div');
    moveItem.className = 'move-item';
    const moveNumber = Math.floor(movesList.children.length / 2) + 1;
    const aiLabel = isAiMove ? ' (AI)' : '';
    moveItem.textContent = `${moveNumber}. ${from.toUpperCase()} → ${to.toUpperCase()}${aiLabel}`;
    movesList.appendChild(moveItem);
    movesList.scrollTop = movesList.scrollHeight;
}

function resetGame() {
    if (!confirm('Bạn có chắc muốn chơi lại?')) return;
    
    socket.emit('reset_game', {
        room_id: currentRoom
    });
}

function leaveGame() {
    if (confirm('Bạn có chắc muốn rời phòng?')) {
        // Emit leave room event
        if (currentRoom && socket && isConnected) {
            socket.emit('leave_room', { room_id: currentRoom });
        }
        
        // Clear game state
        currentRoom = null;
        currentColor = null;
        selectedSquare = null;
        gameBoard = null;
        
        // Clear moves history
        const movesList = document.getElementById('movesList');
        if (movesList) {
            movesList.innerHTML = '';
        }
        
        // Go back to mode selection
        setTimeout(() => {
            showScreen('modeScreen');
        }, 300);
    }
}

// Utility Functions
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

function showNotification(message) {
    // Simple alert for now, you can replace with a nicer notification
    alert(message);
}

// Check user on page load
window.addEventListener('load', () => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            showScreen('modeScreen');
        } catch (e) {
            console.error('Error parsing saved user:', e);
            localStorage.removeItem('user');
            showScreen('authScreen');
        }
    } else {
        showScreen('authScreen');
    }
    
    initSocket();
});

// Handle page unload
window.addEventListener('beforeunload', () => {
    if (socket && isConnected && currentRoom) {
        socket.emit('leave_room', { room_id: currentRoom });
    }
});
