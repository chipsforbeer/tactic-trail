// Lichess puzzle themes worth showing, with a one-line lesson for each.

const THEMES: Record<string, [label: string, lesson: string]> = {
  fork: ['Fork', 'One piece attacks two targets at once — the opponent can only save one.'],
  pin: ['Pin', "A piece can't move without exposing something more valuable behind it."],
  skewer: ['Skewer', 'Attack a valuable piece; when it steps aside, take the piece behind it.'],
  discoveredAttack: ['Discovered attack', 'Moving one piece unmasks an attack by the piece behind it.'],
  doubleCheck: ['Double check', 'Two pieces give check at once, so the king has to move.'],
  xRayAttack: ['X-ray', 'A piece exerts its power through another piece on the same line.'],
  deflection: ['Deflection', 'Force a defender away from the square or piece it guards.'],
  attraction: ['Attraction', 'Lure an enemy piece — often the king — onto a fatal square.'],
  clearance: ['Clearance', 'Move a piece out of the way to open a line or square for another.'],
  interference: ['Interference', 'Drop a piece between an enemy piece and what it defends.'],
  intermezzo: ['In-between move', 'Before the expected recapture, insert a more forcing move.'],
  quietMove: ['Quiet move', 'No check, no capture — yet it sets up a threat that cannot be met.'],
  zugzwang: ['Zugzwang', 'Every move the opponent has makes their position worse.'],
  trappedPiece: ['Trapped piece', 'An enemy piece has no safe squares left. Go and win it.'],
  capturingDefender: ['Remove the defender', 'Take the piece that holds the position together.'],
  hangingPiece: ['Hanging piece', 'Something is undefended. Take it!'],
  sacrifice: ['Sacrifice', 'Give up material to get something bigger in return.'],
  promotion: ['Promotion', 'Push a pawn to the last rank and it becomes a new piece.'],
  underPromotion: ['Underpromotion', 'Promote to something other than a queen — here it is the only way.'],
  advancedPawn: ['Advanced pawn', 'A pawn close to promotion is worth far more than its size.'],
  exposedKing: ['Exposed king', 'The king has lost its shelter — go after it.'],
  kingsideAttack: ['Kingside attack', 'Pile up on the castled king.'],
  queensideAttack: ['Queenside attack', 'Pile up on the king that castled long.'],
  attackingF2F7: ['f2/f7 attack', 'f7 (or f2) is guarded only by the king — a classic target.'],
  defensiveMove: ['Defensive move', 'Find the precise move that parries the threat.'],
  equality: ['Save the game', "You're in trouble — find the only move that holds."],
  backRankMate: ['Back-rank mate', 'The king is walled in on its back rank by its own pawns.'],
  smotheredMate: ['Smothered mate', 'A knight mates a king boxed in by its own pieces.'],
  arabianMate: ['Arabian mate', 'Rook and knight team up to mate a king in the corner.'],
  anastasiaMate: ["Anastasia's mate", 'Knight and rook trap the king on the edge of the board.'],
  bodenMate: ["Boden's mate", 'Two bishops on crossing diagonals mate the king.'],
  doubleBishopMate: ['Double bishop mate', 'Two bishops on adjacent diagonals finish the king.'],
  dovetailMate: ['Dovetail mate', "The queen mates a king whose escape squares are blocked by its own pieces."],
  hookMate: ['Hook mate', 'Rook, knight and pawn combine to mate.'],
  killBoxMate: ['Kill box mate', 'Rook and queen box the king in.'],
  vukovicMate: ['Vukovic mate', 'Rook and knight mate the king on the edge.'],
  enPassant: ['En passant', 'The special pawn capture decides the game.'],
  castling: ['Castling', 'Castling is the key move.'],
};

export interface ThemeInfo {
  key: string;
  label: string;
  lesson: string;
}

/** Tactical themes of a puzzle (length, phase and eval tags are left out). */
export function themeInfo(themes: string[]): ThemeInfo[] {
  return themes.filter((t) => t in THEMES).map((t) => ({ key: t, label: THEMES[t][0], lesson: THEMES[t][1] }));
}
