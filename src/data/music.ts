/**
 * 水墨江湖 · 江湖琴韵背景音乐配置
 * 单曲循环方案：播放器优先加载本地的 "/bgm.mp3" 文件。
 * 如果本地文件未就绪，将自动优雅降级加载在线的古典武侠古筝曲目，保证在线预览效果。
 */

export interface Track {
  title: string;
  artist: string;
  url: string;         // 本地加载路径（用户下载 MP3 后放置于 public/bgm.mp3）
  fallbackUrl: string; // 线上降级试听路径
  desc: string;        // 歌曲小注
}

export const JINYONG_BGM: Track = {
  title: "金庸武侠·沧海一声笑",
  artist: "江湖琴韵",
  url: "/bgm.mp3",
  fallbackUrl: "https://archive.org/download/classic_chinese_instrumental_music/01.mp3",
  desc: "沧海一声笑，滔滔两岸潮，浮沉随浪只记今朝。一曲琴箫合奏，直入水墨浩瀚江湖。"
};
