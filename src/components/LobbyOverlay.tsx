import {
  Crosshair,
  Loader2,
  LogIn,
  PlusCircle,
  RefreshCw,
  Shield,
  Swords,
  Target,
  User,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { normalizeRoomCode, roomDirectory } from '../game/network';
import type { GameMode, PublicRoomListing, StageId } from '../game/types';
import { STAGE_OPTIONS } from '../game/weaponsData';

interface LobbyOverlayProps {
  username: string;
  onUsernameChange: (name: string) => void;
  initialRoomCode: string;
  connecting: boolean;
  error: string | null;
  onCreateRoom: (opts: {
    roomName: string;
    gameMode: GameMode;
    stageId: StageId;
    maxPlayers: number;
    scoreLimit: number;
  }) => void;
  onJoinRoom: (roomCode: string) => void;
  onSoloPractice: () => void;
}

const STAGE_LABEL_MAP = new Map(STAGE_OPTIONS.map((s) => [s.id, s.label]));

export function LobbyOverlay({
  username,
  onUsernameChange,
  initialRoomCode,
  connecting,
  error,
  onCreateRoom,
  onJoinRoom,
  onSoloPractice,
}: LobbyOverlayProps) {
  const [roomName, setRoomName] = useState<string>('');
  const [gameMode, setGameMode] = useState<GameMode>('team');
  const [stageId, setStageId] = useState<StageId>('factory');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [scoreLimit, setScoreLimit] = useState<number>(20);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [showCodeEntry, setShowCodeEntry] = useState<boolean>(Boolean(initialRoomCode));
  const [rooms, setRooms] = useState<PublicRoomListing[]>([]);

  useEffect(() => {
    const unsub = roomDirectory.subscribe((list) => {
      setRooms(list);
    });
    return unsub;
  }, []);

  const validName = username.trim().length >= 1;
  const validJoinCode = normalizeRoomCode(joinCode).length >= 4;
  const effectiveRoomName = roomName.trim() || `${username.trim() || 'Player'}のルーム`;

  return (
    <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#0d0a16]/85 backdrop-blur-md p-2.5 sm:p-4 overflow-y-auto touch-pan-y">
      <div className="w-full max-w-4xl my-auto bg-[#161224]/95 border border-white/15 rounded-2xl shadow-2xl p-4 sm:p-6 md:p-7 text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <div className="text-[11px] font-mono-tabular font-bold tracking-widest text-[#4fd1c5]">
              TACTICAL RANGE 3D // MULTIPLAYER ARENA
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white mt-0.5">
              マルチプレイヤー対戦ロビー
            </h1>
          </div>

          <button
            type="button"
            onClick={onSoloPractice}
            disabled={connecting}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#211c33] hover:bg-[#2b2442] border border-white/15 text-xs font-bold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Target className="w-3.5 h-3.5 text-amber-400" />
            <span>ソロ射撃練習</span>
          </button>
        </div>

        {/* Step 1: Username Setup */}
        <div className="mt-4">
          <label
            htmlFor="fps-username-input"
            className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-300 mb-1.5"
          >
            <User className="w-3.5 h-3.5 text-[#4fd1c5]" />
            <span>1. ユーザー名を設定</span>
          </label>
          <input
            id="fps-username-input"
            type="text"
            maxLength={16}
            value={username}
            onChange={(e) => onUsernameChange(e.target.value)}
            placeholder="プレイヤー名を入力（例: Viper_01）"
            className="w-full bg-[#0f0c18] border border-white/20 focus:border-[#4fd1c5] focus:outline-none rounded-lg px-4 py-2.5 text-sm font-bold text-white placeholder:text-slate-500"
          />
          {!validName && (
            <p className="mt-1.5 text-[11px] text-amber-300">
              ルームの作成・参加前にユーザー名を1文字以上入力してください。
            </p>
          )}
        </div>

        {error && (
          <div className="mt-3.5 px-3.5 py-2.5 rounded-lg bg-red-500/15 border border-red-400/40 text-xs font-semibold text-red-200">
            {error}
          </div>
        )}

        {/* Step 2: Create or Join Room */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Create Room Card */}
          <div className="bg-[#110e1b] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <PlusCircle className="w-4 h-4 text-[#4fd1c5]" />
                <span>2A. ルームを作成</span>
              </div>

              <div>
                <label
                  htmlFor="fps-room-name-input"
                  className="block text-[11px] font-semibold text-slate-400 mb-1"
                >
                  ルーム名（公開一覧に表示されます）
                </label>
                <input
                  id="fps-room-name-input"
                  type="text"
                  maxLength={24}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder={
                    username.trim()
                      ? `${username.trim()}のルーム`
                      : '例: みんなでチーム戦！'
                  }
                  className="w-full bg-[#1a1529] border border-white/15 focus:border-[#4fd1c5] focus:outline-none rounded-lg px-3 py-2 text-xs font-bold text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">対戦モード</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setGameMode('team');
                      if (maxPlayers === 3) setMaxPlayers(4);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                      gameMode === 'team'
                        ? 'bg-gradient-to-r from-rose-500 to-blue-500 text-white shadow-sm'
                        : 'bg-[#1a1529] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>チーム戦 (赤 vs 青)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameMode('ffa')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                      gameMode === 'ffa'
                        ? 'bg-[#4fd1c5] text-slate-950 shadow-sm'
                        : 'bg-[#1a1529] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>個人戦 (FFA)</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">ステージ</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {STAGE_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStageId(st.id)}
                      className={`py-1.5 px-1 rounded-md text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        stageId === st.id
                          ? 'bg-[#4fd1c5] text-slate-950'
                          : 'bg-[#1a1529] text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 mb-1">
                    <Users className="w-3 h-3" />
                    <span>最大人数</span>
                  </div>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full bg-[#1a1529] border border-white/15 rounded-md px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#4fd1c5]"
                  >
                    <option value={2}>{gameMode === 'team' ? '2人 (1v1)' : '2人 (1v1)'}</option>
                    {gameMode === 'ffa' && <option value={3}>3人 (個人戦)</option>}
                    <option value={4}>{gameMode === 'team' ? '4人 (2v2)' : '4人 (個人戦)'}</option>
                    <option value={6}>{gameMode === 'team' ? '6人 (3v3)' : '6人 (個人戦)'}</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 mb-1">
                    <Crosshair className="w-3 h-3" />
                    <span>勝利条件</span>
                  </div>
                  <select
                    value={scoreLimit}
                    onChange={(e) => setScoreLimit(Number(e.target.value))}
                    className="w-full bg-[#1a1529] border border-white/15 rounded-md px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#4fd1c5]"
                  >
                    <option value={10}>10 キル先取</option>
                    <option value={15}>15 キル先取</option>
                    <option value={20}>20 キル先取</option>
                    <option value={30}>30 キル先取</option>
                    <option value={0}>無制限</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!validName || connecting}
              onClick={() =>
                onCreateRoom({
                  roomName: effectiveRoomName,
                  gameMode,
                  stageId,
                  maxPlayers,
                  scoreLimit,
                })
              }
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#4fd1c5] hover:bg-[#6ae0d5] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
              <span>この名前でルーム作成</span>
            </button>
          </div>

          {/* Join Room List Card */}
          <div className="bg-[#110e1b] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2.5 min-h-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <LogIn className="w-4 h-4 text-amber-400" />
                  <span>2B. 作成されたルームに参加</span>
                </div>
                <button
                  type="button"
                  onClick={() => roomDirectory.refreshNow()}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-[#1a1529] hover:bg-[#251f3a] border border-white/15 text-[11px] font-bold text-slate-300 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 text-[#4fd1c5]" />
                  <span>更新</span>
                </button>
              </div>

              {/* Active Room List */}
              <div className="flex-1 min-h-[190px] max-h-[250px] overflow-y-auto space-y-2 pr-0.5">
                {rooms.length === 0 ? (
                  <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center bg-[#0d0a16]/70 border border-dashed border-white/10 rounded-lg p-4">
                    <Users className="w-6 h-6 text-slate-500 mb-2" />
                    <div className="text-xs font-bold text-slate-300">
                      参加可能なルームを探しています
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                      ホストがルームを作成するとここに表示され、押すだけで参加できます。
                    </p>
                  </div>
                ) : (
                  rooms.map((rm) => {
                    const isFull = rm.playerCount >= rm.maxPlayers;
                    const disabled = !validName || connecting || isFull;
                    const stageLabel = STAGE_LABEL_MAP.get(rm.stageId) ?? rm.stageId;
                    return (
                      <button
                        key={rm.roomCode}
                        type="button"
                        disabled={disabled}
                        onClick={() => onJoinRoom(rm.roomCode)}
                        className="w-full text-left bg-[#181327] hover:bg-[#221b38] hover:border-amber-400/60 disabled:opacity-60 border border-white/15 rounded-xl p-3 transition-all cursor-pointer disabled:cursor-not-allowed group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-extrabold text-white truncate">
                            {rm.roomName}
                          </span>
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              rm.gameMode === 'team'
                                ? 'bg-gradient-to-r from-rose-500/80 to-blue-500/80 text-white'
                                : 'bg-[#4fd1c5]/20 text-[#4fd1c5] border border-[#4fd1c5]/40'
                            }`}
                          >
                            {rm.gameMode === 'team' ? 'チーム戦' : '個人戦'}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-amber-300 font-bold">{stageLabel}</span>
                            <span className="text-slate-500">·</span>
                            <span className="truncate text-slate-400">Host: {rm.hostName}</span>
                            <span className="text-slate-500">·</span>
                            <span className="text-slate-400">
                              {rm.scoreLimit > 0 ? `${rm.scoreLimit}キル` : '無制限'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular font-bold text-slate-200">
                              {rm.playerCount}/{rm.maxPlayers}人
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-400 group-hover:bg-amber-300 text-slate-950 font-extrabold text-[10px]">
                              {isFull ? '満員' : connecting ? '接続中' : '参加'}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Optional direct code join */}
              <div className="pt-2 border-t border-white/10">
                {!showCodeEntry ? (
                  <button
                    type="button"
                    onClick={() => setShowCodeEntry(true)}
                    className="text-[11px] font-semibold text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    招待コードで直接参加する ▾
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      id="fps-room-code-input"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                      placeholder="コード入力 (例: K7P9M2)"
                      className="flex-1 min-w-0 bg-[#1a1529] border border-white/15 focus:border-amber-400 focus:outline-none rounded-lg px-3 py-1.5 text-xs font-mono-tabular font-extrabold tracking-widest text-amber-300 uppercase placeholder:tracking-normal placeholder:text-slate-500 placeholder:font-sans"
                    />
                    <button
                      type="button"
                      disabled={!validName || !validJoinCode || connecting}
                      onClick={() => onJoinRoom(normalizeRoomCode(joinCode))}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-xs cursor-pointer disabled:cursor-not-allowed"
                    >
                      参加
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>ルームを押すだけで参加可能（個人戦・チーム戦対応）</span>
          <span className="font-mono-tabular">PC: WASD/Shift/R · スマホ: 画面タッチ操作対応</span>
        </div>
      </div>
    </div>
  );
}
