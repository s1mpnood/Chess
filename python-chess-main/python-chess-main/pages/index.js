const socket = io('https://chess-backend.onrender.com');import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import styles from '../styles/chess.module.css';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

export default function Chess() {
  const [gameState, setGameState] = useState(null);
  const [currentPlayerColor, setCurrentPlayerColor] = useState(null);
  const [currentRoomId, setCurrentRoomId] = useState(null);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [roomId, setRoomId] = useState('room_' + Math.random().toString(36).substring(7));
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [movesHistory, setMovesHistory] = useState([]);
  const socketRef = useRef(null);
  const gameContainerRef = useRef(null);
  const loginPanelRef = useRef(null);

  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
    });

    socketRef.current.on('connect', () => {
      showMessage('Đã kết nối đến máy chủ', 'success');
    });

    socketRef.current.on('room_joined', (data) => {
      setCurrentPlayerColor(data.player_color);
      setCurrentRoomId(data.room_id);
      setGameState(data.game_state);
      loginPanelRef.current.style.display = 'none';
      gameContainerRef.current.classList.add('active');
      showMessage(`Vào phòng thành công! Bạn chơi với màu ${data.player_color}`, 'success');
    });

    socketRef.current.on('player_joined', (data) => {
      setGameState(data.game_state);
      showMessage(`${data.player_name} (${data.player_color}) đã vào phòng`, 'success');
    });

    socketRef.current.on('move_made', (data) => {
      setGameState(data.game_state);
      addMoveToHistory(data.from, data.to);
    });

    socketRef.current.on('game_reset', (data) => {
      setGameState(data.game_state);
      setSelectedSquare(null);
      setMovesHistory([]);
      showMessage('Trò chơi đã được đặt lại', 'success');
    });

    socketRef.current.on('error', (data) => {
      showMessage(data.message, 'error');
    });

    socketRef.current.on('player_left', () => {
      showMessage('Người chơi khác đã rời phòng', 'error');
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  const showMessage = (msg, type = 'error') => {
    if (type === 'error') {
      setError(msg);
      setTimeout(() => setError(''), 5000);
    } else {
      setSuccess(msg);
      setTimeout(() => setSuccess(''), 5000);
    }
  };

  const joinGame = () => {
    if (!playerName.trim()) {
      showMessage('Vui lòng nhập tên');
      return;
    }
    if (!roomId.trim()) {
      showMessage('Vui lòng nhập ID phòng');
      return;
    }
    
    socketRef.current.emit('join_room', {
      room_id: roomId.trim(),
      player_name: playerName.trim(),
    });
  };

  const resetGame = () => {
    if (confirm('Bạn có chắc chắn muốn chơi lại?')) {
      socketRef.current.emit('reset_game', { room_id: currentRoomId });
    }
  };

  const leaveGame = () => {
    if (confirm('Bạn có chắc chắn muốn rời phòng?')) {
      window.location.reload();
    }
  };

  const addMoveToHistory = (from, to) => {
    setMovesHistory(prev => [
      ...prev,
      `${Math.floor((prev.length + 1) / 2)}. ${from} → ${to}`
    ]);
  };

  const makeMove = (from, to) => {
    socketRef.current.emit('make_move', {
      room_id: currentRoomId,
      from: from,
      to: to
    });
  };

  const handleSquareClick = (squareNotation) => {
    if (!gameState || gameState.turn !== currentPlayerColor) {
      showMessage('Chưa đến lượt của bạn');
      return;
    }

    if (!selectedSquare) {
      setSelectedSquare(squareNotation);
    } else {
      if (selectedSquare === squareNotation) {
        setSelectedSquare(null);
      } else {
        makeMove(selectedSquare, squareNotation);
        setSelectedSquare(null);
      }
    }
  };

  const fenToBoard = (fen) => {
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
  };

  const pieceMap = {
    'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
    'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
  };

  const renderBoard = () => {
    if (!gameState) return null;

    const boardArray = fenToBoard(gameState.fen);
    const squares = [];

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const isLight = (row + col) % 2 === 0;
        const squareNotation = String.fromCharCode(97 + col) + (8 - row);
        const piece = boardArray[row][col];
        const isSelected = selectedSquare === squareNotation;

        squares.push(
          <div
            key={squareNotation}
            className={`${styles.square} ${isLight ? styles.light : styles.dark} ${isSelected ? styles.selected : ''}`}
            onClick={() => handleSquareClick(squareNotation)}
          >
            {piece !== '.' && pieceMap[piece]}
          </div>
        );
      }
    }

    return squares;
  };

  return (
    <div className={styles.container}>
      {/* Login Panel */}
      <div className={styles.loginPanel} ref={loginPanelRef}>
        <h2>🎮 Cờ Vua</h2>
        
        <div className={styles.formGroup}>
          <label>Tên của bạn:</label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Nhập tên..."
            maxLength="20"
            onKeyPress={(e) => e.key === 'Enter' && joinGame()}
          />
        </div>

        <div className={styles.formGroup}>
          <label>ID Phòng:</label>
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="Nhập hoặc tạo ID phòng..."
            maxLength="20"
          />
        </div>

        <button className={styles.btn} onClick={joinGame}>Vào Phòng</button>

        {error && <div className={styles.errorMessage}>{error}</div>}
        {success && <div className={styles.successMessage}>{success}</div>}

        <div className={styles.gameInfo}>
          💡 <strong>Hướng dẫn:</strong>
          <br />• Nhập ID phòng để tạo hoặc tham gia
          <br />• Chia sẻ ID phòng cho bạn bè
          <br />• Người thứ nhất là Trắng, người thứ hai là Đen
        </div>
      </div>

      {/* Game Board */}
      <div className={styles.gameBoardContainer} ref={gameContainerRef}>
        <div className={styles.boardHeader}>
          <h2>🎮 Trò Chơi Cờ Vua</h2>
          <p>Phòng: {currentRoomId} | Bạn chơi: {currentPlayerColor === 'white' ? '♔ Trắng' : '♚ Đen'}</p>
        </div>

        {gameState && (
          <>
            <div className={styles.gameStatus}>
              <div className={styles.statusItem}>
                <label>Lượt Chơi</label>
                <span className={gameState.turn === currentPlayerColor ? styles.active : ''}>
                  {gameState.turn === 'white' ? '♔ Trắng' : '♚ Đen'}
                </span>
              </div>
            </div>

            <div className={styles.chessboard}>
              {renderBoard()}
            </div>

            {error && <div className={styles.errorMessage}>{error}</div>}
            {success && <div className={styles.successMessage}>{success}</div>}

            {gameState.is_checkmate && (
              <div className={styles.successMessage}>
                🎉 Chiến thắng! {gameState.turn === 'white' ? 'Đen' : 'Trắng'} chiến thắng!
              </div>
            )}
            {gameState.is_stalemate && (
              <div className={styles.successMessage}>
                🤝 Hòa! Không còn nước đi hợp lệ
              </div>
            )}
            {gameState.is_check && (
              <div className={styles.errorMessage}>
                ⚠️ Vua bị chiếu!
              </div>
            )}

            <div className={styles.controls}>
              <button className={styles.btnControl} onClick={resetGame}>Chơi Lại</button>
              <button className={styles.btnControl} onClick={leaveGame}>Rời Phòng</button>
            </div>

            <div className={styles.movesHistory}>
              <h4>📝 Lịch Sử Nước Đi</h4>
              <div className={styles.movesList}>
                {movesHistory.map((move, idx) => (
                  <div key={idx} className={styles.moveItem}>{move}</div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
