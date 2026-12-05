// Ending video after the final stage (docs/spec/game-design.md「エンディング動画」).
// The video is split into ~10 s fMP4 pieces (Pages allows 25 MiB per file). Safari and iPhone play the HLS
// playlist themselves; other browsers get the pieces appended in order through Media Source Extensions.

export const ENDING_PLAYLIST = './assets/video/ending/ending.m3u8';
const ENDING_CODECS = 'video/mp4; codecs="avc1.640028, mp4a.40.2"';
/** Keep about this much video loaded ahead of the playhead. */
const BUFFER_AHEAD_S = 40;

export interface EndingLabels {
  readonly skip: string;
  readonly play: string;
}

/** Parses the init file and the piece files from an fMP4 HLS playlist. */
export function parseFmp4Playlist(text: string, baseUrl: string): { init: string; segments: string[] } {
  const base = baseUrl.slice(0, baseUrl.lastIndexOf('/') + 1);
  const init = /#EXT-X-MAP:URI="([^"]+)"/.exec(text)?.[1];
  if (!init) throw new Error('Ending playlist has no init file');
  const segments = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => base + line);
  return { init: base + init, segments };
}

async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.arrayBuffer();
}

function appendTo(buffer: SourceBuffer, data: ArrayBuffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      buffer.removeEventListener('updateend', done);
      buffer.removeEventListener('error', fail);
      resolve();
    };
    const fail = () => {
      buffer.removeEventListener('updateend', done);
      buffer.removeEventListener('error', fail);
      reject(new Error('Could not add a piece of the ending video'));
    };
    buffer.addEventListener('updateend', done);
    buffer.addEventListener('error', fail);
    buffer.appendBuffer(data);
  });
}

/** Feeds the pieces to the video through Media Source Extensions. Stops when `isClosed()` turns true. */
async function streamWithMse(video: HTMLVideoElement, isClosed: () => boolean): Promise<void> {
  const playlist = parseFmp4Playlist(await (await fetch(ENDING_PLAYLIST)).text(), ENDING_PLAYLIST);
  const source = new MediaSource();
  video.src = URL.createObjectURL(source);
  await new Promise<void>((resolve) => source.addEventListener('sourceopen', () => resolve(), { once: true }));
  const buffer = source.addSourceBuffer(ENDING_CODECS);
  await appendTo(buffer, await fetchBytes(playlist.init));
  for (const url of playlist.segments) {
    while (!isClosed()) {
      const ahead = buffer.buffered.length ? buffer.buffered.end(buffer.buffered.length - 1) - video.currentTime : 0;
      if (ahead < BUFFER_AHEAD_S) break;
      await new Promise((resolve) => window.setTimeout(resolve, 500));
    }
    if (isClosed()) return;
    const data = await fetchBytes(url);
    if (isClosed()) return;
    // Drop what has already been watched, so a long video does not fill the browser's buffer.
    if (buffer.buffered.length && video.currentTime > 30) {
      buffer.remove(0, video.currentTime - 20);
      await new Promise<void>((resolve) => buffer.addEventListener('updateend', () => resolve(), { once: true }));
    }
    await appendTo(buffer, data);
  }
  if (!isClosed() && source.readyState === 'open') source.endOfStream();
}

/** Plays the ending full screen. Resolves when it ends, is skipped, or cannot be played. */
export function playEnding(labels: EndingLabels): Promise<void> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'ending-overlay';
    overlay.id = 'ending-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Ending');
    const video = document.createElement('video');
    video.className = 'ending-video';
    video.id = 'ending-video';
    video.playsInline = true;
    video.preload = 'auto';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'ending-skip';
    skip.id = 'btn-ending-skip';
    skip.textContent = labels.skip;
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'ending-play';
    play.id = 'btn-ending-play';
    play.textContent = labels.play;
    play.hidden = true;
    overlay.append(video, play, skip);
    document.body.appendChild(overlay);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey, true);
      video.pause();
      video.removeAttribute('src');
      video.load();
      overlay.remove();
      resolve();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    skip.addEventListener('click', close);
    video.addEventListener('ended', close);
    video.addEventListener('error', close);
    play.addEventListener('click', () => {
      play.hidden = true;
      void video.play().catch(() => close());
    });

    const start = () => {
      void video.play().catch(() => {
        // Autoplay with sound was blocked: let the player start it.
        play.hidden = false;
        play.focus();
      });
    };

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = ENDING_PLAYLIST;
      start();
    } else if (typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(ENDING_CODECS)) {
      void streamWithMse(video, () => closed).catch(() => close());
      start();
    } else {
      close();
    }
    skip.focus();
  });
}
