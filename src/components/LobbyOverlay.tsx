import { Crosshair, Loader2, LogIn, PlusCircle, Target, User, Users } from 'lucide-react';
import { useState } from 'react';
import { normalizeRoomCode } from '../game/network';
import type { StageId } from '../game/types';
import { STAGE_OPTIONS } from '../game/weaponsData';

interface LobbyOverlayProps {
  username: string;
  onUsernameChange: (name: string) => void;
  initialRoomCode: string;
  connecting: boolean;
  error: string | null;
  onCreateRoom: (opts: { stageId: StageId; maxPlayers: number; scoreLimit: number }) => void;
  onJoinRoom: (roomCode: string) => void;
  onSoloPractice: () => void;
}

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
  const [stageId, setStageId] = useState<StageId>('factory');
  const [maxPlayers, setMaxPlayers] = useState<number>(3);
  const [scoreLimit, setScoreLimit] = useState<number>(15);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);

  const validName = username.trim().length >= 1;
  const validJoinCode = normalizeRoomCode(joinCode).length >= 4;

  return (
    <div className="fixed inset-0 z-30 flex items-start sm:items-center justify-center bg-[#0d0a16]/85 backdrop-blur-md p-2.5 sm:p-4 overflow-y-auto touch-pan-y">
      <div className="w-full max-w-3xl my-auto bg-[#161224]/95 border border-white/15 rounded-2xl shadow-2xl p-4 sm:p-6 md:p-8 text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/10">
          <div>
            <div className="text-[11px] font-mono-tabular font-bold tracking-widest text-[#4fd1c5]">
              TACTICAL RANGE 3D // FREE-FOR-ALL ARENA
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white mt-0.5">
              マルチプレイヤー個人戦ロビー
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
        <div className="mt-5">
          <label
            htmlFor="fps-username-input"
            className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-300 mb-2"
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
          <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-red-500/15 border border-red-400/40 text-xs font-semibold text-red-200">
            {error}
          </div>
        )}

        {/* Step 2: Create or Join Room */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Create Room Card */}
          <div className="bg-[#110e1b] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <PlusCircle className="w-4 h-4 text-[#4fd1c5]" />
                <span>2A. ルームを作成（個人戦）</span>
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
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 mb-1.5">
                    <Users className="w-3 h-3" />
                    <span>最大人数</span>
                  </div>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full bg-[#1a1529] border border-white/15 rounded-md px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#4fd1c5]"
                  >
                    <option value={2}>2人 (1v1)</option>
                    <option value={3}>3人 (1v1v1)</option>
                    <option value={4}>4人 (個人戦)</option>
                    <option value={6}>6人 (個人戦)</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 mb-1.5">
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
                    <option value={0}>無制限</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!validName || connecting}
              onClick={() => onCreateRoom({ stageId, maxPlayers, scoreLimit })}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#4fd1c5] hover:bg-[#6ae0d5] disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
              <span>ルームを作成</span>
            </button>
          </div>

          {/* Join Room Card */}
          <div className="bg-[#110e1b] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <LogIn className="w-4 h-4 text-amber-400" />
                <span>2B. ルームに参加</span>
              </div>

              <div>
                <label
                  htmlFor="fps-room-code-input"
                  className="block text-[11px] font-semibold text-slate-400 mb-1.5"
                >
                  ルームコード（6桁）
                </label>
                <input
                  id="fps-room-code-input"
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  placeholder="例: K7P9M2"
                  className="w-full bg-[#1a1529] border border-white/15 focus:border-amber-400 focus:outline-none rounded-lg px-3.5 py-2.5 text-base font-mono-tabular font-extrabold tracking-[0.25em] text-amber-300 uppercase placeholder:tracking-normal placeholder:text-slate-500 placeholder:font-sans placeholder:text-xs"
                />
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                ホストから共有された招待URLを開くか、ルームコードを入力して1v1・1v1v1の個人戦に参加できます。
              </p>
            </div>

            <button
              type="button"
              disabled={!validName || !validJoinCode || connecting}
              onClick={() => onJoinRoom(normalizeRoomCode(joinCode))}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>ルームに参加</span>
            </button>
          </div>
        </div>

        {/* Footer Note */}
        <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>GitHub Pages 静的ホスティング対応（サーバー不要・WebRTC P2P 直接通信）</span>
          <span className="font-mono-tabular">PC: WASD/Shift/R · スマホ: 画面タッチ操作対応</span>
        </div>
      </div>
    </div>
  );
}
