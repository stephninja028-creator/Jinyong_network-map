/**
 * 听风阁 · 江湖八音盒 (单曲版)
 * 水墨风悬浮折叠播放器。平时收缩为印章，展开为宣纸竹纹折页。
 * 优先加载本地 "/bgm.mp3"，未找到时自动降级加载线上经典武侠试听曲。
 */
import { useState, useRef, useEffect, ChangeEvent, DragEvent } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  ChevronRight,
  Music,
  Info,
} from "lucide-react";
import { JINYONG_BGM } from "@/data/music";

const DB_NAME = "JianguBgmDB";
const STORE_NAME = "bgmStore";

function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = (e) => {
      resolve((e.target as IDBOpenDBRequest).result);
    };
    request.onerror = (e) => {
      reject((e.target as IDBOpenDBRequest).error);
    };
  });
}

function saveBgm(file: File, title: string, artist: string, desc: string): Promise<void> {
  return initDB().then((db) => {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ file, title, artist, desc }, "currentBgm");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

function loadBgm(): Promise<{ file: File; title: string; artist: string; desc: string } | null> {
  return initDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get("currentBgm");
      request.onsuccess = () => {
        resolve(request.result || null);
      };
      request.onerror = () => {
        reject(request.error);
      };
    });
  });
}

function clearBgm(): Promise<void> {
  return initDB().then((db) => {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete("currentBgm");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

export default function MusicPlayer() {
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [audioUrl, setAudioUrl] = useState(JINYONG_BGM.url);
  const [isUsingFallback, setIsUsingFallback] = useState(false);

  // 自定义背景音乐相关状态
  const [trackTitle, setTrackTitle] = useState(JINYONG_BGM.title);
  const [trackArtist, setTrackArtist] = useState(JINYONG_BGM.artist);
  const [trackDesc, setTrackDesc] = useState(JINYONG_BGM.desc);
  const [isCustomBgm, setIsCustomBgm] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const customUrlRef = useRef<string | null>(null);

  // 组件加载时尝试从 IndexedDB 加载持久化的自定义配乐
  useEffect(() => {
    loadBgm().then((data) => {
      if (data) {
        const fileUrl = URL.createObjectURL(data.file);
        customUrlRef.current = fileUrl;
        setAudioUrl(fileUrl);
        setTrackTitle(data.title);
        setTrackArtist(data.artist);
        setTrackDesc(data.desc);
        setIsCustomBgm(true);
        setIsUsingFallback(false);
      }
    }).catch(err => console.log("Failed to load persistent BGM:", err));

    return () => {
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
      }
    };
  }, []);

  // 监听音频播放进度和元数据
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      // 单曲循环
      audio.currentTime = 0;
      audio.play().catch((err) => console.log("Replay blocked:", err));
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
    };
  }, [audioUrl]);

  // 控制播放状态与 URL 切换时的重载
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.play().catch((err) => {
        console.log("Play blocked or source error:", err);
        if (audioUrl === JINYONG_BGM.url) {
          console.log("本地 bgm.mp3 播放失败，立即切换为线上降级音乐并自动重新播放...");
          setAudioUrl(JINYONG_BGM.fallbackUrl);
          setIsUsingFallback(true);
          // 保持 isPlaying 为 true。当 audioUrl 状态更新后，此 useEffect 重新运行，会自动触发播放 fallbackUrl
        } else {
          // 线上降级音频也播放失败时，仅在控制台记录，不再重置 isPlaying 状态。
          // 这样能避免播放状态瞬间自动回弹至暂停（导致用户觉得点击无效），并允许后续用户继续交互。
          console.log("线上降级音频播放失败，等待用户再次交互。");
        }
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, audioUrl]);

  // 静音与音量调节
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const handlePlayPause = () => {
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    if (audioRef.current) {
      if (nextPlaying) {
        audioRef.current.play().catch((err) => {
          console.log("Play failed inside synchronous click stream:", err);
        });
      } else {
        audioRef.current.pause();
      }
    }
  };

  const handleProgressChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const handleVolumeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (newVol > 0) {
      setIsMuted(false);
    }
  };

  // 优雅降级：如果本地 /bgm.mp3 找不到，自动切换至在线古典配乐
  const handleAudioError = () => {
    if (audioUrl === JINYONG_BGM.url) {
      console.log("本地 bgm.mp3 加载事件报错，自动优雅降级为线上琴韵...");
      setAudioUrl(JINYONG_BGM.fallbackUrl);
      setIsUsingFallback(true);
    }
  };

  // 导入自定义背景音乐 / 附件文件
  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    loadMediaFile(file, "导入附件");
  };

  const loadMediaFile = (file: File, sourceLabel: string) => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
    }
    const fileUrl = URL.createObjectURL(file);
    customUrlRef.current = fileUrl;

    const title = file.name.replace(/\.[^/.]+$/, "");
    const artist = sourceLabel;
    const desc = `成功载入背景音乐：${file.name}`;

    setAudioUrl(fileUrl);
    setTrackTitle(title);
    setTrackArtist(artist);
    setTrackDesc(desc);
    setIsCustomBgm(true);
    setIsUsingFallback(false);
    setIsPlaying(true); // 自动播放

    // 保存到 IndexedDB 以实现持久化
    saveBgm(file, title, artist, desc).catch(err =>
      console.log("Failed to save persistent BGM:", err)
    );
  };

  const handleResetBgm = () => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    setAudioUrl(JINYONG_BGM.url);
    setTrackTitle(JINYONG_BGM.title);
    setTrackArtist(JINYONG_BGM.artist);
    setTrackDesc(JINYONG_BGM.desc);
    setIsCustomBgm(false);
    setIsUsingFallback(false);
    setIsPlaying(false);

    // 清空 IndexedDB
    clearBgm().catch(err => console.log("Failed to clear BGM:", err));
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    loadMediaFile(file, "拖拽上传");
  };

  const formatTime = (time: number) => {
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec < 10 ? "0" : ""}${sec}`;
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-serif-sc">
      {/* HTML5 播放器核心 */}
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onError={handleAudioError}
      />

      {/* ============ 收缩状态：古琴朱泥印章 ============ */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setIsPlaying(true);
            // 同步触发以满足浏览器对用户手势（User Gesture）的安全策略要求，确保播放立即生效
            if (audioRef.current) {
              audioRef.current.play().catch((err) => {
                console.log("Play triggered on click failed (ignorable during transition):", err);
              });
            }
          }}
          className="relative flex h-14 w-14 items-center justify-center bg-[#a63a2e] rounded-sm shadow-[0_4px_16px_rgba(166,58,46,0.35)] transition-all duration-300 hover:scale-105 active:scale-95 group"
          style={{ filter: "url(#seal-rough)" }}
          aria-label="展开江湖琴阁"
          id="music-seal-btn"
        >
          {/* 装饰边框 */}
          <div className="absolute inset-1 border border-[#f2ede2] opacity-25 rounded-sm"></div>

          {/* 旋转的同心圆唱片线 */}
          <div
            className={`absolute -inset-0.5 rounded-full border-2 border-dashed border-[#f2ede2]/15 pointer-events-none ${
              isPlaying ? "animate-spin" : "scale-75 opacity-0"
            } transition-all duration-500`}
            style={{ animationDuration: "12s" }}
          ></div>

          <div className="flex flex-col items-center justify-center text-[#f2ede2] pt-0.5">
            <Music
              size={18}
              className={`${
                isPlaying ? "animate-pulse" : ""
              } mb-0.5 group-hover:scale-110 transition-transform`}
            />
            <span className="font-brush text-[10px] tracking-wider leading-none">
              琴韵
            </span>
          </div>

          {/* 播放中闪烁点 */}
          {isPlaying && (
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#a63a2e] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-[#a63a2e]"></span>
            </span>
          )}
        </button>
      )}

      {/* ============ 展开状态：宣纸折页八音盒 ============ */}
      {isOpen && (
        <div
          className="animate-ink-drop w-80 overflow-hidden border border-border/80 bg-[#f7f3e9]/95 shadow-2xl backdrop-blur-md"
          style={{
            borderRadius: "2px",
            boxShadow:
              "0 10px 30px -5px rgba(62, 57, 49, 0.25), inset 0 0 20px rgba(144, 131, 110, 0.25)",
          }}
          id="music-expanded-panel"
        >
          {/* 竹影宣纸纹理背景 */}
          <div
            className="absolute inset-0 opacity-[0.03] bg-cover bg-center pointer-events-none"
            style={{
              backgroundImage: `url('https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80')`,
            }}
          ></div>

          {/* 顶栏 */}
          <div className="relative flex items-center justify-between border-b border-border/50 px-4 py-3 bg-[#f2ede2]/90">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="font-brush text-lg tracking-widest text-foreground">
                听风琴阁
              </span>
              <span className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-1 py-0.5 scale-90 rounded">
                单曲
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
              title="折叠琴阁"
              id="music-close-btn"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 主体：播放器信息与泼墨唱盘 */}
          <div
            className={`relative p-5 flex flex-col items-center transition-all ${isDragging ? "bg-primary/5" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#f7f3e9]/95 backdrop-blur-sm p-4">
                <div className="border-2 border-dashed border-primary/40 rounded p-6 flex flex-col items-center w-full h-full justify-center">
                  <Music size={28} className="text-primary animate-bounce mb-2" />
                  <p className="font-brush text-lg text-primary tracking-widest">
                    释放鼠标，落墨成曲
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    支持音视频文件作为背景音乐
                  </p>
                </div>
              </div>
            )}

            {/* 泼墨旋转唱片 */}
            <div className="relative flex h-24 w-24 items-center justify-center mb-4">
              {/* 外圈泼墨光圈 */}
              <div
                className={`absolute inset-0 rounded-full bg-gradient-to-tr from-primary/5 via-foreground/5 to-transparent ${
                  isPlaying ? "animate-spin" : ""
                }`}
                style={{ animationDuration: "10s" }}
              />
              {/* 内圈印章盘 */}
              <div
                className={`relative flex h-20 w-20 items-center justify-center rounded-full bg-[#f2ede2] border-4 border-foreground/5 shadow-inner transition-transform duration-500 ${
                  isPlaying ? "rotate-45 scale-105" : ""
                }`}
              >
                <div className="absolute inset-2 rounded-full border border-dashed border-primary/20" />
                {/* 唱片中央：朱泥印章 */}
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground font-brush text-xs font-bold shadow-[0_2px_6px_rgba(166,58,46,0.25)] animate-pulse"
                  style={{ filter: "url(#seal-rough)" }}
                >
                  {isCustomBgm ? "乐" : "琴"}
                </div>
              </div>
            </div>

            {/* 歌曲详情 */}
            <div className="text-center w-full px-2 mb-3">
              <h4 className="font-bold text-base tracking-wide text-foreground leading-tight truncate" title={trackTitle}>
                《{trackTitle}》
              </h4>
              <p className="text-xs text-muted-foreground mt-1 tracking-wider">
                {trackArtist} · {isCustomBgm ? "江湖私房乐" : "经典背景音乐"}
              </p>
              <p className="text-[11px] text-primary/70 mt-2 bg-primary/5 px-3 py-1.5 rounded-sm border border-primary/5 line-clamp-2 italic" title={trackDesc}>
                “ {trackDesc} ”
              </p>
            </div>

            {/* 导入附件/本地背景音乐组件 */}
            <div className="w-full flex items-center justify-center gap-2 mb-4 px-2">
              <label className="flex-1 flex items-center justify-center gap-1.5 py-1 px-3 border border-dashed border-primary/30 hover:border-primary/50 bg-primary/5 hover:bg-primary/10 rounded text-[11px] text-primary font-medium cursor-pointer transition-all duration-200">
                <Music size={12} />
                <span>导入附件/本地背景乐</span>
                <input
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              {isCustomBgm && (
                <button
                  onClick={handleResetBgm}
                  className="py-1 px-2.5 border border-border bg-background hover:bg-secondary rounded text-[11px] text-muted-foreground hover:text-foreground transition-all duration-200"
                  title="恢复经典琴韵"
                >
                  恢复
                </button>
              )}
            </div>

            {/* 进度条 */}
            <div className="w-full flex items-center gap-2 text-[10px] text-muted-foreground mb-4">
              <span>{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={handleProgressChange}
                className="w-full h-1 bg-border rounded-lg appearance-none cursor-pointer accent-primary focus:outline-none"
                style={{
                  background: `linear-gradient(to right, var(--color-primary) 0%, var(--color-primary) ${
                    (currentTime / (duration || 1)) * 100
                  }%, var(--color-border) ${
                    (currentTime / (duration || 1)) * 100
                  }%, var(--color-border) 100%)`,
                }}
              />
              <span>{formatTime(duration)}</span>
            </div>

            {/* 控制器 */}
            <div className="flex items-center justify-between w-full px-2 mb-1.5">
              {/* 音量与静音 */}
              <div className="flex items-center gap-1.5 group/vol">
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  title={isMuted ? "取消静音" : "静音"}
                >
                  {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="w-16 h-0.5 bg-border rounded-lg appearance-none cursor-pointer accent-primary focus:outline-none transition-all"
                  style={{
                    background: `linear-gradient(to right, var(--color-primary) 0%, var(--color-primary) ${
                      (isMuted ? 0 : volume) * 100
                    }%, var(--color-border) ${
                      (isMuted ? 0 : volume) * 100
                    }%, var(--color-border) 100%)`,
                  }}
                />
              </div>

              {/* 核心播放/暂停按钮 */}
              <button
                onClick={handlePlayPause}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:scale-105 active:scale-95 transition-all"
                title={isPlaying ? "暂停" : "播放"}
              >
                {isPlaying ? (
                  <Pause size={18} fill="currentColor" />
                ) : (
                  <Play size={18} className="ml-0.5" fill="currentColor" />
                )}
              </button>

              <div className="w-16 text-right text-[10px] text-muted-foreground/60 select-none">
                音量 {Math.round((isMuted ? 0 : volume) * 100)}%
              </div>
            </div>
          </div>

          {/* ============ 底部配乐提示：极其贴心 ============ */}
          <div className="flex items-start gap-1.5 border-t border-border/40 bg-secondary/30 px-4 py-2.5 text-[10px] leading-normal text-muted-foreground">
            <Info size={12} className="shrink-0 text-primary mt-0.5" />
            <div>
              {isCustomBgm ? (
                <span>
                  当前正在播放<b>您上传的背景音乐</b>。支持拖拽或选择音视频文件，一键奏响您自备的江湖豪情。
                </span>
              ) : isUsingFallback ? (
                <span>
                  当前正在播放线上<b>古典降级雅音</b>。您可以直接<b>点击上方按钮导入或拖拽上传</b>您保存的附件视频/音频文件，播放器将完美为您播放！
                </span>
              ) : (
                <span>
                  正在加载本地背景音乐 <code className="bg-primary/5 text-primary px-0.5 rounded">/bgm.mp3</code>。您也可以直接<b>导入或拖入</b>任何附件配乐。
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
