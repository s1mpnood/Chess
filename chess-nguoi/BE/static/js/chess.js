let socket;
let currentUser = null;
let currentRoom = null;
let currentColor = null;
let selectedSquare = null;
let gameBoard = null;
let isConnected = false;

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
        
        showScreen('gameScreen');
        document.getElementById('gameRoomId').textContent = currentRoom;
        
        // Update player names
        if (currentColor === 'white') {
            document.getElementById('whitePlayerName').textContent = currentUser.name;
        } else {
            document.getElementById('blackPlayerName').textContent = currentUser.name;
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
        addMoveToHistory(data.from, data.to);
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
    showScreen('roomScreen');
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
    showScreen('roomScreen');
}

function logout() {
    currentUser = null;
    currentRoom = null;
    localStorage.removeItem('user');
    if (socket && isConnected) {
        socket.disconnect();
    }
    location.reload();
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
        player_name: currentUser.name
    });

    document.getElementById('displayRoomId').textContent = roomId;
    document.getElementById('roomInfo').classList.remove('hidden');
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
        player_name: currentUser.name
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
    // Check if it's player's turn
    if (gameBoard.turn !== currentColor) {
        showNotification('Không phải lượt của bạn!');
        return;
    }

    // Check if game is still active
    if (gameBoard.is_checkmate || gameBoard.is_stalemate) {
        showNotification('Trò chơi đã kết thúc!');
        return;
    }

    if (selectedSquare === null) {
        // Select a piece
        if (piece && isPieceOwner(piece)) {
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

function isPieceOwner(piece) {
    const whiteSymbols = ['♙', '♘', '♗', '♖', '♕', '♔'];
    const blackSymbols = ['♟', '♞', '♝', '♜', '♛', '♚'];
    
    if (currentColor === 'white') {
        return whiteSymbols.includes(piece);
    } else {
        return blackSymbols.includes(piece);
    }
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

function addMoveToHistory(from, to) {
    const movesList = document.getElementById('movesList');
    const moveItem = document.createElement('div');
    moveItem.className = 'move-item';
    const moveNumber = Math.floor(movesList.children.length / 2) + 1;
    moveItem.textContent = `${moveNumber}. ${from.toUpperCase()} → ${to.toUpperCase()}`;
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
        socket.disconnect();
        currentRoom = null;
        currentColor = null;
        setTimeout(() => {
            showScreen('roomScreen');
            location.reload();
        }, 500);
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
        currentUser = JSON.parse(savedUser);
        showScreen('roomScreen');
    } else {
        showScreen('authScreen');
    }
    
    initSocket();
});
