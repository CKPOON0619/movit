import { MSG, type ExtensionMessage } from '@/lib/messaging/messages';

export default defineBackground(() => {
  // Relay messages between content script and side panel
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, sender) => {
      switch (message.type) {
        case MSG.VIDEOS_DETECTED:
          // Forward video list from content script to side panel
          browser.runtime.sendMessage({
            type: MSG.VIDEO_LIST,
            videos: message.videos,
            tabId: sender.tab?.id,
          }).catch(() => {});
          break;

        case MSG.SELECT_VIDEO:
          // Forward selection from side panel to content script
          browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
            if (tabs[0]?.id) {
              browser.tabs.sendMessage(tabs[0].id, {
                type: MSG.START_CAPTURE,
                videoIndex: message.videoIndex,
              });
            }
          });
          break;

        case MSG.PANEL_READY:
          // Side panel opened — ask content script for videos
          browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
            if (tabs[0]?.id) {
              browser.tabs.sendMessage(tabs[0].id, {
                type: MSG.GET_VIDEOS,
              }).catch(() => {});
            }
          });
          break;

        case MSG.VIDEO_FRAME:
          // Forward video frame from content script to side panel
          browser.runtime.sendMessage({
            type: MSG.VIDEO_FRAME,
            imageData: message.imageData,
            width: message.width,
            height: message.height,
            error: message.error,
          }).catch(() => {});
          break;

        case MSG.STOP_CAPTURE:
          browser.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
            if (tabs[0]?.id) {
              browser.tabs.sendMessage(tabs[0].id, {
                type: MSG.STOP_CAPTURE,
              });
            }
          });
          break;
      }
    },
  );

  // Re-detect videos when tab finishes loading
  browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'complete') {
      browser.tabs.sendMessage(tabId, { type: MSG.GET_VIDEOS }).catch(() => {});
    }
  });
});
