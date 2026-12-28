import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { studentSupabase } from "../../lib/superbase";

interface YouTubePlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

interface YouTubeApi {
  PlayerState: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
    CUED: number;
  };
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars: Record<string, number | string>;
      events: {
        onReady: (event: { target: YouTubePlayer }) => void;
        onStateChange: (event: { data: number; target: YouTubePlayer }) => void;
        onError: () => void;
      };
    }
  ) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeApi> | null = null;

/** Load the official YouTube IFrame Player API once for the whole page. */
function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise<YouTubeApi>((resolve, reject) => {
      const previousCallback = window.onYouTubeIframeAPIReady;

      window.onYouTubeIframeAPIReady = () => {
        previousCallback?.();

        if (window.YT?.Player) {
          resolve(window.YT);
        } else {
          reject(new Error("The YouTube player API did not initialise."));
        }
      };

      let script = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]'
      );

      if (!script) {
        script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }

      script.onerror = () => {
        youtubeApiPromise = null;
        reject(new Error("Unable to load the YouTube player."));
      };
    });
  }

  return youtubeApiPromise;
}

interface YouTubeResumePlayerProps {
  videoId: string;
  title: string;
  enrollmentId: string;
  resourceId: string;
  initialPositionSeconds?: number;
  isFullscreen?: boolean;
}

/** Format a playback position as a readable minutes-and-seconds value. */
function formatPlaybackTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return minutes + ":" + String(remainingSeconds).padStart(2, "0");
}

/**
 * Embed a YouTube lesson and persist its playback position against the
 * authenticated student's enrollment and Academy resource.
 */
export default function YouTubeResumePlayer({
  videoId,
  title,
  enrollmentId,
  resourceId,
  initialPositionSeconds = 0,
  isFullscreen = false,
}: YouTubeResumePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const intervalRef = useRef<number | null>(null);
  const initialPositionRef = useRef(initialPositionSeconds);
  const lastSavedPositionRef = useRef(0);
  const saveInFlightRef = useRef(false);
  const [isReady, setIsReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [playerError, setPlayerError] = useState(false);
  const [resumedAt, setResumedAt] = useState<number | null>(null);

  // Keep the latest database position available to the asynchronous player-ready callback.
  initialPositionRef.current = initialPositionSeconds;

  /** Persist the current position through the ownership-checked Supabase RPC. */
  const savePosition = useCallback(
    async (force: boolean) => {
      const player = playerRef.current;

      if (!player || saveInFlightRef.current) {
        return;
      }

      const currentTime = Math.max(0, Math.floor(player.getCurrentTime() || 0));
      const duration = Math.max(0, Math.floor(player.getDuration() || 0));

      if (currentTime <= 0 || duration <= 0) {
        return;
      }

      if (
        !force &&
        Math.abs(currentTime - lastSavedPositionRef.current) < 8
      ) {
        return;
      }

      saveInFlightRef.current = true;

      try {
        const { error } = await studentSupabase.rpc(
          "academy_save_student_video_progress",
          {
            p_enrollment_id: enrollmentId,
            p_resource_id: resourceId,
            p_last_position_seconds: currentTime,
            p_duration_seconds: duration,
          }
        );

        if (error) {
          throw error;
        }

        lastSavedPositionRef.current = currentTime;
        setSaveError(false);
      } catch (error) {
        console.error("Unable to save YouTube playback progress:", error);
        setSaveError(true);
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [enrollmentId, resourceId]
  );

  useEffect(() => {
    let cancelled = false;

    /** Stop the periodic save timer when playback is paused or the player unmounts. */
    function stopProgressTimer() {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    /** Start saving while the student is actively watching the lesson. */
    function startProgressTimer() {
      stopProgressTimer();
      intervalRef.current = window.setInterval(() => {
        void savePosition(false);
      }, 10000);
    }

    /** Restore the last saved position once YouTube has loaded video metadata. */
    function restorePlaybackPosition(player: YouTubePlayer) {
      const savedPosition = Math.max(0, initialPositionRef.current);
      const duration = player.getDuration();

      if (
        savedPosition > 3 &&
        duration > 0 &&
        savedPosition < duration - 3 &&
        savedPosition > lastSavedPositionRef.current
      ) {
        player.seekTo(savedPosition, true);
        lastSavedPositionRef.current = savedPosition;
        setResumedAt(savedPosition);
      }
    }

    // Save promptly when the student switches tabs or closes the page.
    function saveWhenPageIsHidden() {
      if (document.visibilityState === "hidden") {
        void savePosition(true);
      }
    }

    function saveBeforePageExit() {
      void savePosition(true);
    }

    document.addEventListener("visibilitychange", saveWhenPageIsHidden);
    window.addEventListener("pagehide", saveBeforePageExit);

    async function initialisePlayer() {
      try {
        const youtube = await loadYouTubeApi();

        if (cancelled || !containerRef.current) {
          return;
        }

        const player = new youtube.Player(containerRef.current, {
          videoId,
          playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) {
                event.target.destroy();
                return;
              }

              playerRef.current = event.target;
              setIsReady(true);
              restorePlaybackPosition(event.target);
            },
            onStateChange: (event) => {
              if (event.data === youtube.PlayerState.PLAYING) {
                restorePlaybackPosition(event.target);
                startProgressTimer();
              } else if (
                event.data === youtube.PlayerState.PAUSED ||
                event.data === youtube.PlayerState.ENDED
              ) {
                stopProgressTimer();
                void savePosition(true);
              } else if (event.data === youtube.PlayerState.CUED) {
                restorePlaybackPosition(event.target);
              }
            },
            onError: () => {
              setPlayerError(true);
              stopProgressTimer();
            },
          },
        });

        playerRef.current = player;
      } catch (error) {
        console.error("Unable to initialise the YouTube player:", error);
        if (!cancelled) {
          setPlayerError(true);
        }
      }
    }

    void initialisePlayer();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", saveWhenPageIsHidden);
      window.removeEventListener("pagehide", saveBeforePageExit);
      stopProgressTimer();
      void savePosition(true);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId, savePosition]);

  return (
    <div className="space-y-2">
      <div
        className={
          "relative overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-sm dark:border-slate-800 " +
          (isFullscreen ? "aspect-video max-h-[78vh]" : "aspect-video")
        }
      >
        <div ref={containerRef} className="h-full w-full" aria-label={title} />

        {!isReady && !playerError ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950 text-sm text-white">
            <LoaderCircle className="mr-2 h-5 w-5 animate-spin" />
            Loading video...
          </div>
        ) : null}

        {playerError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 p-5 text-center text-white">
            <p className="text-sm">The embedded video could not be loaded.</p>
            <a
              href={"https://www.youtube.com/watch?v=" + videoId}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900"
            >
              Watch on YouTube
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        ) : null}
      </div>

      <div className="flex min-h-5 flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <span>
          {resumedAt !== null
            ? "Resumed from " + formatPlaybackTime(resumedAt)
            : "Playback progress saves automatically"}
        </span>
        <span aria-live="polite">
          {saveError ? "Unable to save progress. Retrying..." : " "}
        </span>
      </div>
    </div>
  );
}
