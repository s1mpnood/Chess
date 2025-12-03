from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room, rooms
import chess
import json
from datetime import datetime
import os

app = Flask(__name__, template_folder='templates', static_folder='static')
app.config['SECRET_KEY'] = 'chess_game_secret_key_2024'
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# Store all active games
games = {}
room_players = {}

class ChessGame:
    def __init__(self, room_id):
        self.room_id = room_id
        self.board = chess.Board()
        self.white_player = None
        self.black_player = None
        self.current_turn = 'white'
        self.moves_history = []
        self.game_status = 'waiting'  # waiting, started, finished
        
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
            'game_status': self.game_status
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
    
    if not room_id:
        emit('error', {'message': 'Room ID không được để trống'})
        return
    
    # Check if room exists or create new one
    if room_id not in games:
        games[room_id] = ChessGame(room_id)
        room_players[room_id] = []
    
    # Check if room is full
    if len(room_players[room_id]) >= 2:
        emit('error', {'message': 'Phòng đã đầy (2 người chơi)'})
        return
    
    # Join the room
    join_room(room_id)
    room_players[room_id].append(request.sid)
    
    game = games[room_id]
    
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
    
    # Verify it's the correct player's turn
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

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    socketio.run(app, host='0.0.0.0', port=port, debug=False)
