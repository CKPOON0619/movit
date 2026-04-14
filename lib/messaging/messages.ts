export const MSG = {
  VIDEOS_DETECTED: 'videos-detected',
  VIDEO_FRAME: 'video-frame',
  START_CAPTURE: 'start-capture',
  STOP_CAPTURE: 'stop-capture',
  GET_VIDEOS: 'get-videos',
  SELECT_VIDEO: 'select-video',
  VIDEO_LIST: 'video-list',
  PANEL_READY: 'panel-ready',
} as const;

export type MessageType = (typeof MSG)[keyof typeof MSG];

export interface VideoInfo {
  index: number;
  width: number;
  height: number;
  duration: number;
  currentTime: number;
  paused: boolean;
  src: string;
}

export interface ExtensionMessage {
  type: MessageType;
  videos?: VideoInfo[];
  videoIndex?: number;
  tabId?: number;
  imageData?: string;
  width?: number;
  height?: number;
  error?: string;
}
