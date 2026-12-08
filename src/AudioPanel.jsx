import { useEffect, useRef, useState } from "react";
import "./AudioPanel.css";

export default function AudioPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [audioFile, setAudioFile] = useState(null);
  const [audioURL, setAudioURL] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioURL) {
        URL.revokeObjectURL(audioURL);
      }
    };
  }, [audioURL]);

  function chooseAudio() {
    fileInputRef.current?.click();
  }

  function handleFile(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["mp3", "wav"].includes(extension)) {
      alert("Only MP3 and WAV files are supported!");
      event.target.value = "";
      return;
    }

    const newURL = URL.createObjectURL(file);

    setAudioFile(file);
    setAudioURL(newURL);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = newURL;
      audioRef.current.load();
    }
  }

  async function togglePlayback() {
    const audio = audioRef.current;

    if (!audio || !audioURL) return;

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  function handleSeek(event) {
    const audio = audioRef.current;
    if (!audio) return;

    const newTime = Number(event.target.value);

    audio.currentTime = newTime;
    setCurrentTime(newTime);
  }

  function toggleLoop() {
    const nextValue = !isLooping;

    setIsLooping(nextValue);

    if (audioRef.current) {
      audioRef.current.loop = nextValue;
    }
  }

  function formatTime(time) {
    if (!Number.isFinite(time)) return "0:00";

    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);

    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  return (
    <>
      <button
        className={`audio-drawer-toggle ${isOpen ? "active" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle audio panel"
      >
        <span className="drawer-arrow">‹</span>
      </button>

      <aside className={`audio-panel ${isOpen ? "open" : ""}`}>
        <div className="audio-panel-header">
          <div>
            <h2>Workspace</h2>
            <p>Audio controls</p>
          </div>

          <span className="audio-panel-dot" />
        </div>

        <div className="audio-panel-content">
          {!audioFile ? (
            <div className="audio-empty">
              <div className="audio-icon">♫</div>

              <h3>No audio selected</h3>

              <p>Add an MP3 or WAV file to your project.</p>

              <button
                className="audio-main-button"
                onClick={chooseAudio}
              >
                + Add Audio
              </button>
            </div>
          ) : (
            <div className="audio-loaded">
              <div className="audio-file-info">
                <div className="audio-icon">♫</div>

                <div className="audio-file-text">
                  <h3>{audioFile.name}</h3>
                  <p>
                    {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>

              <button
                className="audio-main-button"
                onClick={togglePlayback}
              >
                {isPlaying ? "Ⅱ  Pause Sound" : "▶  Play Sound"}
              </button>

              <button
                className="audio-secondary-button"
                onClick={chooseAudio}
              >
                Change Sound
              </button>

              <div className="audio-progress-section">
                <input
                  className="audio-progress"
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.1"
                  value={Math.min(currentTime, duration || 0)}
                  onChange={handleSeek}
                  disabled={!duration}
                />

                <div className="audio-time">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              <button
                className={`audio-loop-button ${isLooping ? "enabled" : ""}`}
                onClick={toggleLoop}
              >
                ↻ Loop {isLooping ? "ON" : "OFF"}
              </button>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav,audio/mpeg,audio/wav"
          onChange={handleFile}
          hidden
        />

        <audio
          ref={audioRef}
          onTimeUpdate={(event) =>
            setCurrentTime(event.currentTarget.currentTime)
          }
          onLoadedMetadata={(event) =>
            setDuration(event.currentTarget.duration)
          }
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
        />
      </aside>
    </>
  );
}
