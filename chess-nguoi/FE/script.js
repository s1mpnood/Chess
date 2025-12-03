const socket = io(window.location.origin);
let gameState = null;
let currentPlayerColor = null;
let currentRoomId = null;
let selectedSquare = null;

// Piece symbols
const pieceMap = {
    'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
    'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
};

// Socket events
socket.on('connect', function() {
    showMessage('Đã kết nối đến máy chủ', 'success', 'loginSuccess');
});

socket.on('room_joined', function(data) {
    currentPlayerColor = data.player_color;
    currentRoomId = data.room_id;
    gameState = data.game_state;
    
    document.getElementById('loginPanel').style.display = 'none';
    document.getElementById('gameContainer').classList.add('active');
    document.getElementById('gameTitle').textContent = `Phòng: ${data.room_id} | Bạn chơi: ${currentPlayerColor === 'white' ? '♔ Trắng' : '♚ Đen'}`;
    
    updateBoard();
    updateStatus();
    showMessage(`Vào phòng thành công! Bạn chơi với màu ${currentPlayerColor}`, 'success', 'gameSuccess');
});

socket.on('player_joined', function(data) {
    gameState = data.game_state;
    updateBoard();
    updateStatus();
    showMessage(`${data.player_name} (${data.player_color}) đã vào phòng`, 'success', 'gameSuccess');
});

socket.on('move_made', function(data) {
    gameState = data.game_state;
    updateBoard();
    updateStatus();
    addMoveToHistory(data.from, data.to);
});

socket.on('game_reset', function(data) {
    gameState = data.game_state;
    selectedSquare = null;
    updateBoard();
    updateStatus();
    document.getElementById('movesList').innerHTML = '';
    showMessage('Trò chơi đã được đặt lại', 'success', 'gameSuccess');
});

socket.on('error', function(data) {
    showMessage(data.message, 'error', 'gameError');
});

socket.on('player_left', function(data) {
    showMessage('Người chơi khác đã rời phòng', 'error', 'gameError');
});

function joinGame() {
    const playerName = document.getElementById('playerName').value.trim();
    const roomId = document.getElementById('roomId').value.trim();

    if (!playerName) {
        showMessage('Vui lòng nhập tên', 'error', 'loginError');
        return;
    }

    if (!roomId) {
        showMessage('Vui lòng nhập ID phòng', 'error', 'loginError');
        return;
    }

    socket.emit('join_room', {
        room_id: roomId,
        player_name: playerName
    });
}

function resetGame() {
    if (confirm('Bạn có chắc chắn muốn chơi lại?')) {
        socket.emit('reset_game', { room_id: currentRoomId });
    }
}

function leaveGame() {
    if (confirm('Bạn có chắc chắn muốn rời phòng?')) {
        location.reload();
    }
}

function updateBoard() {
    const board = document.getElementById('chessboard');
    board.innerHTML = '';

    const fen = gameState.fen;
    const boardArray = fenToBoard(fen);

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement('div');
            const isLight = (row + col) % 2 === 0;
            square.className = `square ${isLight ? 'light' : 'dark'}`;
            
            const piece = boardArray[row][col];
            if (piece !== '.') {
                square.textContent = pieceMap[piece] || piece;
            }

            const squareNotation = String.fromCharCode(97 + col) + (8 - row);
            square.dataset.square = squareNotation;

            square.onclick = () => handleSquareClick(squareNotation, square);

            board.appendChild(square);
        }
    }
}

function updateStatus() {
    document.getElementById('currentTurn').textContent = 
        gameState.turn === 'white' ? '♔ Trắng' : '♚ Đen';

    const turnStatus = document.getElementById('turnStatus');
    if (gameState.turn === currentPlayerColor) {
        turnStatus.classList.add('active');
    } else {
        turnStatus.classList.remove('active');
    }

    // Update game status messages
    if (gameState.is_checkmate) {
        const winner = gameState.turn === 'white' ? 'Đen' : 'Trắng';
        showMessage(`🎉 Chiến thắng! ${winner} chiến thắng!`, 'success', 'gameSuccess');
    } else if (gameState.is_stalemate) {
        showMessage('🤝 Hòa! Không còn nước đi hợp lệ', 'success', 'gameSuccess');
    } else if (gameState.is_check) {
        showMessage('⚠️ Vua bị chiếu!', 'error', 'gameError');
    }
}

function handleSquareClick(squareNotation, squareElement) {
    if (gameState.turn !== currentPlayerColor) {
        showMessage('Chưa đến lượt của bạn', 'error', 'gameError');
        return;
    }

    if (!selectedSquare) {
        // Select a piece
        const piece = getPieceAt(squareNotation);
        if (piece && isMyPiece(piece)) {
            selectedSquare = squareNotation;
            squareElement.classList.add('selected');
            highlightPossibleMoves(squareNotation);
        }
    } else {
        // Make a move
        if (selectedSquare === squareNotation) {
            // Deselect
            clearHighlights();
            selectedSquare = null;
        } else {
            // Try to move
            makeMove(selectedSquare, squareNotation);
            clearHighlights();
            selectedSquare = null;
        }
    }
}

function highlightPossibleMoves(fromSquare) {
    const board = document.getElementById('chessboard');
    gameState.legal_moves.forEach(move => {
        if (move.substring(0, 2) === fromSquare) {
            const toSquare = move.substring(2, 4);
            const square = board.querySelector(`[data-square="${toSquare}"]`);
            if (square) {
                const piece = getPieceAt(toSquare);
                if (piece) {
                    square.classList.add('possible-move', 'capture');
                } else {
                    square.classList.add('possible-move');
                }
            }
        }
    });
}

function clearHighlights() {
    document.querySelectorAll('.square.selected, .square.possible-move').forEach(el => {
        el.classList.remove('selected', 'possible-move', 'capture');
    });
}

function makeMove(from, to) {
    socket.emit('make_move', {
        room_id: currentRoomId,
        from: from,
        to: to
    });
}

function getPieceAt(square) {
    const fen = gameState.fen;
    const boardArray = fenToBoard(fen);
    const col = square.charCodeAt(0) - 97;
    const row = 8 - parseInt(square[1]);
    return boardArray[row][col];
}

function isMyPiece(piece) {
    if (currentPlayerColor === 'white') {
        return piece === piece.toUpperCase();
    } else {
        return piece === piece.toLowerCase();
    }
}

function fenToBoard(fen) {
    const board = [];
    const fenBoard = fen.split(' ')[0];
    const rows = fenBoard.split('/');

    rows.forEach(row => {
        const boardRow = [];
        for (let char of row) {
            if (isNaN(char)) {
                boardRow.push(char);
            } else {
                for (let i = 0; i < parseInt(char); i++) {
                    boardRow.push('.');
                }
            }
        }
        board.push(boardRow);
    });

    return board;
}

function addMoveToHistory(from, to) {
    const movesList = document.getElementById('movesList');
    const moveNumber = Math.floor((gameState.moves_history.length) / 2) + 1;
    const moveItem = document.createElement('div');
    moveItem.className = 'move-item';
    moveItem.textContent = `${moveNumber}. ${from} → ${to}`;
    movesList.appendChild(moveItem);
    movesList.parentElement.scrollTop = movesList.parentElement.scrollHeight;
}

function showMessage(message, type, elementId) {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.classList.add('show');

    setTimeout(() => {
        element.classList.remove('show');
    }, 5000);
}

// Set default room ID
document.getElementById('roomId').value = 'room_' + Math.random().toString(36).substring(7);
