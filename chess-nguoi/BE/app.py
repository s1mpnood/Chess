from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room, rooms
import chess
import json
from datetime import datetime
import os
import random

app = Flask(__name__, template_folder='templates', static_folder='static')
app.config['SECRET_KEY'] = 'chess_game_secret_key_2024'
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# Store all active games
games = {}
room_players = {}

class ChessGame:
    def __init__(self, room_id, game_mode='online', ai_difficulty='medium'):
        self.room_id = room_id
        self.board = chess.Board()
        self.white_player = None
        self.black_player = None
        self.current_turn = 'white'
        self.moves_history = []
        self.game_status = 'waiting'
        self.game_mode = game_mode
        self.ai_difficulty = ai_difficulty  # 'easy', 'medium', 'hard'
        
    def make_move(self, from_square, to_square, promotion='q'):
        try:
            # Handle promotion
            uci_move = from_square + to_square
            if len(to_square) == 2 and promotion:
                # Check if it's a pawn promotion
                piece = self.board.piece_at(chess.parse_square(from_square))
                if piece and piece.piece_type == chess.PAWN:
                    to_rank = int(to_square[1])
                    if to_rank == 8 or to_rank == 1:
                        uci_move += promotion
            
            move = chess.Move.from_uci(uci_move)
            if move in self.board.legal_moves:
                self.board.push(move)
                self.moves_history.append({
                    'from': from_square,
                    'to': to_square,
                    'promotion': promotion if len(uci_move) > 4 else None,
                    'time': datetime.now().isoformat()
                })
                self.current_turn = 'black' if self.current_turn == 'white' else 'white'
                return True
            return False
        except Exception as e:
            print(f"Move error: {e}")
            return False
    
    def evaluate_board(self):
        """Evaluate board position with improved heuristics"""
        if self.board.is_checkmate():
            return -10000 if self.board.turn else 10000
        if self.board.is_stalemate() or self.board.is_insufficient_material():
            return 0
        
        piece_values = {
            chess.PAWN: 100,
            chess.KNIGHT: 320,
            chess.BISHOP: 330,
            chess.ROOK: 500,
            chess.QUEEN: 900,
            chess.KING: 20000
        }
        
        # Piece-square tables for positional evaluation
        pawn_table = [
            0,  0,  0,  0,  0,  0,  0,  0,
            50, 50, 50, 50, 50, 50, 50, 50,
            10, 10, 20, 30, 30, 20, 10, 10,
            5,  5, 10, 25, 25, 10,  5,  5,
            0,  0,  0, 20, 20,  0,  0,  0,
            5, -5,-10,  0,  0,-10, -5,  5,
            5, 10, 10,-20,-20, 10, 10,  5,
            0,  0,  0,  0,  0,  0,  0,  0
        ]
        
        knight_table = [
            -50,-40,-30,-30,-30,-30,-40,-50,
            -40,-20,  0,  0,  0,  0,-20,-40,
            -30,  0, 10, 15, 15, 10,  0,-30,
            -30,  5, 15, 20, 20, 15,  5,-30,
            -30,  0, 15, 20, 20, 15,  0,-30,
            -30,  5, 10, 15, 15, 10,  5,-30,
            -40,-20,  0,  5,  5,  0,-20,-40,
            -50,-40,-30,-30,-30,-30,-40,-50
        ]
        
        score = 0
        for square in chess.SQUARES:
            piece = self.board.piece_at(square)
            if piece:
                value = piece_values.get(piece.piece_type, 0)
                
                # Add positional bonus
                if piece.piece_type == chess.PAWN:
                    pos_value = pawn_table[square if piece.color == chess.WHITE else 63 - square]
                    value += pos_value
                elif piece.piece_type == chess.KNIGHT:
                    pos_value = knight_table[square if piece.color == chess.WHITE else 63 - square]
                    value += pos_value
                
                score += value if piece.color == chess.WHITE else -value
        
        # Mobility bonus
        if self.board.turn == chess.WHITE:
            score += len(list(self.board.legal_moves)) * 10
        else:
            score -= len(list(self.board.legal_moves)) * 10
        
        return score
    
    def minimax(self, depth, alpha, beta, maximizing):
        """Minimax algorithm with alpha-beta pruning"""
        if depth == 0 or self.board.is_game_over():
            return self.evaluate_board()
        
        legal_moves = list(self.board.legal_moves)
        
        # Move ordering - captures first for better pruning
        def move_priority(move):
            priority = 0
            if self.board.is_capture(move):
                priority += 100
            return priority
        
        legal_moves.sort(key=move_priority, reverse=True)
        
        if maximizing:
            max_eval = float('-inf')
            for move in legal_moves:
                self.board.push(move)
                eval_score = self.minimax(depth - 1, alpha, beta, False)
                self.board.pop()
                max_eval = max(max_eval, eval_score)
                alpha = max(alpha, eval_score)
                if beta <= alpha:
                    break
            return max_eval
        else:
            min_eval = float('inf')
            for move in legal_moves:
                self.board.push(move)
                eval_score = self.minimax(depth - 1, alpha, beta, True)
                self.board.pop()
                min_eval = min(min_eval, eval_score)
                beta = min(beta, eval_score)
                if beta <= alpha:
                    break
            return min_eval
    
    def get_ai_move(self):
        """Get AI move based on difficulty"""
        if self.board.is_game_over():
            return None
        
        legal_moves = list(self.board.legal_moves)
        
        # Easy mode - Random with slight preference for captures
        if self.ai_difficulty == 'easy':
            captures = [move for move in legal_moves if self.board.is_capture(move)]
            if captures and random.random() > 0.5:
                return str(random.choice(captures))
            return str(random.choice(legal_moves))
        
        # Medium mode - Depth 2 search
        elif self.ai_difficulty == 'medium':
            depth = 2
        # Hard mode - Depth 3 search
        else:  # hard
            depth = 3
        
        # Use minimax for medium and hard
        best_move = None
        best_value = float('-inf')
        alpha = float('-inf')
        beta = float('inf')
        
        # Move ordering for better performance
        def move_priority(move):
            priority = 0
            if self.board.is_capture(move):
                priority += 100
            if self.board.gives_check(move):
                priority += 50
            return priority
        
        legal_moves.sort(key=move_priority, reverse=True)
        
        for move in legal_moves:
            self.board.push(move)
            move_value = self.minimax(depth - 1, alpha, beta, False)
            self.board.pop()
            
            if move_value > best_value:
                best_value = move_value
                best_move = move
            
            alpha = max(alpha, move_value)
        
        return str(best_move) if best_move else str(random.choice(legal_moves))
    
    def get_board_fen(self):
        return self.board.fen()
    
    def get_game_state(self):
        return {
            'fen': self.board.fen(),
            'turn': self.current_turn,
            'is_check': self.board.is_check(),
            'is_checkmate': self.board.is_checkmate(),
            'is_stalemate': self.board.is_stalemate(),
            'legal_moves': [str(move) for move in self.board.legal_moves],
            'moves_history': self.moves_history,
            'game_status': self.game_status,
            'game_mode': self.game_mode
        }

@app.route('/')
def index():
    return render_template('index.html')

@socketio.on('connect')
def handle_connect():
    print(f"Client connected: {request.sid}")
    emit('connection_response', {'data': 'Connected to Chess Server'})

@socketio.on('disconnect')
def handle_disconnect():
    print(f"Client disconnected: {request.sid}")
    # Remove player from all rooms
    for room_id, players in list(room_players.items()):
        if request.sid in players:
            players.remove(request.sid)
            if room_id in games:
                socketio.emit('player_left', {'room_id': room_id}, room=room_id)
            if not players:
                del room_players[room_id]
                if room_id in games:
                    del games[room_id]

@socketio.on('join_room')
def on_join_room(data):
    room_id = data.get('room_id', '').strip()
    player_name = data.get('player_name', 'Anonymous')
    game_mode = data.get('game_mode', 'online')
    ai_difficulty = data.get('ai_difficulty', 'medium')
    
    if not room_id:
        emit('error', {'message': 'Room ID không được để trống'})
        return
    
    # Check if room exists or create new one
    if room_id not in games:
        games[room_id] = ChessGame(room_id, game_mode, ai_difficulty)
        room_players[room_id] = []
    
    game = games[room_id]
    
    # For AI and Local mode, only one connection needed
    if game_mode in ['ai', 'local']:
        if len(room_players[room_id]) >= 1:
            emit('error', {'message': 'Phòng đã có người chơi'})
            return
        
        join_room(room_id)
        room_players[room_id].append(request.sid)
        game.white_player = request.sid
        game.black_player = 'AI' if game_mode == 'ai' else 'Local'
        game.game_status = 'started'
        
        emit('room_joined', {
            'room_id': room_id,
            'player_color': 'white',
            'player_name': player_name,
            'game_state': game.get_game_state(),
            'ai_difficulty': ai_difficulty if game_mode == 'ai' else None
        })
        return
    
    # Online mode - need 2 players
    if len(room_players[room_id]) >= 2:
        emit('error', {'message': 'Phòng đã đầy (2 người chơi)'})
        return
    
    # Join the room
    join_room(room_id)
    room_players[room_id].append(request.sid)
    
    # Assign player color
    if game.white_player is None:
        game.white_player = request.sid
        player_color = 'white'
    else:
        game.black_player = request.sid
        player_color = 'black'
        game.game_status = 'started'
    
    # Send confirmation to joining player
    emit('room_joined', {
        'room_id': room_id,
        'player_color': player_color,
        'player_name': player_name,
        'game_state': game.get_game_state()
    })
    
    # Notify all players in room
    socketio.emit('player_joined', {
        'room_id': room_id,
        'player_color': player_color,
        'player_name': player_name,
        'total_players': len(room_players[room_id]),
        'game_state': game.get_game_state()
    }, room=room_id)

@socketio.on('make_move')
def on_make_move(data):
    room_id = data.get('room_id')
    from_square = data.get('from')
    to_square = data.get('to')
    promotion = data.get('promotion', 'q')
    
    if room_id not in games:
        emit('error', {'message': 'Phòng không tồn tại'})
        return
    
    game = games[room_id]
    
    # For local mode, allow both players to move
    if game.game_mode == 'local':
        pass  # No turn validation for local mode
    # For AI mode, only validate white player
    elif game.game_mode == 'ai':
        if game.current_turn == 'black':
            emit('error', {'message': 'Đang là lượt của AI'})
            return
    # For online mode, validate turn
    else:
        if game.current_turn == 'white' and request.sid != game.white_player:
            emit('error', {'message': 'Không phải lượt của bạn'})
            return
        
        if game.current_turn == 'black' and request.sid != game.black_player:
            emit('error', {'message': 'Không phải lượt của bạn'})
            return
    
    # Make the move
    if game.make_move(from_square, to_square, promotion):
        game_state = game.get_game_state()
        
        # Broadcast move to all players in the room
        socketio.emit('move_made', {
            'room_id': room_id,
            'from': from_square,
            'to': to_square,
            'game_state': game_state
        }, room=room_id)
        
        # If AI mode and it's AI's turn, make AI move
        if game.game_mode == 'ai' and game.current_turn == 'black' and not game.board.is_game_over():
            ai_move = game.get_ai_move()
            if ai_move:
                ai_from = ai_move[:2]
                ai_to = ai_move[2:4]
                ai_promotion = ai_move[4] if len(ai_move) > 4 else 'q'
                
                # Delay AI move slightly for better UX
                socketio.sleep(0.5)
                
                if game.make_move(ai_from, ai_to, ai_promotion):
                    socketio.emit('move_made', {
                        'room_id': room_id,
                        'from': ai_from,
                        'to': ai_to,
                        'game_state': game.get_game_state(),
                        'is_ai_move': True
                    }, room=room_id)
    else:
        emit('error', {'message': 'Nước đi không hợp lệ'})

@socketio.on('get_game_state')
def on_get_game_state(data):
    room_id = data.get('room_id')
    
    if room_id in games:
        game = games[room_id]
        emit('game_state', game.get_game_state())
    else:
        emit('error', {'message': 'Phòng không tồn tại'})

@socketio.on('reset_game')
def on_reset_game(data):
    room_id = data.get('room_id')
    
    if room_id in games:
        game = games[room_id]
        game.board = chess.Board()
        game.current_turn = 'white'
        game.moves_history = []
        
        socketio.emit('game_reset', {
            'room_id': room_id,
            'game_state': game.get_game_state()
        }, room=room_id)

@socketio.on('leave_room')
def on_leave_room(data):
    room_id = data.get('room_id')
    
    if not room_id:
        return
    
    # Remove player from room
    if room_id in room_players and request.sid in room_players[room_id]:
        room_players[room_id].remove(request.sid)
        leave_room(room_id)
        
        # Notify other players
        socketio.emit('player_left', {
            'room_id': room_id,
            'message': 'Người chơi đã rời phòng'
        }, room=room_id)
        
        # Clean up empty rooms
        if not room_players[room_id]:
            del room_players[room_id]
            if room_id in games:
                del games[room_id]
        # If only one player left in online mode, reset game status
        elif room_id in games and games[room_id].game_mode == 'online':
            game = games[room_id]
            game.game_status = 'waiting'
            if len(room_players[room_id]) == 1:
                # Reset player assignments
                game.white_player = room_players[room_id][0]
                game.black_player = None

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    socketio.run(app, host='0.0.0.0', port=port, debug=False)
