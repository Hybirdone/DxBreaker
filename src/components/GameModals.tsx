import React from 'react';
import {
  Award,
  Check,
  Cloud,
  CloudOff,
  Lock,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { ACHIEVEMENTS, SKINS } from '../game/catalog';
import {
  DifficultyLevel,
  GameSettings,
  LeaderboardEntry,
  PaddleSpeedPreset,
  ParticleDensity,
  PlayerProfile,
  SkinId,
} from '../game/types';

export type ActiveModal = 'none' | 'settings' | 'hangar' | 'achievements' | 'cloud';

interface GameModalsProps {
  activeModal: ActiveModal;
  onClose: () => void;
  profile: PlayerProfile;
  onUpdateSettings: (next: GameSettings) => void;
  onSelectSkin: (skinId: SkinId) => void;
  onUnlockSkin: (skinId: SkinId) => void;
  userUid: string | null;
  userPhotoUrl: string | null;
  cloudSyncing: boolean;
  cloudMessage: string | null;
  lastSyncedAt: string | null;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSyncNow: () => void;
  onUpdateDisplayName: (name: string) => void;
  onRefreshLeaderboard: () => void;
}

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  rookie: 'Çaylak',
  classic: 'Klasik',
  master: 'Usta',
};

export const GameModals: React.FC<GameModalsProps> = ({
  activeModal,
  onClose,
  profile,
  onUpdateSettings,
  onSelectSkin,
  onUnlockSkin,
  userUid,
  cloudSyncing,
  cloudMessage,
  lastSyncedAt,
  leaderboard,
  leaderboardLoading,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncNow,
  onUpdateDisplayName,
  onRefreshLeaderboard,
}) => {
  const [draftName, setDraftName] = React.useState(profile.displayName);

  React.useEffect(() => {
    setDraftName(profile.displayName);
  }, [profile.displayName]);

  if (activeModal === 'none') return null;

  const s = profile.settings;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] bg-[#0b1222] border border-slate-700/80 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {activeModal === 'settings' && (
              <>
                <Settings className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-white">Oyun Ayarları</h2>
              </>
            )}
            {activeModal === 'hangar' && (
              <>
                <Palette className="w-5 h-5 text-sky-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-white">Hangar ve Kaplamalar</h2>
              </>
            )}
            {activeModal === 'achievements' && (
              <>
                <Award className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-white">Başarımlar</h2>
              </>
            )}
            {activeModal === 'cloud' && (
              <>
                <Cloud className="w-5 h-5 text-sky-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-white">
                  Bulut Kaydetme ve Liderlik Tablosu
                </h2>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6 text-sm">
          {activeModal === 'settings' && (
            <div className="space-y-5">
              {/* Ses ve Ambiyans */}
              <div className="space-y-4 pb-5 border-b border-slate-800">
                <h3 className="font-semibold text-slate-200">Ses ve Müzik</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center justify-between p-3 rounded-md bg-slate-900/80 border border-slate-800 cursor-pointer">
                    <span className="text-slate-200">Ses Efektleri</span>
                    <input
                      type="checkbox"
                      checked={s.soundEnabled}
                      onChange={(e) =>
                        onUpdateSettings({ ...s, soundEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-md bg-slate-900/80 border border-slate-800 cursor-pointer">
                    <span className="text-slate-200">Uzay Ambiyans Sentezi</span>
                    <input
                      type="checkbox"
                      checked={s.ambientEnabled}
                      onChange={(e) =>
                        onUpdateSettings({ ...s, ambientEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Ana Ses Seviyesi</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      %{Math.round(s.soundVolume * 100)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(s.soundVolume * 100)}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...s,
                        soundVolume: Number(e.target.value) / 100,
                      })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Görsel Efektler */}
              <div className="space-y-4 pb-5 border-b border-slate-800">
                <h3 className="font-semibold text-slate-200">Grafik ve Efektler</h3>
                <div className="space-y-2">
                  <span className="text-xs text-slate-400 block">
                    Kıvılcım ve Parçacık Yoğunluğu
                  </span>
                  <div className="grid grid-cols-3 gap-2 p-1 bg-slate-900 rounded-md border border-slate-800">
                    {(
                      [
                        { id: 'low', label: 'Düşük' },
                        { id: 'high', label: 'Yüksek' },
                        { id: 'ultra', label: 'Ultra' },
                      ] as Array<{ id: ParticleDensity; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...s, particlesDensity: opt.id })
                        }
                        className={`py-2 px-3 rounded text-xs font-medium transition-colors cursor-pointer ${
                          s.particlesDensity === opt.id
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center justify-between p-3 rounded-md bg-slate-900/80 border border-slate-800 cursor-pointer">
                    <span className="text-slate-200">Patlama Ekran Sarsıntısı</span>
                    <input
                      type="checkbox"
                      checked={s.shakeEnabled}
                      onChange={(e) =>
                        onUpdateSettings({ ...s, shakeEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-md bg-slate-900/80 border border-slate-800 cursor-pointer">
                    <span className="text-slate-200">FPS Göstergesi</span>
                    <input
                      type="checkbox"
                      checked={s.showFps}
                      onChange={(e) =>
                        onUpdateSettings({ ...s, showFps: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Oynanış ve Zorluk */}
              <div className="space-y-4">
                <h3 className="font-semibold text-slate-200">Oynanış ve Zorluk</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs text-slate-400 block">
                      Ok Tuşları Raket Hızı
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-md border border-slate-800">
                      {(
                        [
                          { id: 'slow', label: 'Yavaş' },
                          { id: 'normal', label: 'Normal' },
                          { id: 'fast', label: 'Hızlı' },
                        ] as Array<{ id: PaddleSpeedPreset; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ ...s, paddleSpeed: opt.id })
                          }
                          className={`py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                            s.paddleSpeed === opt.id
                              ? 'bg-sky-500 text-slate-950 font-semibold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs text-slate-400 block">
                      Zorluk Derecesi (Yeni Oyunda Geçerli)
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded-md border border-slate-800">
                      {(
                        [
                          { id: 'rookie', label: 'Çaylak' },
                          { id: 'classic', label: 'Klasik' },
                          { id: 'master', label: 'Usta' },
                        ] as Array<{ id: DifficultyLevel; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ ...s, difficulty: opt.id })
                          }
                          className={`py-1.5 px-2 rounded text-xs font-medium transition-colors cursor-pointer ${
                            s.difficulty === opt.id
                              ? 'bg-amber-500 text-slate-950 font-semibold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeModal === 'hangar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-300 pb-3 border-b border-slate-800">
                <span>
                  Tuğla kırarak ve bölüm geçerek Yıldız Kredisi kazanabilir, yeni metalik raket ve top görünümleri açabilirsin.
                </span>
                <span className="font-mono font-bold text-amber-400 whitespace-nowrap ml-3">
                  Kredi: {profile.credits}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {SKINS.map((skin) => {
                  const unlocked = profile.unlockedSkins.includes(skin.id);
                  const equipped = profile.equippedSkin === skin.id;
                  const canAfford = profile.credits >= skin.cost;

                  return (
                    <div
                      key={skin.id}
                      className={`p-4 rounded-lg border flex flex-col justify-between gap-4 ${
                        equipped
                          ? 'bg-slate-900 border-amber-500/70'
                          : 'bg-slate-900/60 border-slate-800'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold text-white">{skin.name}</h3>
                          <span className="text-xs font-mono text-slate-400">
                            {equipped
                              ? 'Kullanımda'
                              : unlocked
                                ? 'Açık'
                                : `${skin.cost} Kredi`}
                          </span>
                        </div>

                        {/* Live Metallic Paddle Preview */}
                        <div className="h-10 rounded bg-[#060a15] border border-slate-800 flex items-center justify-center px-6">
                          <div
                            className="w-full h-3.5 rounded-md relative flex items-center justify-between overflow-hidden"
                            style={{
                              background: `linear-gradient(180deg, ${skin.paddleTop}, ${skin.paddleMid}, ${skin.paddleBot})`,
                            }}
                          >
                            <span
                              className="w-3 h-full block"
                              style={{
                                background: `linear-gradient(180deg, ${skin.capTop}, ${skin.capBot})`,
                              }}
                            />
                            <span
                              className="w-7 h-1 rounded-sm"
                              style={{ backgroundColor: skin.coreColor }}
                            />
                            <span
                              className="w-3 h-full block"
                              style={{
                                background: `linear-gradient(180deg, ${skin.capTop}, ${skin.capBot})`,
                              }}
                            />
                          </div>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">
                          {skin.description}
                        </p>
                      </div>

                      <div>
                        {equipped ? (
                          <button
                            type="button"
                            disabled
                            className="w-full py-2 px-3 rounded-md bg-slate-800 text-amber-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <Check className="w-4 h-4" />
                            <span>Seçili Görünüm</span>
                          </button>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => onSelectSkin(skin.id)}
                            className="w-full py-2 px-3 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Donan
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onUnlockSkin(skin.id)}
                            className={`w-full py-2 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                              canAfford
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{skin.cost} Kredi ile Aç</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeModal === 'achievements' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-slate-800">
                <span>Açılan Başarımlar</span>
                <span className="font-mono font-bold text-slate-200 tabular-nums">
                  {profile.unlockedAchievements.length} / {ACHIEVEMENTS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = profile.unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-md border flex items-start gap-3 ${
                        unlocked
                          ? 'bg-slate-900 border-amber-500/40'
                          : 'bg-slate-900/40 border-slate-800/80 opacity-75'
                      }`}
                    >
                      <Award
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          unlocked ? 'text-amber-400' : 'text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-100 truncate">
                            {ach.title}
                          </p>
                          <span className="text-xs font-mono text-amber-300 shrink-0">
                            +{ach.rewardCredits} Kredi
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{ach.description}</p>
                        <p className="text-xs text-slate-500">
                          {unlocked ? 'Tamamlandı' : 'Kilitli'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeModal === 'cloud' && (
            <div className="space-y-6">
              {/* Cloud Auth & Sync Card */}
              <div className="p-4 rounded-lg bg-slate-900/80 border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {userUid ? (
                      <Cloud className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <CloudOff className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    )}
                    <div>
                      <p className="font-semibold text-white">
                        {userUid ? 'Google Bulut Hesabı Bağlı' : 'Yerel Mod (Bulut Bağlı Değil)'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {userUid
                          ? lastSyncedAt
                            ? `Son senkronizasyon: ${lastSyncedAt}`
                            : 'İlerlemeniz, ayarlarınız ve rekorlarınız bulutta güvenle saklanıyor.'
                          : 'İlerlemenizi ve rekorlarınızı cihazlar arasında kaydetmek için Google ile giriş yapın.'}
                      </p>
                    </div>
                  </div>

                  {userUid ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={cloudSyncing}
                        onClick={onSyncNow}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`}
                        />
                        <span>Şimdi Kaydet</span>
                      </button>
                      <button
                        type="button"
                        onClick={onSignOutGoogle}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Çıkış</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInGoogle}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Google ile Bağlan</span>
                    </button>
                  )}
                </div>

                {cloudMessage && (
                  <p className="text-xs text-sky-300">{cloudMessage}</p>
                )}

                {/* Player Display Name & Career Stats */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-end justify-between gap-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateDisplayName(draftName);
                    }}
                    className="flex items-end gap-2 w-full sm:w-auto"
                  >
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor="player-name-input"
                        className="block text-xs text-slate-400 mb-1"
                      >
                        Oyuncu Adı (Liderlik Tablosu)
                      </label>
                      <input
                        id="player-name-input"
                        type="text"
                        maxLength={48}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="w-full sm:w-auto px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer shrink-0"
                    >
                      Kaydet
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span>
                      Rekor:{' '}
                      <strong className="font-mono text-amber-400 tabular-nums">
                        {profile.highScore}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Kırılan Tuğla:{' '}
                      <strong className="font-mono text-slate-200 tabular-nums">
                        {profile.totalBricksBroken}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      En İyi Kombo:{' '}
                      <strong className="font-mono text-sky-300 tabular-nums">
                        {profile.maxCombo}x
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Global Leaderboard */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="font-semibold text-white">Küresel İlk 10 Sıralama</h3>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshLeaderboard}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                    <span>Yenile</span>
                  </button>
                </div>

                <div className="rounded-md border border-slate-800 overflow-x-auto">
                  {leaderboardLoading && leaderboard.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Sıralama yükleniyor...
                    </p>
                  ) : leaderboard.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-400">
                      Henüz kayıtlı küresel skor yok. Google ile bağlanıp ilk rekoru sen kaydet!
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/90 text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2.5 px-2.5 sm:px-3 font-medium">#</th>
                          <th className="py-2.5 px-2.5 sm:px-3 font-medium">Oyuncu</th>
                          <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Zorluk</th>
                          <th className="py-2.5 px-2.5 sm:px-3 font-medium">Bölüm</th>
                          <th className="py-2.5 px-2.5 sm:px-3 font-medium text-right">Puan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {leaderboard.map((entry, idx) => {
                          const isMe = userUid === entry.userId;
                          return (
                            <tr
                              key={entry.userId}
                              className={isMe ? 'bg-amber-500/10' : 'bg-slate-950/40'}
                            >
                              <td className="py-2.5 px-2.5 sm:px-3 font-mono tabular-nums text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-2.5 sm:px-3 font-medium text-slate-100 max-w-[140px] truncate">
                                {entry.displayName}
                                {isMe ? ' (Sen)' : ''}
                              </td>
                              <td className="py-2.5 px-3 text-slate-400 hidden sm:table-cell">
                                {DIFFICULTY_LABELS[entry.difficulty] || 'Klasik'}
                              </td>
                              <td className="py-2.5 px-2.5 sm:px-3 font-mono tabular-nums text-slate-300">
                                {entry.levelReached}
                              </td>
                              <td className="py-2.5 px-2.5 sm:px-3 font-mono font-bold tabular-nums text-amber-400 text-right">
                                {entry.score}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
