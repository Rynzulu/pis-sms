import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  Hand,
  MessageSquare,
  Users,
  PhoneOff,
  Send,
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  VolumeX,
  Radio,
  Clock,
  X,
  PenTool,
  RefreshCw,
  UserCheck,
  UserX,
  Hourglass,
  Volume2,
  Maximize2,
  Minimize2,
  Pin,
  LayoutGrid,
  Settings2,
  Disc,
  Square,
} from 'lucide-react';
import { LiveLesson, WhiteboardBackground, WhiteboardItem, WhiteboardSnapshot } from '../../types';
import { apiClient } from '../../services/apiClient';
import { dbStore } from '../../services/dbStore';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const ClassroomWhiteboard = lazyWithRetry(
  () => import('./ClassroomWhiteboard').then((m) => ({ default: m.ClassroomWhiteboard })),
  { moduleName: 'Classroom Whiteboard' }
);

interface LiveClassroomRoomProps {
  lesson: LiveLesson;
  displayName: string;
  userRole: string;
  isHost: boolean;
  onClose: () => void;
  onLessonEnded?: (lessonId: string) => void;
}

interface RoomParticipant {
  peerId: string;
  userId: number;
  name: string;
  role: string;
  isHost: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  joinedAt: string;
}

interface RoomChatMessage {
  id: string;
  peerId: string;
  userId: number;
  senderName: string;
  role: string;
  text: string;
  timestamp: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function sanitizeRoomSlug(code: string, lessonId: string): string {
  const clean = `${code || 'RYN'}-${lessonId}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  return `RYNSMS_${clean || 'Classroom'}`;
}

function getInitials(name: string): string {
  const parts = String(name || 'U').trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return (parts[0] || 'U').slice(0, 2).toUpperCase();
}

interface WaitingRequestItem {
  userId: number;
  studentId?: number;
  name: string;
  role: string;
  admissionNo?: string;
  classId?: number;
  requestedAt: string;
}

function useIsSpeaking(stream: MediaStream | undefined | null, enabled: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!enabled || !stream) {
      setSpeaking(false);
      return;
    }
    const audioTracks = stream.getAudioTracks().filter((t) => t.readyState === 'live' && t.enabled);
    if (audioTracks.length === 0 || typeof window === 'undefined') {
      setSpeaking(false);
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    let timer: number | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    try {
      ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const audioOnlyStream = new MediaStream(audioTracks);
      source = ctx.createMediaStreamSource(audioOnlyStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      timer = window.setInterval(() => {
        if (!ctx || ctx.state !== 'running') return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setSpeaking(avg > 14);
      }, 180);
    } catch {
      setSpeaking(false);
    }

    return () => {
      if (timer !== null) window.clearInterval(timer);
      try {
        source?.disconnect();
      } catch {
        // Ignore
      }
      if (ctx && ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    };
  }, [stream, enabled]);

  return speaking;
}

const RemoteVideoTile: React.FC<{
  participant: RoomParticipant;
  stream: MediaStream | undefined;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onAudioBlocked?: () => void;
}> = ({ participant, stream, isPinned, onTogglePin, onAudioBlocked }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [hasActiveVideo, setHasActiveVideo] = useState(false);
  const isSpeaking = useIsSpeaking(stream, participant.micEnabled);

  useEffect(() => {
    const videoEl = videoRef.current;
    const audioEl = audioRef.current;

    if (!stream) {
      if (videoEl) videoEl.srcObject = null;
      if (audioEl) audioEl.srcObject = null;
      setHasActiveVideo(false);
      return;
    }

    if (videoEl && videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    if (audioEl && audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
    }
    videoEl?.play().catch(() => {});
    audioEl?.play().catch((err) => {
      if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'NotAllowedError') {
        onAudioBlocked?.();
      }
    });

    const checkTracks = () => {
      const videoTracks = stream.getVideoTracks();
      const liveTrack = videoTracks.some((t) => t.readyState === 'live' && t.enabled);
      setHasActiveVideo(liveTrack);
    };
    checkTracks();

    const trackListeners: Array<{ track: MediaStreamTrack; fn: () => void }> = [];
    const bindTrackEvents = () => {
      stream.getTracks().forEach((t) => {
        const fn = () => {
          checkTracks();
          if (t.kind === 'video') videoEl?.play().catch(() => {});
          if (t.kind === 'audio') audioEl?.play().catch(() => {});
        };
        t.addEventListener('mute', fn);
        t.addEventListener('unmute', fn);
        t.addEventListener('ended', fn);
        trackListeners.push({ track: t, fn });
      });
    };
    bindTrackEvents();

    const handleLoadedData = () => checkTracks();
    videoEl?.addEventListener('loadeddata', handleLoadedData);
    videoEl?.addEventListener('playing', handleLoadedData);

    const handleTrackChange = () => {
      checkTracks();
      videoEl?.play().catch(() => {});
      audioEl?.play().catch((err) => {
        if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'NotAllowedError') {
          onAudioBlocked?.();
        }
      });
    };

    stream.addEventListener('addtrack', handleTrackChange);
    stream.addEventListener('removetrack', handleTrackChange);
    return () => {
      videoEl?.removeEventListener('loadeddata', handleLoadedData);
      videoEl?.removeEventListener('playing', handleLoadedData);
      stream.removeEventListener('addtrack', handleTrackChange);
      stream.removeEventListener('removetrack', handleTrackChange);
      trackListeners.forEach(({ track, fn }) => {
        track.removeEventListener('mute', fn);
        track.removeEventListener('unmute', fn);
        track.removeEventListener('ended', fn);
      });
    };
  }, [stream, participant.camEnabled, participant.screenSharing, onAudioBlocked]);

  const showVideo = Boolean(stream && hasActiveVideo && (participant.camEnabled || participant.screenSharing));
  const roleLabel = participant.isHost
    ? 'Host'
    : participant.role === 'parent'
    ? 'Parent'
    : ['teacher', 'admin', 'superadmin', 'headteacher', 'deputy_headteacher', 'senior_teacher'].includes(participant.role)
    ? 'Staff'
    : 'Pupil';

  return (
    <div
      className={`relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center group transition-shadow ${
        isSpeaking ? 'border-2 border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.25)]' : 'border border-slate-700/80'
      }`}
    >
      {/* Separate non-hidden audio element so iOS/Android never pause voice when video is off */}
      <audio ref={audioRef} autoPlay playsInline data-live-audio="1" className="sr-only" />
      {/* Keep video rendered (opacity-0 instead of display:none) so browsers decode incoming WebRTC frames continuously */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`w-full h-full ${participant.screenSharing ? 'object-contain bg-slate-950' : 'object-cover'} ${
          showVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />
      {!showVideo && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-4 text-center bg-slate-900">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-lg ${
              participant.isHost ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-100'
            }`}
          >
            {getInitials(participant.name)}
          </div>
          <div className="text-xs font-semibold text-slate-200 max-w-[180px] truncate">
            {participant.name}
          </div>
          <div className="text-[11px] text-slate-400">
            {roleLabel} · Camera Off
          </div>
        </div>
      )}

      {/* Top indicators */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {participant.screenSharing && (
            <span className="px-2 py-0.5 rounded bg-indigo-600/90 text-white text-[10px] font-semibold">
              Presenting Screen
            </span>
          )}
          {isSpeaking && !participant.screenSharing && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/90 text-slate-950 text-[10px] font-bold">
              Speaking
            </span>
          )}
          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              className={`p-1 rounded text-[10px] transition-opacity cursor-pointer ${
                isPinned
                  ? 'bg-indigo-600 text-white opacity-100'
                  : 'bg-slate-950/75 text-slate-200 opacity-0 group-hover:opacity-100'
              }`}
              title={isPinned ? 'Unpin Spotlight' : 'Pin to Spotlight'}
            >
              <Pin className="w-3 h-3" />
            </button>
          )}
        </div>
        {participant.handRaised && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold pointer-events-none">
            <Hand className="w-3 h-3" />
            Hand Raised
          </span>
        )}
      </div>

      {/* Bottom name bar */}
      <div className="absolute bottom-2 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-950/75 text-white text-[11px]">
        <span className="font-medium truncate">
          {participant.name} {participant.isHost ? '(Host)' : ''}
        </span>
        <span className="shrink-0 flex items-center gap-1.5">
          {participant.micEnabled ? (
            <Mic className={`w-3.5 h-3.5 ${isSpeaking ? 'text-emerald-300' : 'text-emerald-400'}`} />
          ) : (
            <MicOff className="w-3.5 h-3.5 text-rose-400" />
          )}
        </span>
      </div>
    </div>
  );
};

export const LiveClassroomRoom: React.FC<LiveClassroomRoomProps> = ({
  lesson,
  displayName,
  userRole: _userRole,
  isHost,
  onClose,
  onLessonEnded,
}) => {
  const [activeProvider, setActiveProvider] = useState(lesson.provider);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting');
  const [wsError, setWsError] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [hostActionNotice, setHostActionNotice] = useState<string | null>(null);

  const [selfPeerId, setSelfPeerId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [chatMessages, setChatMessages] = useState<RoomChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sidePanel, setSidePanel] = useState<'chat' | 'people' | 'requests' | null>('chat');
  const [lessonEnded, setLessonEnded] = useState(lesson.status === 'ended');
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const [waitingStatus, setWaitingStatus] = useState<'none' | 'waiting' | 'rejected'>('none');
  const [waitingMessage, setWaitingMessage] = useState<string | null>(null);
  const [wsWaitingRequests, setWsWaitingRequests] = useState<WaitingRequestItem[]>([]);
  const [audioBlockedNotice, setAudioBlockedNotice] = useState(false);

  const [micEnabled, setMicEnabled] = useState(() => isHost || lesson.allow_student_mic !== false);
  const [camEnabled, setCamEnabled] = useState(() => isHost || lesson.allow_student_camera !== false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [showDeviceMenu, setShowDeviceMenu] = useState(false);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState('');

  const [layoutMode, setLayoutMode] = useState<'auto' | 'grid'>('auto');
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [turnConfigured, setTurnConfigured] = useState<boolean>(true);
  const [recommendedMaxP2pParticipants, setRecommendedMaxP2pParticipants] = useState<number>(8);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingUploading, setRecordingUploading] = useState(false);
  const [whiteboard, setWhiteboard] = useState<WhiteboardSnapshot>({
    isOpen: Boolean(isHost && lesson.allow_whiteboard_view),
    allowPupilDraw: lesson.allow_student_whiteboard === true,
    background: 'blank',
    items: [],
  });
  const [localBoardVisible, setLocalBoardVisible] = useState(false);
  const [wsReconnectTrigger, setWsReconnectTrigger] = useState(0);
  const [preJoinJoined, setPreJoinJoined] = useState(false);
  const [reRequestFlag, setReRequestFlag] = useState(false);
  const [localMediaVersion, setLocalMediaVersion] = useState(0);

  const roomContainerRef = useRef<HTMLDivElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const transportModeRef = useRef<'ws' | 'http' | null>(null);
  const httpConnIdRef = useRef<string | null>(null);
  const httpSendQueueRef = useRef<Promise<void>>(Promise.resolve());
  const httpEventHandlerRef = useRef<((msg: any) => Promise<void>) | null>(null);
  const lessonStatusRef = useRef(lesson.status);
  lessonStatusRef.current = lesson.status;
  const lessonEndedRef = useRef(lessonEnded);
  lessonEndedRef.current = lessonEnded;
  const onLessonEndedRef = useRef(onLessonEnded);
  onLessonEndedRef.current = onLessonEnded;
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerMetaRef = useRef<
    Map<
      string,
      {
        makingOffer: boolean;
        ignoreOffer: boolean;
        iceRestarted: boolean;
        audioTransceiver?: RTCRtpTransceiver;
        videoTransceiver?: RTCRtpTransceiver;
      }
    >
  >(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const selfPeerIdRef = useRef<string | null>(null);
  const rtcConfigRef = useRef<RTCConfiguration>(RTC_CONFIG);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingStartMsRef = useRef<number>(0);
  const preJoinJoinedRef = useRef(preJoinJoined);
  preJoinJoinedRef.current = preJoinJoined;
  const reRequestFlagRef = useRef(reRequestFlag);
  reRequestFlagRef.current = reRequestFlag;

  const isSignalReady = useCallback(() => {
    if (transportModeRef.current === 'ws') {
      return wsRef.current?.readyState === WebSocket.OPEN;
    }
    if (transportModeRef.current === 'http') {
      return Boolean(httpConnIdRef.current);
    }
    return false;
  }, []);

  const sendSignal = useCallback((payload: Record<string, unknown>): boolean => {
    if (transportModeRef.current === 'ws' && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    if (transportModeRef.current === 'http' && httpConnIdRef.current) {
      const connId = httpConnIdRef.current;
      httpSendQueueRef.current = httpSendQueueRef.current
        .then(async () => {
          const res = await apiClient.sendLiveSignal(connId, payload);
          if (res.ok && res.events.length > 0 && httpEventHandlerRef.current) {
            for (const ev of res.events) {
              await httpEventHandlerRef.current(ev);
            }
          }
        })
        .catch(() => {});
      return true;
    }
    return false;
  }, []);

  const refreshMediaDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      setAudioDevices(devs.filter((d) => d.kind === 'audioinput'));
      setVideoDevices(devs.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore enumeration failure
    }
  }, []);

  useEffect(() => {
    void refreshMediaDevices();
    void apiClient.fetchLiveIceConfig().then((cfg) => {
      if (cfg.iceServers?.length) {
        rtcConfigRef.current = { iceServers: cfg.iceServers };
      }
      setTurnConfigured(cfg.turnConfigured);
      setRecommendedMaxP2pParticipants(cfg.recommendedMaxP2pParticipants || 8);
    });
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [refreshMediaDevices]);

  // Elapsed lesson clock
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, sidePanel]);

  const formatDurationClock = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const syncLocalVideoPreview = useCallback(() => {
    const el = localVideoRef.current;
    if (!el) return;
    if (screenSharing && screenStreamRef.current) {
      if (el.srcObject !== screenStreamRef.current) el.srcObject = screenStreamRef.current;
      el.play().catch(() => {});
    } else if (localStreamRef.current) {
      if (el.srcObject !== localStreamRef.current) el.srcObject = localStreamRef.current;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [screenSharing]);

  useEffect(() => {
    syncLocalVideoPreview();
  }, [syncLocalVideoPreview, camEnabled, screenSharing, preJoinJoined, waitingStatus, localMediaVersion]);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = peerConnsRef.current.get(peerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // Ignore
      }
      peerConnsRef.current.delete(peerId);
    }
    peerMetaRef.current.delete(peerId);
    pendingIceRef.current.delete(peerId);
    remoteStreamsRef.current.delete(peerId);
    setRemoteStreams((prev) => {
      if (!prev[peerId]) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const attachLocalTracksToPeer = useCallback(
    (
      pc: RTCPeerConnection,
      meta: {
        audioTransceiver?: RTCRtpTransceiver;
        videoTransceiver?: RTCRtpTransceiver;
      }
    ) => {
      const stream = localStreamRef.current;
      const activeVideoTrack =
        screenStreamRef.current?.getVideoTracks()[0] || stream?.getVideoTracks()[0] || null;
      const activeAudioTrack = stream?.getAudioTracks()[0] || null;

      if (activeAudioTrack) {
        const sender = pc.addTrack(activeAudioTrack, stream || new MediaStream([activeAudioTrack]));
        meta.audioTransceiver = pc.getTransceivers().find((t) => t.sender === sender);
      } else {
        meta.audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
      }

      if (activeVideoTrack) {
        const sender = pc.addTrack(
          activeVideoTrack,
          screenStreamRef.current || stream || new MediaStream([activeVideoTrack])
        );
        meta.videoTransceiver = pc.getTransceivers().find((t) => t.sender === sender);
      } else {
        meta.videoTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' });
      }
    },
    []
  );

  const sendOfferToPeer = useCallback(
    async (peerId: string, pc: RTCPeerConnection, options?: RTCOfferOptions) => {
      const meta = peerMetaRef.current.get(peerId);
      if (!meta || !isSignalReady()) return;
      try {
        meta.makingOffer = true;
        const offer = await pc.createOffer(options);
        if (pc.signalingState !== 'stable' && !options?.iceRestart) return;
        await pc.setLocalDescription(offer);
        sendSignal({
          type: 'webrtc:offer',
          targetPeerId: peerId,
          sdp: pc.localDescription,
        });
      } catch {
        // Ignore offer negotiation race
      } finally {
        meta.makingOffer = false;
      }
    },
    [isSignalReady, sendSignal]
  );

  const createPeerConnection = useCallback(
    (targetPeerId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(targetPeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(rtcConfigRef.current);
      const meta = {
        makingOffer: false,
        ignoreOffer: false,
        iceRestarted: false,
        audioTransceiver: undefined as RTCRtpTransceiver | undefined,
        videoTransceiver: undefined as RTCRtpTransceiver | undefined,
      };
      peerConnsRef.current.set(targetPeerId, pc);
      peerMetaRef.current.set(targetPeerId, meta);

      attachLocalTracksToPeer(pc, meta);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: 'webrtc:ice',
            targetPeerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        const combined = remoteStreamsRef.current.get(targetPeerId) || new MediaStream();
        combined.getTracks().forEach((existingTrack) => {
          if (existingTrack.kind === event.track.kind && existingTrack.id !== event.track.id) {
            combined.removeTrack(existingTrack);
          }
        });
        if (!combined.getTracks().some((t) => t.id === event.track.id)) {
          combined.addTrack(event.track);
        }
        remoteStreamsRef.current.set(targetPeerId, combined);

        const publishUpdatedStream = () => {
          setRemoteStreams((prev) => ({
            ...prev,
            [targetPeerId]: new MediaStream(combined.getTracks()),
          }));
        };
        publishUpdatedStream();
        event.track.onended = () => {
          combined.removeTrack(event.track);
          publishUpdatedStream();
        };
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          meta.iceRestarted = false;
        } else if (pc.iceConnectionState === 'failed' && !meta.iceRestarted) {
          meta.iceRestarted = true;
          void sendOfferToPeer(targetPeerId, pc, { iceRestart: true });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          meta.iceRestarted = false;
        } else if (pc.connectionState === 'failed') {
          if (!meta.iceRestarted) {
            meta.iceRestarted = true;
            void sendOfferToPeer(targetPeerId, pc, { iceRestart: true });
          } else {
            closePeerConnection(targetPeerId);
          }
        } else if (pc.connectionState === 'closed') {
          closePeerConnection(targetPeerId);
        }
      };

      return pc;
    },
    [attachLocalTracksToPeer, closePeerConnection, sendOfferToPeer, sendSignal]
  );

  const flushPendingIce = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(peerId) || [];
    if (queued.length === 0) return;
    pendingIceRef.current.delete(peerId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale ICE
      }
    }
  }, []);

  const replaceOutgoingTrack = useCallback(async (kind: 'audio' | 'video', track: MediaStreamTrack | null) => {
    const entries = Array.from(peerConnsRef.current.entries());
    for (const [peerId, pc] of entries) {
      try {
        const meta = peerMetaRef.current.get(peerId);
        const mappedTransceiver = kind === 'audio' ? meta?.audioTransceiver : meta?.videoTransceiver;
        const transceiver =
          mappedTransceiver ||
          pc.getTransceivers().find(
            (t) => t.sender.track?.kind === kind || t.receiver.track?.kind === kind
          );

        if (transceiver) {
          const hadNoTrack = !transceiver.sender.track;
          transceiver.direction = 'sendrecv';
          await transceiver.sender.replaceTrack(track);
          if (hadNoTrack && track) {
            await sendOfferToPeer(peerId, pc);
          }
        } else if (track) {
          const sender = pc.addTrack(
            track,
            screenStreamRef.current || localStreamRef.current || new MediaStream([track])
          );
          const created = pc.getTransceivers().find((t) => t.sender === sender);
          if (meta && created) {
            if (kind === 'audio') meta.audioTransceiver = created;
            else meta.videoTransceiver = created;
          }
          await sendOfferToPeer(peerId, pc);
        }
      } catch {
        // Ignore track swap error on closing peer
      }
    }
  }, [sendOfferToPeer]);

  const describeMediaError = useCallback((err: unknown): string => {
    const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
    if (!window.isSecureContext) {
      return 'Browser blocked camera/microphone because this site is not loaded over HTTPS (required on phones and LAN devices).';
    }
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera/microphone permission was denied. Allow access in your browser address bar and tap Retry.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No camera or microphone hardware was detected on this device.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Camera or microphone is already in use by another app or browser tab.';
    }
    return 'Camera and microphone access unavailable. Tap Retry to allow permissions or continue in listen-and-chat mode.';
  }, []);

  const acquireCameraAndMic = useCallback(
    async (wantAudio: boolean, wantVideo: boolean): Promise<{ stream: MediaStream | null; notice: string | null }> => {
      if (!wantAudio && !wantVideo) {
        return { stream: null, notice: null };
      }
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        return {
          stream: null,
          notice: 'Camera and microphone require an HTTPS connection (browsers disable media access on non-HTTPS LAN addresses). Joined in listen-and-chat mode.',
        };
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return {
          stream: null,
          notice: 'This browser does not expose camera/microphone capture on this connection. Joined in listen-and-chat mode.',
        };
      }

      // 1. Try HD video + audio
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: wantAudio ? { echoCancellation: true, noiseSuppression: true } : false,
          video: wantVideo ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } : false,
        });
        return { stream: s, notice: null };
      } catch (firstErr) {
        // 2. Fallback to basic { audio, video: true } in case HD/facingMode constraint fails on phone or older laptop webcam
        if (wantAudio && wantVideo) {
          try {
            const basicStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            return { stream: basicStream, notice: null };
          } catch {
            // Continue to audio-only / video-only fallbacks
          }
        }

        // 3. Audio-only fallback
        if (wantAudio) {
          try {
            const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            return {
              stream: audioStream,
              notice: wantVideo ? 'Camera unavailable. Joined with microphone audio only.' : null,
            };
          } catch {
            // Continue to video-only fallback
          }
        }

        // 4. Video-only fallback (e.g. desktop without mic)
        if (wantVideo) {
          try {
            const videoStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
            return {
              stream: videoStream,
              notice: wantAudio ? 'Microphone unavailable. Joined with camera video only.' : null,
            };
          } catch {
            // Nothing available
          }
        }

        return { stream: null, notice: describeMediaError(firstErr) };
      }
    },
    [describeMediaError]
  );

  const handleRetryMedia = async () => {
    const wantAudio = isHost || lesson.allow_student_mic !== false;
    const wantVideo = isHost || lesson.allow_student_camera !== false;
    const { stream, notice } = await acquireCameraAndMic(wantAudio, wantVideo);

    if (stream) {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = stream;
      const aTrack = stream.getAudioTracks()[0] || null;
      const vTrack = stream.getVideoTracks()[0] || null;
      if (aTrack) {
        aTrack.enabled = wantAudio;
        await replaceOutgoingTrack('audio', aTrack);
      }
      if (vTrack) {
        vTrack.enabled = wantVideo;
        if (!screenSharing) await replaceOutgoingTrack('video', vTrack);
      }
      setMicEnabled(Boolean(aTrack && wantAudio));
      setCamEnabled(Boolean(vTrack && wantVideo));
      setLocalMediaVersion((v) => v + 1);
      syncLocalVideoPreview();
      sendSignal({
        type: 'media:state',
        micEnabled: Boolean(aTrack && wantAudio),
        camEnabled: Boolean(vTrack && wantVideo),
      });
    }
    setMediaNotice(notice);
  };

  // Pre-acquire camera/mic preview immediately on mount so the Google Meet Pre-Join / Waiting Lobby works smoothly
  useEffect(() => {
    if (activeProvider !== 'built_in_webrtc') return;
    let active = true;
    const wantAudio = isHost || lesson.allow_student_mic !== false;
    const wantVideo = isHost || lesson.allow_student_camera !== false;

    const preparePreview = async () => {
      if (localStreamRef.current || (!wantAudio && !wantVideo)) {
        if (!wantAudio && !wantVideo) {
          setMicEnabled(false);
          setCamEnabled(false);
        }
        return;
      }
      const { stream, notice } = await acquireCameraAndMic(wantAudio, wantVideo);
      if (!active) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (stream) {
        await refreshMediaDevices();
        localStreamRef.current = stream;
        stream.getAudioTracks().forEach((t) => {
          t.enabled = wantAudio;
        });
        stream.getVideoTracks().forEach((t) => {
          t.enabled = wantVideo;
        });
        setMicEnabled(stream.getAudioTracks().length > 0 && wantAudio);
        setCamEnabled(stream.getVideoTracks().length > 0 && wantVideo);
        setLocalMediaVersion((v) => v + 1);
      } else {
        setMicEnabled(false);
        setCamEnabled(false);
      }
      if (notice) setMediaNotice(notice);
    };

    void preparePreview();
    return () => {
      active = false;
    };
  }, [activeProvider, isHost, lesson.allow_student_mic, lesson.allow_student_camera, acquireCameraAndMic, refreshMediaDevices]);

  // Stop local & screen streams cleanly when leaving or unmounting the classroom modal
  useEffect(() => {
    return () => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    };
  }, []);

  // Main lifecycle for Built-In WebRTC Room (WebSocket + automatic HTTPS Classroom Relay fallback)
  useEffect(() => {
    if (activeProvider !== 'built_in_webrtc' || !preJoinJoined) return;

    let cancelled = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let connectTimeoutTimer: number | null = null;
    let httpPollTimer: number | null = null;
    let httpFallbackEngaged = false;

    const cleanupSignalingAndPeers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (connectTimeoutTimer !== null) {
        window.clearTimeout(connectTimeoutTimer);
        connectTimeoutTimer = null;
      }
      if (httpPollTimer !== null) {
        window.clearInterval(httpPollTimer);
        httpPollTimer = null;
      }
      peerConnsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {
          // Ignore
        }
      });
      peerConnsRef.current.clear();
      peerMetaRef.current.clear();
      pendingIceRef.current.clear();
      remoteStreamsRef.current.clear();
      setRemoteStreams({});
      if (transportModeRef.current === 'http' && httpConnIdRef.current) {
        const oldConnId = httpConnIdRef.current;
        void apiClient.sendLiveSignal(oldConnId, { type: 'room:leave' });
      }
      httpConnIdRef.current = null;
      httpEventHandlerRef.current = null;
      transportModeRef.current = null;
      if (ws) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'room:leave' }));
          }
          ws.close(1000, 'Left classroom');
        } catch {
          // Ignore
        }
      }
      wsRef.current = null;
    };

    const handleIncomingMessage = async (msg: any) => {
      if (cancelled || !msg || typeof msg.type !== 'string') return;

      if (msg.type === 'error') {
        setWsError(msg.message || 'Classroom connection error.');
        if (msg.code === 'AUTH_REQUIRED') {
          setWsStatus('error');
        }
        return;
      }

      if (msg.type === 'room:waiting_approval') {
        setWaitingStatus('waiting');
        setWaitingMessage(msg.message || 'Join request sent to your teacher. You will enter automatically once approved.');
        return;
      }

      if (msg.type === 'join_request:decision') {
        if (msg.decision === 'approved') {
          setWaitingStatus('none');
          setWaitingMessage(null);
        } else if (msg.decision === 'rejected') {
          setWaitingStatus('rejected');
          setWaitingMessage(msg.message || 'Your request to join this live lesson was declined by the teacher.');
        }
        return;
      }

      if (msg.type === 'join_request:updated' && Array.isArray(msg.waitingRequests)) {
        setWsWaitingRequests(msg.waitingRequests);
        return;
      }

      if (msg.type === 'room:init') {
        setWaitingStatus('none');
        setWaitingMessage(null);
        const myId = String(msg.selfPeerId);
        selfPeerIdRef.current = myId;
        setSelfPeerId(myId);
        const list: RoomParticipant[] = Array.isArray(msg.participants) ? msg.participants : [];
        setParticipants(list);
        if (Array.isArray(msg.waitingRequests)) {
          setWsWaitingRequests(msg.waitingRequests);
        }
        setChatMessages(Array.isArray(msg.chat) ? msg.chat : []);
        if (msg.whiteboard && typeof msg.whiteboard === 'object') {
          setWhiteboard({
            isOpen: Boolean(msg.whiteboard.isOpen),
            allowPupilDraw: Boolean(msg.whiteboard.allowPupilDraw),
            background: msg.whiteboard.background || 'blank',
            items: Array.isArray(msg.whiteboard.items) ? msg.whiteboard.items : [],
          });
          if (msg.whiteboard.isOpen) setLocalBoardVisible(true);
        }
        if (msg.ended) setLessonEnded(true);

        for (const peer of list) {
          if (peer.peerId === myId) continue;
          const pc = createPeerConnection(peer.peerId);
          await sendOfferToPeer(peer.peerId, pc);
        }
        return;
      }

      if (msg.type === 'participant:joined' && msg.participant) {
        setParticipants((prev) => {
          const exists = prev.some((p) => p.peerId === msg.participant.peerId);
          return exists
            ? prev.map((p) => (p.peerId === msg.participant.peerId ? msg.participant : p))
            : [...prev, msg.participant];
        });
        return;
      }

      if (msg.type === 'participant:updated' && msg.participant) {
        setParticipants((prev) =>
          prev.map((p) => (p.peerId === msg.participant.peerId ? msg.participant : p))
        );
        return;
      }

      if (msg.type === 'room:participants' && Array.isArray(msg.participants)) {
        setParticipants(msg.participants);
        return;
      }

      if (msg.type === 'participant:left' && msg.peerId) {
        setParticipants((prev) => prev.filter((p) => p.peerId !== msg.peerId));
        closePeerConnection(String(msg.peerId));
        return;
      }

      if (msg.type === 'chat:message' && msg.message) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.message.id)) return prev;
          return [...prev, msg.message];
        });
        return;
      }

      if (msg.type === 'webrtc:offer' && msg.fromPeerId && msg.sdp) {
        const fromPeerId = String(msg.fromPeerId);
        const pc = createPeerConnection(fromPeerId);
        const meta = peerMetaRef.current.get(fromPeerId);
        const isPolite = (selfPeerIdRef.current || '') < fromPeerId;
        const offerCollision = Boolean(meta?.makingOffer) || pc.signalingState !== 'stable';
        if (meta) {
          meta.ignoreOffer = !isPolite && offerCollision;
          if (meta.ignoreOffer) return;
        } else if (!isPolite && offerCollision) {
          return;
        }
        try {
          if (offerCollision && isPolite) {
            await pc.setLocalDescription({ type: 'rollback' });
          }
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushPendingIce(fromPeerId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({
            type: 'webrtc:answer',
            targetPeerId: fromPeerId,
            sdp: pc.localDescription,
          });
        } catch {
          // Ignore SDP negotiation error
        }
        return;
      }

      if (msg.type === 'webrtc:answer' && msg.fromPeerId && msg.sdp) {
        const fromPeerId = String(msg.fromPeerId);
        const pc = peerConnsRef.current.get(fromPeerId);
        if (pc) {
          try {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              await flushPendingIce(fromPeerId, pc);
            }
          } catch {
            // Ignore
          }
        }
        return;
      }

      if (msg.type === 'webrtc:ice' && msg.fromPeerId && msg.candidate) {
        const peerId = String(msg.fromPeerId);
        const pc = peerConnsRef.current.get(peerId);
        const meta = peerMetaRef.current.get(peerId);
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {
            if (!meta?.ignoreOffer) {
              // Ignore stale ICE
            }
          }
        } else {
          const arr = pendingIceRef.current.get(peerId) || [];
          arr.push(msg.candidate);
          pendingIceRef.current.set(peerId, arr);
        }
        return;
      }

      if (msg.type === 'room:mute_command') {
        if (!isHost) {
          localStreamRef.current?.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
          setMicEnabled(false);
          setHostActionNotice(`${msg.by || 'Teacher'} muted your microphone.`);
          setTimeout(() => setHostActionNotice(null), 4000);
        }
        return;
      }

      if (msg.type === 'whiteboard:state_updated' && msg.whiteboard) {
        const nextOpen = typeof msg.whiteboard.isOpen === 'boolean' ? msg.whiteboard.isOpen : undefined;
        setWhiteboard((prev) => ({
          ...prev,
          isOpen: nextOpen !== undefined ? nextOpen : prev.isOpen,
          allowPupilDraw:
            typeof msg.whiteboard.allowPupilDraw === 'boolean'
              ? msg.whiteboard.allowPupilDraw
              : prev.allowPupilDraw,
          background: msg.whiteboard.background || prev.background,
          items: Array.isArray(msg.whiteboard.items)
            ? msg.whiteboard.items
            : !isHost && nextOpen === false
            ? []
            : prev.items,
        }));
        if (typeof msg.whiteboard.isOpen === 'boolean') {
          setLocalBoardVisible(msg.whiteboard.isOpen);
          if (!isHost) {
            setHostActionNotice(
              msg.whiteboard.isOpen
                ? `${msg.by || 'Host'} opened the classroom whiteboard.`
                : `${msg.by || 'Host'} closed the classroom whiteboard.`
            );
            setTimeout(() => setHostActionNotice(null), 3000);
          }
        }
        return;
      }

      if (msg.type === 'whiteboard:item_added' && msg.item) {
        setWhiteboard((prev) => {
          if (prev.items.some((i) => i.id === msg.item.id)) return prev;
          return {
            ...prev,
            items: [...prev.items, msg.item],
          };
        });
        return;
      }

      if (msg.type === 'whiteboard:item_removed' && msg.itemId) {
        setWhiteboard((prev) => ({
          ...prev,
          items: prev.items.filter((i) => i.id !== msg.itemId),
        }));
        return;
      }

      if (msg.type === 'whiteboard:cleared') {
        setWhiteboard((prev) => ({ ...prev, items: [] }));
        if (msg.by) {
          setHostActionNotice(`${msg.by} cleared the classroom whiteboard.`);
          setTimeout(() => setHostActionNotice(null), 3000);
        }
        return;
      }

      if (msg.type === 'room:ended') {
        setLessonEnded(true);
        setHostActionNotice(`Lesson ended by ${msg.endedBy || 'teacher'}.`);
        onLessonEndedRef.current?.(lesson.lesson_id);
      }
    };

    const startHttpRelay = async (): Promise<boolean> => {
      if (cancelled || httpFallbackEngaged) return false;
      httpFallbackEngaged = true;
      if (connectTimeoutTimer !== null) {
        window.clearTimeout(connectTimeoutTimer);
        connectTimeoutTimer = null;
      }
      if (ws) {
        try {
          ws.onclose = null;
          ws.onerror = null;
          ws.onmessage = null;
          ws.onopen = null;
          ws.close();
        } catch {
          // Ignore
        }
        ws = null;
        wsRef.current = null;
      }

      const connId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      transportModeRef.current = 'http';
      httpConnIdRef.current = connId;
      httpEventHandlerRef.current = handleIncomingMessage;

      const joinRes = await apiClient.sendLiveSignal(connId, {
        type: 'room:join',
        lessonId: lesson.lesson_id,
        displayName,
        micEnabled: Boolean(localStreamRef.current?.getAudioTracks().some((t) => t.enabled)),
        camEnabled: Boolean(localStreamRef.current?.getVideoTracks().some((t) => t.enabled)),
        reactivate: isHost && lessonStatusRef.current === 'live',
        reRequest: reRequestFlagRef.current,
      });

      if (cancelled) return false;

      if (!joinRes.reachable) {
        transportModeRef.current = null;
        httpConnIdRef.current = null;
        setMediaNotice('Switched to Embedded Jitsi Classroom because this server does not run Node live signaling.');
        setActiveProvider('jitsi_meet');
        return false;
      }

      if (!joinRes.ok) {
        transportModeRef.current = null;
        httpConnIdRef.current = null;
        setWsStatus('error');
        setWsError(
          joinRes.status === 401
            ? 'Your classroom session expired on the server. Please sign out and sign in again to connect.'
            : joinRes.error || 'Could not connect to live classroom server. Click Reconnect to try again.'
        );
        return false;
      }

      setWsStatus('connected');
      setWsError(null);
      setReRequestFlag(false);
      for (const ev of joinRes.events) {
        await handleIncomingMessage(ev);
      }

      httpPollTimer = window.setInterval(async () => {
        if (cancelled || transportModeRef.current !== 'http' || !httpConnIdRef.current) return;
        const pollRes = await apiClient.pollLiveEvents(httpConnIdRef.current);
        if (cancelled || transportModeRef.current !== 'http') return;
        if (!pollRes.reachable) return;
        if (pollRes.status === 401) {
          setWsStatus('error');
          setWsError('Your classroom session expired on the server. Click Reconnect or sign in again.');
          if (httpPollTimer !== null) {
            window.clearInterval(httpPollTimer);
            httpPollTimer = null;
          }
          return;
        }
        if (pollRes.ok && pollRes.events.length > 0) {
          for (const ev of pollRes.events) {
            await handleIncomingMessage(ev);
          }
        }
      }, 650);

      return true;
    };

    const init = async () => {
      setWsStatus('connecting');
      setWsError(null);

      const authCtx = await apiClient.ensureLiveConnectionContext();
      if (cancelled) return;

      if (!authCtx.nodeAvailable) {
        setMediaNotice('Switched to Embedded Jitsi Classroom (active PHP/cPanel hosting does not support Node WebSockets).');
        setActiveProvider('jitsi_meet');
        return;
      }

      if (!authCtx.authenticated || !authCtx.token) {
        setWsStatus('error');
        setWsError('Your live classroom login session expired on the server. Please sign out and sign in again, then click Reconnect.');
        return;
      }

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = `?token=${encodeURIComponent(authCtx.token)}`;
      const wsUrl = `${wsProto}//${window.location.host}/ws/live-lessons${qs}`;

      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;
        transportModeRef.current = 'ws';
      } catch {
        void startHttpRelay();
        return;
      }

      let wsOpened = false;
      connectTimeoutTimer = window.setTimeout(() => {
        if (!cancelled && !wsOpened && !httpFallbackEngaged) {
          void startHttpRelay();
        }
      }, 3000);

      ws.onopen = () => {
        if (cancelled || httpFallbackEngaged) return;
        wsOpened = true;
        if (connectTimeoutTimer !== null) {
          window.clearTimeout(connectTimeoutTimer);
          connectTimeoutTimer = null;
        }
        transportModeRef.current = 'ws';
        setWsStatus('connected');
        setWsError(null);
        ws?.send(
          JSON.stringify({
            type: 'room:join',
            lessonId: lesson.lesson_id,
            displayName,
            micEnabled: Boolean(localStreamRef.current?.getAudioTracks().some((t) => t.enabled)),
            camEnabled: Boolean(localStreamRef.current?.getVideoTracks().some((t) => t.enabled)),
            reactivate: isHost && lessonStatusRef.current === 'live',
            reRequest: reRequestFlagRef.current,
          })
        );
        setReRequestFlag(false);
      };

      ws.onmessage = async (event) => {
        if (cancelled || httpFallbackEngaged) return;
        let msg: any;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        await handleIncomingMessage(msg);
      };

      ws.onerror = () => {
        if (cancelled || httpFallbackEngaged) return;
        if (!wsOpened && !selfPeerIdRef.current) {
          void startHttpRelay();
        }
      };

      ws.onclose = (ev) => {
        if (cancelled || httpFallbackEngaged) return;
        if (connectTimeoutTimer !== null) {
          window.clearTimeout(connectTimeoutTimer);
          connectTimeoutTimer = null;
        }
        if (ev.code === 4401) {
          setWsStatus('error');
          setWsError('Live classroom session expired on the server. Please sign out and sign in again.');
          return;
        }
        if (!wsOpened || (ev.code === 1006 && !selfPeerIdRef.current)) {
          void startHttpRelay();
          return;
        }
        setWsStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
        if (ev.code !== 1000 && !lessonEndedRef.current) {
          reconnectTimer = window.setTimeout(() => {
            if (!cancelled) setWsReconnectTrigger((c) => c + 1);
          }, 2000);
        }
      };
    };

    void init();

    return () => {
      cancelled = true;
      cleanupSignalingAndPeers();
    };
  }, [
    activeProvider,
    preJoinJoined,
    wsReconnectTrigger,
    lesson.lesson_id,
    lesson.allow_student_mic,
    lesson.allow_student_camera,
    displayName,
    isHost,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ]);

  const sendMediaState = (next: { micEnabled?: boolean; camEnabled?: boolean; screenSharing?: boolean }) => {
    sendSignal({ type: 'media:state', ...next });
  };

  const handleToggleMic = async () => {
    if (!isHost && lesson.allow_student_mic === false) {
      setMediaNotice('Microphone is disabled for pupils by the teacher in this lesson.');
      return;
    }
    const stream = localStreamRef.current;
    const existingTrack = stream?.getAudioTracks()[0];
    if (existingTrack) {
      const next = !micEnabled;
      existingTrack.enabled = next;
      setMicEnabled(next);
      sendMediaState({ micEnabled: next });
      return;
    }
    // Acquire mic on demand
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice(describeMediaError(new Error('SecurityError')));
      return;
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const newTrack = audioStream.getAudioTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = audioStream;
      } else {
        localStreamRef.current.addTrack(newTrack);
      }
      await replaceOutgoingTrack('audio', newTrack);
      setMicEnabled(true);
      setLocalMediaVersion((v) => v + 1);
      sendMediaState({ micEnabled: true });
      setMediaNotice(null);
    } catch (err) {
      setMediaNotice(describeMediaError(err));
    }
  };

  const handleToggleCam = async () => {
    if (!isHost && lesson.allow_student_camera === false) {
      setMediaNotice('Camera is disabled for pupils by the teacher in this lesson.');
      return;
    }
    const stream = localStreamRef.current;
    const existingTrack = stream?.getVideoTracks()[0];
    if (existingTrack) {
      const next = !camEnabled;
      existingTrack.enabled = next;
      setCamEnabled(next);
      setLocalMediaVersion((v) => v + 1);
      sendMediaState({ camEnabled: next });
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMediaNotice(describeMediaError(new Error('SecurityError')));
      return;
    }
    try {
      let videoStream: MediaStream;
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        });
      } catch {
        videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      const newTrack = videoStream.getVideoTracks()[0];
      if (!localStreamRef.current) {
        localStreamRef.current = videoStream;
      } else {
        localStreamRef.current.addTrack(newTrack);
      }
      if (!screenSharing) {
        await replaceOutgoingTrack('video', newTrack);
      }
      setCamEnabled(true);
      setLocalMediaVersion((v) => v + 1);
      syncLocalVideoPreview();
      sendMediaState({ camEnabled: true });
      setMediaNotice(null);
    } catch (err) {
      setMediaNotice(describeMediaError(err));
    }
  };

  const stopScreenShare = async () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);
    const camTrack = camEnabled ? localStreamRef.current?.getVideoTracks()[0] || null : null;
    await replaceOutgoingTrack('video', camTrack);
    syncLocalVideoPreview();
    sendMediaState({ screenSharing: false });
  };

  const handleToggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!isHost && lesson.allow_student_screen_share === false) {
      setMediaNotice('Screen sharing is disabled for pupils by the teacher in this lesson.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setMediaNotice('Screen sharing is not supported in this browser.');
      return;
    }
    try {
      let dispStream: MediaStream;
      try {
        dispStream = await navigator.mediaDevices.getDisplayMedia({
          video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: true,
        });
      } catch {
        dispStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
      }
      const dispTrack = dispStream.getVideoTracks()[0];
      if (!dispTrack) return;
      screenStreamRef.current = dispStream;
      dispTrack.onended = () => {
        void stopScreenShare();
      };
      setScreenSharing(true);
      await replaceOutgoingTrack('video', dispTrack);
      syncLocalVideoPreview();
      sendMediaState({ screenSharing: true });
      setMediaNotice(null);
    } catch {
      // User cancelled screen picker
    }
  };

  const handleToggleWhiteboard = () => {
    if (isHost) {
      const nextOpen = !whiteboard.isOpen;
      setWhiteboard((prev) => ({ ...prev, isOpen: nextOpen }));
      setLocalBoardVisible(nextOpen);
      sendSignal({ type: 'whiteboard:state', isOpen: nextOpen });
    } else {
      setLocalBoardVisible((prev) => !prev);
    }
  };

  const handleWhiteboardAddItem = useCallback((item: WhiteboardItem) => {
    setWhiteboard((prev) => {
      if (prev.items.some((i) => i.id === item.id)) return prev;
      return { ...prev, items: [...prev.items, item] };
    });
    sendSignal({ type: 'whiteboard:item_add', item });
  }, [sendSignal]);

  const handleWhiteboardRemoveItem = useCallback((itemId: string) => {
    setWhiteboard((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== itemId),
    }));
    sendSignal({ type: 'whiteboard:item_remove', itemId });
  }, [sendSignal]);

  const handleWhiteboardUndo = useCallback(() => {
    sendSignal({ type: 'whiteboard:undo' });
  }, [sendSignal]);

  const handleWhiteboardClear = useCallback(() => {
    if (!isHost) return;
    setWhiteboard((prev) => ({ ...prev, items: [] }));
    sendSignal({ type: 'whiteboard:clear' });
  }, [isHost, sendSignal]);

  const handleWhiteboardBackground = useCallback(
    (bg: WhiteboardBackground) => {
      if (!isHost) return;
      setWhiteboard((prev) => ({ ...prev, background: bg }));
      sendSignal({ type: 'whiteboard:state', background: bg });
    },
    [isHost, sendSignal]
  );

  const handleWhiteboardTogglePupilDraw = useCallback(
    (allow: boolean) => {
      if (!isHost) return;
      setWhiteboard((prev) => ({ ...prev, allowPupilDraw: allow }));
      sendSignal({ type: 'whiteboard:state', allowPupilDraw: allow });
    },
    [isHost, sendSignal]
  );

  const handleToggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    sendSignal({ type: 'hand:toggle', handRaised: next });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    if (sendSignal({ type: 'chat:message', text })) {
      setChatInput('');
    }
  };

  const handleHostMuteAll = () => {
    if (!isHost || !isSignalReady()) return;
    sendSignal({ type: 'room:host_mute_all' });
    setHostActionNotice('Muted all pupil microphones.');
    setTimeout(() => setHostActionNotice(null), 3000);
  };

  const handleHostMutePeer = (targetPeerId: string, name: string) => {
    if (!isHost || !isSignalReady()) return;
    sendSignal({ type: 'room:host_mute_peer', targetPeerId });
    setHostActionNotice(`Muted ${name}.`);
    setTimeout(() => setHostActionNotice(null), 2500);
  };

  const handleHostLowerAllHands = () => {
    if (!isHost || !isSignalReady()) return;
    sendSignal({ type: 'room:host_lower_all_hands' });
    setHostActionNotice('Lowered all raised hands.');
    setTimeout(() => setHostActionNotice(null), 2500);
  };

  const handleReviewWaitingRequest = (req: WaitingRequestItem, decision: 'approved' | 'rejected') => {
    if (!isHost) return;
    sendSignal({
      type: 'join_request:review',
      targetUserId: req.userId,
      decision,
    });
    dbStore.reviewLiveLessonJoinRequest(lesson.lesson_id, req.userId, decision, displayName, {
      student_id: req.studentId,
      student_name: req.name,
      admission_no: req.admissionNo,
      class_id: req.classId,
    });
    void apiClient.pushStateToMysql(dbStore.getState());
    setWsWaitingRequests((prev) => prev.filter((item) => item.userId !== req.userId));
    setHostActionNotice(
      decision === 'approved' ? `Admitted ${req.name} into the classroom.` : `Declined join request from ${req.name}.`
    );
    setTimeout(() => setHostActionNotice(null), 3000);
  };

  const handleApproveAllWaitingRequests = () => {
    if (!isHost) return;
    sendSignal({ type: 'join_request:approve_all' });
    dbStore.approveAllLiveLessonJoinRequests(lesson.lesson_id, displayName);
    void apiClient.pushStateToMysql(dbStore.getState());
    setWsWaitingRequests([]);
    setHostActionNotice('Admitted all waiting pupils into the classroom.');
    setTimeout(() => setHostActionNotice(null), 3000);
  };

  const handleUnlockClassroomAudio = () => {
    document.querySelectorAll('audio[data-live-audio="1"]').forEach((el) => {
      const audioEl = el as HTMLAudioElement;
      audioEl.play().catch(() => {});
    });
    setAudioBlockedNotice(false);
  };

  const handleSwitchDevice = async (kind: 'audio' | 'video', deviceId: string) => {
    if (!deviceId || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia(
        kind === 'audio'
          ? { audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true } }
          : { video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } }
      );
      const newTrack = kind === 'audio' ? s.getAudioTracks()[0] : s.getVideoTracks()[0];
      if (!newTrack) return;
      if (!localStreamRef.current) {
        localStreamRef.current = new MediaStream([newTrack]);
      } else {
        localStreamRef.current
          .getTracks()
          .filter((t) => t.kind === kind)
          .forEach((old) => {
            localStreamRef.current?.removeTrack(old);
            old.stop();
          });
        localStreamRef.current.addTrack(newTrack);
      }
      if (kind === 'audio') {
        newTrack.enabled = micEnabled;
        setSelectedAudioId(deviceId);
        await replaceOutgoingTrack('audio', newTrack);
      } else {
        newTrack.enabled = camEnabled;
        setSelectedVideoId(deviceId);
        if (!screenSharing) {
          await replaceOutgoingTrack('video', newTrack);
        }
        syncLocalVideoPreview();
      }
    } catch (err) {
      setMediaNotice(describeMediaError(err));
    }
  };

  const handleToggleFullscreen = async () => {
    const el = roomContainerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const handleEndLesson = () => {
    if (!isHost) return;
    sendSignal({ type: 'room:end' });
    dbStore.setLiveLessonStatus(lesson.lesson_id, 'ended');
    onLessonEnded?.(lesson.lesson_id);
    setConfirmEndOpen(false);
    onClose();
  };

  const handleCopyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(lesson.room_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const persistedPendingReqs: WaitingRequestItem[] = isHost
    ? dbStore
        .getLiveLessonJoinRequests(lesson.lesson_id)
        .filter((r) => r.status === 'pending')
        .map((r) => ({
          userId: Number(r.user_id),
          studentId: r.student_id,
          name: r.requester_name || r.student_name || `Learner #${r.user_id}`,
          role: r.requester_role || 'student',
          admissionNo: r.admission_no,
          classId: r.class_id,
          requestedAt: r.requested_at,
        }))
    : [];

  const combinedPendingMap = new Map<number, WaitingRequestItem>();
  persistedPendingReqs.forEach((r) => combinedPendingMap.set(r.userId, r));
  wsWaitingRequests.forEach((r) => combinedPendingMap.set(r.userId, r));
  const combinedPendingRequests = Array.from(combinedPendingMap.values());

  const remoteParticipants = participants.filter((p) => p.peerId !== selfPeerId);
  const remotePresenter = remoteParticipants.find((p) => p.screenSharing);
  const pinnedParticipant = pinnedPeerId
    ? remoteParticipants.find((p) => p.peerId === pinnedPeerId) || null
    : null;
  const spotlightRemote = remotePresenter || (layoutMode === 'auto' ? pinnedParticipant : null);
  const isBoardDisplayed = localBoardVisible && (isHost || whiteboard.isOpen);
  const isSpotlightLayout = Boolean(isBoardDisplayed || (layoutMode === 'auto' && (screenSharing || spotlightRemote)));
  const raisedHandsCount = participants.filter((p) => p.handRaised).length;
  const jitsiRoomName = sanitizeRoomSlug(lesson.room_code, lesson.lesson_id);
  const jitsiUrl = `https://meet.jit.si/${jitsiRoomName}`;

  const gridColsClass =
    remoteParticipants.length === 0
      ? 'grid-cols-1 max-w-3xl mx-auto'
      : remoteParticipants.length === 1
      ? 'grid-cols-1 md:grid-cols-2'
      : remoteParticipants.length <= 3
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  useEffect(() => {
    syncLocalVideoPreview();
  }, [syncLocalVideoPreview, isSpotlightLayout, isBoardDisplayed, localMediaVersion, preJoinJoined, waitingStatus, activeProvider]);

  const hasLocalVideo = Boolean(
    (camEnabled && localStreamRef.current?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)) ||
      screenSharing
  );
  const selfSpeaking = useIsSpeaking(localStreamRef.current, micEnabled);
  const pupilNeedsApproval =
    !isHost &&
    _userRole === 'student' &&
    (lesson.meeting_type || 'class_lesson') === 'class_lesson' &&
    lesson.require_join_approval !== false;

  const handleEnterFromPreJoin = () => {
    if (isHost && lesson.status !== 'live') {
      dbStore.setLiveLessonStatus(lesson.lesson_id, 'live');
      void apiClient.pushStateToMysql(dbStore.getState());
    }
    if (pupilNeedsApproval) {
      setWaitingStatus('waiting');
      setWaitingMessage('Asking to be let in — waiting for your teacher to admit you...');
    }
    setPreJoinJoined(true);
  };

  const meetingLabel =
    lesson.meeting_type === 'staff_meeting'
      ? 'Live Staff Meeting'
      : lesson.meeting_type === 'parent_meeting'
      ? 'Live Parent Meeting'
      : lesson.meeting_type === 'all_school'
      ? 'Live School Assembly'
      : 'Live Classroom';

  return (
    <div ref={roomContainerRef} className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
              <Radio className="w-3.5 h-3.5" />
              <span>{lessonEnded ? 'Ended' : meetingLabel}</span>
            </span>
            <h2 className="text-sm sm:text-base font-bold text-white truncate">{lesson.title}</h2>
          </div>
          <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
            <span>{lesson.subject}</span>
            <span>·</span>
            <span>{lesson.class_name || (lesson.class_id === 0 ? 'All Classes' : `Class #${lesson.class_id}`)}</span>
            <span>·</span>
            <span>Host: {lesson.teacher_name}</span>
            <span>·</span>
            <span className="font-mono text-slate-300">Room: {lesson.room_code}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono tabular-nums text-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{formatDurationClock(elapsedSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setLayoutMode((m) => (m === 'auto' ? 'grid' : 'auto'))}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            title="Switch between Spotlight and Grid layout"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{layoutMode === 'auto' ? 'Auto Layout' : 'Grid View'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleFullscreen()}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Classroom'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleCopyRoomCode}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCode ? 'Copied Code' : 'Copy Code'}</span>
          </button>

          {activeProvider !== 'jitsi_meet' && (
            <button
              type="button"
              onClick={() => setActiveProvider('jitsi_meet')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              title="Switch to Embedded Jitsi Meet room"
            >
              Use Jitsi Mode
            </button>
          )}
          {activeProvider !== 'built_in_webrtc' && lesson.provider === 'built_in_webrtc' && (
            <button
              type="button"
              onClick={() => setActiveProvider('built_in_webrtc')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              Use Built-In Classroom
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {activeProvider === 'external_link' ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-white">External Video Conference Link</h3>
                <p className="text-xs text-slate-400">
                  This lesson is hosted on an external meeting platform.
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-300 space-y-1.5 bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
              <div><strong className="text-slate-100">Subject:</strong> {lesson.subject}</div>
              <div><strong className="text-slate-100">Teacher:</strong> {lesson.teacher_name}</div>
              <div><strong className="text-slate-100">Schedule:</strong> {lesson.scheduled_date} at {lesson.start_time} ({lesson.duration_minutes} mins)</div>
              {lesson.notes && <div><strong className="text-slate-100">Notes:</strong> {lesson.notes}</div>}
            </div>
            {lesson.external_url ? (
              <a
                href={lesson.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open Meeting Link in New Tab</span>
              </a>
            ) : (
              <div className="p-3 bg-amber-950/50 border border-amber-700/60 text-amber-200 rounded-lg text-xs">
                No external meeting URL was provided for this lesson.
              </div>
            )}
          </div>
        </div>
      ) : activeProvider === 'jitsi_meet' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-4 py-2 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>Embedded Jitsi Meet Room: <strong className="font-mono text-white">{jitsiRoomName}</strong></span>
            <a
              href={jitsiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Jitsi in New Tab</span>
            </a>
          </div>
          <iframe
            title={`Jitsi Classroom - ${lesson.title}`}
            src={`${jitsiUrl}#userInfo.displayName="${encodeURIComponent(displayName)}"`}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="w-full flex-1 border-0 bg-slate-950"
          />
        </div>
      ) : !preJoinJoined || waitingStatus !== 'none' ? (
        <div className="flex-1 overflow-y-auto flex items-center justify-center p-4 sm:p-8">
          <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Google Meet-style Live Self Camera & Mic Preview */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative bg-slate-900 border border-slate-700/80 rounded-2xl overflow-hidden aspect-video flex items-center justify-center shadow-2xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover -scale-x-100 ${
                    hasLocalVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                />
                {!hasLocalVideo && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 p-4 text-center bg-slate-900">
                    <div className="w-16 h-16 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-xl shadow-lg">
                      {getInitials(displayName)}
                    </div>
                    <div className="text-sm font-semibold text-slate-100">{displayName}</div>
                    <div className="text-xs text-slate-400">
                      {camEnabled ? 'Camera starting...' : 'Camera is off'}
                    </div>
                  </div>
                )}

                <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-slate-950/75 border border-slate-700/60 text-[11px] font-medium text-slate-200 backdrop-blur-xs">
                    {displayName} {isHost ? '· Teacher / Host' : ''}
                  </span>
                  {selfSpeaking && micEnabled && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 text-[10px] font-bold">
                      Mic Active
                    </span>
                  )}
                </div>

                {/* Floating Google Meet-style Pre-Join Mic/Cam Controls */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleMic()}
                    className={`p-3 rounded-full border transition-colors cursor-pointer shadow-lg ${
                      micEnabled
                        ? 'bg-slate-900/85 hover:bg-slate-800 border-slate-600 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white'
                    }`}
                    title={micEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
                  >
                    {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleCam()}
                    className={`p-3 rounded-full border transition-colors cursor-pointer shadow-lg ${
                      camEnabled
                        ? 'bg-slate-900/85 hover:bg-slate-800 border-slate-600 text-white'
                        : 'bg-rose-600 hover:bg-rose-500 border-rose-500 text-white'
                    }`}
                    title={camEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
                  >
                    {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeviceMenu((v) => !v)}
                    className="p-3 rounded-full bg-slate-900/85 hover:bg-slate-800 border border-slate-600 text-white cursor-pointer shadow-lg"
                    title="Select Camera & Microphone"
                  >
                    <Settings2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showDeviceMenu && (
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <label className="text-slate-300 font-semibold">Mic:</label>
                    <select
                      value={selectedAudioId}
                      onChange={(e) => void handleSwitchDevice('audio', e.target.value)}
                      className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-100 text-xs max-w-[190px]"
                    >
                      <option value="">Default Microphone</option>
                      {audioDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Microphone ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-slate-300 font-semibold">Camera:</label>
                    <select
                      value={selectedVideoId}
                      onChange={(e) => void handleSwitchDevice('video', e.target.value)}
                      className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-100 text-xs max-w-[190px]"
                    >
                      <option value="">Default Camera</option>
                      {videoDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {mediaNotice && (
                <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => void handleRetryMedia()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry Camera &amp; Mic</span>
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Ready to Join / Asking to Join / Declined */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-700/80 rounded-2xl p-6 space-y-4 shadow-2xl">
              {waitingStatus === 'rejected' ? (
                <>
                  <div className="w-12 h-12 rounded-full bg-rose-950/70 border border-rose-700 text-rose-400 flex items-center justify-center">
                    <UserX className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Join Request Declined</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {waitingMessage || 'Your request to join this live lesson was declined by the teacher.'}
                    </p>
                  </div>
                </>
              ) : waitingStatus === 'waiting' ? (
                <>
                  <div className="w-12 h-12 rounded-full bg-amber-950/70 border border-amber-700 text-amber-400 flex items-center justify-center">
                    <Hourglass className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Asking to be let in...</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {waitingMessage ||
                        'Your request has been sent to the teacher. You will enter the live classroom automatically as soon as they admit you.'}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-950/80 border border-blue-700/50 text-blue-200 text-[11px] font-semibold">
                      {lesson.class_name || (lesson.class_id === 0 ? 'All Classes' : `Class #${lesson.class_id}`)}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-2">
                      {pupilNeedsApproval ? 'Ask to join this class lesson?' : 'Ready to join?'}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      {pupilNeedsApproval
                        ? `This lesson is customised for ${lesson.class_name || 'your class'}. Submit a join request so ${lesson.teacher_name} can admit you.`
                        : `Check your camera and microphone before entering ${lesson.title}.`}
                    </p>
                  </div>
                </>
              )}

              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                <div><strong className="text-slate-100">Lesson:</strong> {lesson.title}</div>
                <div><strong className="text-slate-100">Subject:</strong> {lesson.subject}</div>
                <div><strong className="text-slate-100">Teacher:</strong> {lesson.teacher_name}</div>
                <div><strong className="text-slate-100">Room Code:</strong> <span className="font-mono text-indigo-300">{lesson.room_code}</span></div>
                {lesson.notes && <div className="pt-1 text-slate-400">{lesson.notes}</div>}
              </div>

              {wsError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700/60 text-rose-100 text-xs space-y-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{wsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWsError(null);
                      setWsReconnectTrigger((c) => c + 1);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer border border-slate-600"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reconnect</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {!preJoinJoined ? (
                  <button
                    type="button"
                    onClick={handleEnterFromPreJoin}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer shadow-lg transition-colors"
                  >
                    {pupilNeedsApproval ? <UserCheck className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                    <span>
                      {isHost
                        ? lesson.status === 'live'
                          ? 'Join Live Classroom'
                          : 'Go Live & Join Classroom'
                        : pupilNeedsApproval
                        ? 'Ask to Join Lesson'
                        : 'Join Now'}
                    </span>
                  </button>
                ) : waitingStatus === 'rejected' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReRequestFlag(true);
                      setWaitingStatus('waiting');
                      setWaitingMessage('Re-sending join request to your teacher...');
                      setWsReconnectTrigger((c) => c + 1);
                    }}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Ask to Join Again
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer border border-slate-700"
                >
                  {waitingStatus === 'waiting' ? 'Cancel Request' : 'Back'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Video Stage */}
          <div className="flex-1 flex flex-col min-w-0 p-4 overflow-y-auto gap-3">
            {/* Host Waiting-Room Admission Banner */}
            {isHost && combinedPendingRequests.length > 0 && (
              <div className="px-3.5 py-2.5 rounded-lg bg-amber-950/70 border border-amber-600/70 text-amber-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <strong>{combinedPendingRequests.length}</strong> pupil{combinedPendingRequests.length === 1 ? ' is' : 's are'} requesting to join this lesson
                    {combinedPendingRequests[0] ? ` (${combinedPendingRequests[0].name}${combinedPendingRequests.length > 1 ? ` +${combinedPendingRequests.length - 1}` : ''})` : ''}.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleApproveAllWaitingRequests}
                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    Admit All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanel('requests')}
                    className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                  >
                    Review ({combinedPendingRequests.length})
                  </button>
                </div>
              </div>
            )}

            {/* Audio Blocked Autoplay Unlock Banner */}
            {audioBlockedNotice && (
              <div className="px-3.5 py-2.5 rounded-lg bg-indigo-950/80 border border-indigo-500 text-indigo-100 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-indigo-300 shrink-0" />
                  <span>Your browser paused incoming classroom audio. Tap to hear your teacher and classmates.</span>
                </div>
                <button
                  type="button"
                  onClick={handleUnlockClassroomAudio}
                  className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer shrink-0"
                >
                  Tap to Enable Classroom Audio
                </button>
              </div>
            )}

            {/* Inline Notices */}
            {wsError && (
              <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-700/60 text-rose-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{wsError}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWsError(null);
                      setWsReconnectTrigger((c) => c + 1);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer whitespace-nowrap border border-slate-600"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reconnect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveProvider('jitsi_meet')}
                    className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Switch to Jitsi Room
                  </button>
                </div>
              </div>
            )}

            {mediaNotice && (
              <div className="px-3 py-2 rounded-lg bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>{mediaNotice}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleRetryMedia()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Enable / Retry Camera &amp; Mic</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    className="text-amber-300 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {hostActionNotice && (
              <div className="px-3 py-2 rounded-lg bg-indigo-950/70 border border-indigo-700/60 text-indigo-100 text-xs">
                {hostActionNotice}
              </div>
            )}

            {(participants.length >= recommendedMaxP2pParticipants || (!turnConfigured && wsError)) && (
              <div className="px-3.5 py-2 rounded-lg bg-amber-950/70 border border-amber-600/60 text-amber-100 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  {participants.length >= recommendedMaxP2pParticipants
                    ? `Large class P2P mesh (${participants.length} peers connected; recommended limit ${recommendedMaxP2pParticipants}). Students on slower connections may switch cameras off or open Jitsi Room.`
                    : 'No TURN relay configured on server; strict campus firewalls/NATs may block peer media.'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveProvider('jitsi_meet')}
                  className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shrink-0"
                >
                  Open Jitsi SFU Room
                </button>
              </div>
            )}

            {lessonEnded && (
              <div className="p-3 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs flex items-center justify-between gap-2">
                <span>This live lesson session has ended.</span>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1 rounded bg-indigo-600 text-white font-semibold cursor-pointer"
                >
                  Return to Portal
                </button>
              </div>
            )}

            {/* Spotlight Whiteboard / Screen Share Stage OR Video Grid */}
            {isBoardDisplayed ? (
              <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
                <div className="flex-1 min-w-0 min-h-[400px] flex flex-col">
                  <LazyModuleBoundary name="Classroom Whiteboard" compact>
                    <ClassroomWhiteboard
                      mode="live"
                      items={whiteboard.items}
                      background={whiteboard.background}
                      canDraw={isHost || whiteboard.allowPupilDraw}
                      isHost={isHost}
                      allowPupilDraw={whiteboard.allowPupilDraw}
                      authorId={participants.find((p) => p.peerId === selfPeerId)?.userId}
                      authorName={displayName}
                      onAddItem={handleWhiteboardAddItem}
                      onRemoveItem={handleWhiteboardRemoveItem}
                      onUndo={handleWhiteboardUndo}
                      onClear={handleWhiteboardClear}
                      onChangeBackground={handleWhiteboardBackground}
                      onTogglePupilDraw={handleWhiteboardTogglePupilDraw}
                      onCloseBoard={handleToggleWhiteboard}
                    />
                  </LazyModuleBoundary>
                </div>
                <div className="w-full lg:w-64 shrink-0 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto">
                  <div
                    className={`w-48 lg:w-full shrink-0 relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center transition-shadow ${
                      selfSpeaking ? 'border-2 border-emerald-400' : 'border border-slate-700'
                    }`}
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full ${screenSharing ? 'object-contain bg-slate-950' : 'object-cover -scale-x-100'} ${
                        hasLocalVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    />
                    {!hasLocalVideo && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 p-2 text-center bg-slate-900">
                        <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                          {getInitials(displayName)}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-100 truncate max-w-[140px]">
                          {displayName} (You)
                        </div>
                      </div>
                    )}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 z-20 flex items-center justify-between gap-1 px-2 py-0.5 rounded bg-slate-950/80 text-[10px]">
                      <span className="truncate">{displayName}</span>
                      {micEnabled ? (
                        <Mic className="w-3 h-3 text-emerald-400 shrink-0" />
                      ) : (
                        <MicOff className="w-3 h-3 text-rose-400 shrink-0" />
                      )}
                    </div>
                  </div>
                  {remoteParticipants.map((p) => (
                    <div key={p.peerId} className="w-48 lg:w-full shrink-0">
                      <RemoteVideoTile
                        participant={p}
                        stream={remoteStreams[p.peerId]}
                        isPinned={pinnedPeerId === p.peerId}
                        onTogglePin={() => setPinnedPeerId((cur) => (cur === p.peerId ? null : p.peerId))}
                        onAudioBlocked={() => setAudioBlockedNotice(true)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : isSpotlightLayout ? (
              <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
                <div className="flex-1 min-w-0 flex flex-col gap-2 min-h-[340px]">
                  {screenSharing ? (
                    <div className="flex-1 relative bg-slate-900 border border-indigo-500/60 rounded-xl overflow-hidden flex items-center justify-center">
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-contain bg-slate-950"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-indigo-600 text-white text-xs font-semibold flex items-center gap-2">
                        <span>You are sharing your screen</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void stopScreenShare()}
                        className="absolute top-3 right-3 px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Stop Sharing
                      </button>
                    </div>
                  ) : spotlightRemote ? (
                    <div className="flex-1 flex flex-col justify-center">
                      <RemoteVideoTile
                        participant={spotlightRemote}
                        stream={remoteStreams[spotlightRemote.peerId]}
                        isPinned={pinnedPeerId === spotlightRemote.peerId}
                        onTogglePin={() =>
                          setPinnedPeerId((cur) => (cur === spotlightRemote.peerId ? null : spotlightRemote.peerId))
                        }
                        onAudioBlocked={() => setAudioBlockedNotice(true)}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="w-full lg:w-64 shrink-0 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto">
                  {!screenSharing && (
                    <div
                      className={`w-48 lg:w-full shrink-0 relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center transition-shadow ${
                        selfSpeaking ? 'border-2 border-emerald-400' : 'border border-slate-700'
                      }`}
                    >
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className={`w-full h-full object-cover -scale-x-100 ${
                          hasLocalVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                        }`}
                      />
                      {!hasLocalVideo && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 p-2 text-center bg-slate-900">
                          <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                            {getInitials(displayName)}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-100 truncate max-w-[140px]">
                            {displayName} (You)
                          </div>
                        </div>
                      )}
                      <div className="absolute bottom-1.5 left-1.5 right-1.5 z-20 flex items-center justify-between gap-1 px-2 py-0.5 rounded bg-slate-950/80 text-[10px]">
                        <span className="truncate">{displayName}</span>
                        {micEnabled ? (
                          <Mic className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <MicOff className="w-3 h-3 text-rose-400 shrink-0" />
                        )}
                      </div>
                    </div>
                  )}
                  {remoteParticipants
                    .filter((p) => p.peerId !== spotlightRemote?.peerId)
                    .map((p) => (
                      <div key={p.peerId} className="w-48 lg:w-full shrink-0">
                        <RemoteVideoTile
                          participant={p}
                          stream={remoteStreams[p.peerId]}
                          isPinned={pinnedPeerId === p.peerId}
                          onTogglePin={() => setPinnedPeerId((cur) => (cur === p.peerId ? null : p.peerId))}
                          onAudioBlocked={() => setAudioBlockedNotice(true)}
                        />
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className={`grid gap-3 w-full my-auto ${gridColsClass}`}>
                {/* Self Video Tile */}
                <div
                  className={`relative bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center transition-shadow ${
                    selfSpeaking ? 'border-2 border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.25)]' : 'border border-slate-700'
                  }`}
                >
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`w-full h-full object-cover -scale-x-100 ${
                      hasLocalVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  />
                  {!hasLocalVideo && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 p-4 text-center bg-slate-900">
                      <div className="w-14 h-14 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-lg">
                        {getInitials(displayName)}
                      </div>
                      <div className="text-xs font-semibold text-slate-100">{displayName} (You)</div>
                      <div className="text-[11px] text-slate-400">
                        {wsStatus === 'connecting'
                          ? 'Connecting to classroom...'
                          : camEnabled
                          ? 'Camera initializing...'
                          : 'Camera Off'}
                      </div>
                    </div>
                  )}

                  <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
                    {selfSpeaking && micEnabled ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/90 text-slate-950 text-[10px] font-bold">
                        Speaking
                      </span>
                    ) : (
                      <span />
                    )}
                    {handRaised && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
                        <Hand className="w-3 h-3" />
                        Hand Raised
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-2 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-950/75 text-white text-[11px]">
                    <span className="font-medium truncate">
                      {displayName} (You{isHost ? ' · Host' : ''})
                    </span>
                    <span className="shrink-0">
                      {micEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      )}
                    </span>
                  </div>
                </div>

                {/* Remote Participant Video Tiles */}
                {remoteParticipants.map((p) => (
                  <RemoteVideoTile
                    key={p.peerId}
                    participant={p}
                    stream={remoteStreams[p.peerId]}
                    isPinned={pinnedPeerId === p.peerId}
                    onTogglePin={() => setPinnedPeerId((cur) => (cur === p.peerId ? null : p.peerId))}
                    onAudioBlocked={() => setAudioBlockedNotice(true)}
                  />
                ))}
              </div>
            )}

            {remoteParticipants.length === 0 && wsStatus === 'connected' && !isBoardDisplayed && (
              <div className="text-center text-xs text-slate-400 pb-2">
                Connected to live room · Waiting for other participants to join ({participants.length} in room)
              </div>
            )}
          </div>

          {/* Side Drawer (Chat / People / Join Requests) */}
          {sidePanel && (
            <aside className="w-full sm:w-80 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0">
              <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between gap-1">
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setSidePanel('chat')}
                    className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      sidePanel === 'chat' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Chat ({chatMessages.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanel('people')}
                    className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      sidePanel === 'people' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    People ({participants.length})
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => setSidePanel('requests')}
                      className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        sidePanel === 'requests'
                          ? 'bg-slate-800 text-white'
                          : combinedPendingRequests.length > 0
                          ? 'text-amber-400 hover:text-amber-300'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Requests ({combinedPendingRequests.length})
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSidePanel(null)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {sidePanel === 'chat' ? (
                <>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                    {chatMessages.length === 0 ? (
                      <div className="text-center text-slate-500 py-8">
                        No classroom messages yet. Ask a question or post lesson instructions here.
                      </div>
                    ) : (
                      chatMessages.map((m) => {
                        const isMine = m.peerId === selfPeerId;
                        return (
                          <div
                            key={m.id}
                            className={`p-2.5 rounded-lg border ${
                              isMine
                                ? 'bg-indigo-950/60 border-indigo-700/60 ml-4'
                                : 'bg-slate-950/70 border-slate-800 mr-4'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                              <span className="font-semibold text-slate-200 truncate">
                                {m.senderName}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-slate-200 whitespace-pre-wrap break-words">{m.text}</p>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  {(isHost || lesson.allow_chat !== false) ? (
                    <form onSubmit={handleSendChat} className="p-3 border-t border-slate-800 flex items-center gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Message the class..."
                        className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim() || wsStatus !== 'connected'}
                        className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white cursor-pointer"
                        title="Send message"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 text-center">
                      Classroom chat is disabled for pupils by the teacher.
                    </div>
                  )}
                </>
              ) : sidePanel === 'requests' && isHost ? (
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                  {combinedPendingRequests.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApproveAllWaitingRequests}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                    >
                      Admit All Waiting ({combinedPendingRequests.length})
                    </button>
                  )}
                  {combinedPendingRequests.length === 0 ? (
                    <div className="text-center text-slate-500 py-8">
                      No pupils are currently waiting for approval.
                    </div>
                  ) : (
                    combinedPendingRequests.map((req) => (
                      <div
                        key={req.userId}
                        className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 truncate">{req.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {req.admissionNo ? `${req.admissionNo} · ` : ''}Waiting
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewWaitingRequest(req, 'approved')}
                            className="flex-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                          >
                            Admit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewWaitingRequest(req, 'rejected')}
                            className="flex-1 py-1.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-700 font-semibold cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
                  {isHost && raisedHandsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleHostLowerAllHands}
                      className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-semibold cursor-pointer"
                    >
                      Lower All Raised Hands ({raisedHandsCount})
                    </button>
                  )}
                  {participants.map((p) => (
                    <div
                      key={p.peerId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100 truncate">
                          {p.name} {p.peerId === selfPeerId ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 capitalize">
                          {p.isHost ? 'Teacher / Host' : p.role}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.handRaised && (
                          <span title="Hand raised">
                            <Hand className="w-3.5 h-3.5 text-amber-400" />
                          </span>
                        )}
                        {isHost && !p.isHost && p.micEnabled && (
                          <button
                            type="button"
                            onClick={() => handleHostMutePeer(p.peerId, p.name)}
                            className="px-1.5 py-0.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 text-[10px] font-semibold cursor-pointer"
                            title={`Mute ${p.name}`}
                          >
                            Mute
                          </button>
                        )}
                        {p.micEnabled ? (
                          <Mic className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                        )}
                        {p.camEnabled ? (
                          <Video className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <VideoOff className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* Audio / Video Device Switcher Bar */}
      {activeProvider === 'built_in_webrtc' && preJoinJoined && waitingStatus === 'none' && showDeviceMenu && (
        <div className="px-4 py-2.5 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <label className="text-slate-300 font-semibold">Microphone:</label>
            <select
              value={selectedAudioId}
              onChange={(e) => void handleSwitchDevice('audio', e.target.value)}
              className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-100 text-xs max-w-[220px]"
            >
              <option value="">Default Microphone</option>
              {audioDevices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Microphone ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-slate-300 font-semibold">Camera:</label>
            <select
              value={selectedVideoId}
              onChange={(e) => void handleSwitchDevice('video', e.target.value)}
              className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-100 text-xs max-w-[220px]"
            >
              <option value="">Default Camera</option>
              {videoDevices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowDeviceMenu(false)}
            className="ml-auto text-slate-400 hover:text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      )}

      {/* Bottom Control Dock */}
      {activeProvider === 'built_in_webrtc' && preJoinJoined && waitingStatus === 'none' && (
        <footer className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleMic}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                micEnabled
                  ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{micEnabled ? 'Mute Mic' : 'Unmute Mic'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCam}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                camEnabled
                  ? 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span>{camEnabled ? 'Stop Video' : 'Start Video'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScreenShare}
              disabled={!isHost && lesson.allow_student_screen_share === false}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 ${
                screenSharing
                  ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
              }`}
              title={
                !isHost && lesson.allow_student_screen_share === false
                  ? 'Screen sharing disabled by teacher'
                  : 'Share Screen or Window'
              }
            >
              {screenSharing ? <MonitorOff className="w-4 h-4" /> : <MonitorUp className="w-4 h-4" />}
              <span>{screenSharing ? 'Stop Sharing' : 'Share Screen'}</span>
            </button>

            {(isHost || whiteboard.isOpen) && (
              <button
                type="button"
                onClick={handleToggleWhiteboard}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isBoardDisplayed
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                }`}
              >
                <PenTool className="w-4 h-4" />
                <span>
                  {isHost
                    ? isBoardDisplayed
                      ? 'Hide Whiteboard from Class'
                      : 'Open & Share Whiteboard'
                    : isBoardDisplayed
                    ? 'Hide Whiteboard'
                    : 'View Whiteboard'}
                </span>
              </button>
            )}

            {!isHost && (
              <button
                type="button"
                onClick={handleToggleHand}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  handRaised
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                }`}
              >
                <Hand className="w-4 h-4" />
                <span>{handRaised ? 'Lower Hand' : 'Raise Hand'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowDeviceMenu((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                showDeviceMenu
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
              title="Select Camera & Microphone Devices"
            >
              <Settings2 className="w-4 h-4" />
              <span>Devices</span>
            </button>

            {isHost && (
              <button
                type="button"
                disabled={recordingUploading}
                onClick={async () => {
                  if (isRecording && mediaRecorderRef.current) {
                    mediaRecorderRef.current.stop();
                    return;
                  }
                  const sourceStream = screenStreamRef.current || localStreamRef.current;
                  if (!sourceStream || sourceStream.getTracks().length === 0) {
                    setMediaNotice('Enable your camera, mic, or screen share before starting lesson recording.');
                    return;
                  }
                  if (typeof MediaRecorder === 'undefined') {
                    setMediaNotice('MediaRecorder is not supported in this browser.');
                    return;
                  }
                  try {
                    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
                      ? 'video/webm;codecs=vp8,opus'
                      : 'video/webm';
                    const recorder = new MediaRecorder(sourceStream, { mimeType });
                    recordedChunksRef.current = [];
                    recordingStartMsRef.current = Date.now();
                    recorder.ondataavailable = (evt) => {
                      if (evt.data && evt.data.size > 0) recordedChunksRef.current.push(evt.data);
                    };
                    recorder.onstop = async () => {
                      setIsRecording(false);
                      const chunks = recordedChunksRef.current;
                      recordedChunksRef.current = [];
                      if (chunks.length === 0) return;
                      const blob = new Blob(chunks, { type: 'video/webm' });
                      const durationSecs = Math.max(1, Math.round((Date.now() - recordingStartMsRef.current) / 1000));
                      setRecordingUploading(true);
                      try {
                        const dataUrl = await new Promise<string>((resolve) => {
                          const reader = new FileReader();
                          reader.onload = () => resolve(String(reader.result || ''));
                          reader.readAsDataURL(blob);
                        });
                        const filename = `lesson_${lesson.lesson_id}_${Date.now()}.webm`;
                        const up = await apiClient.uploadServerFile({
                          filename,
                          data_base64: dataUrl,
                          mime_type: 'video/webm',
                        });
                        const videoUrl = up.success && up.url ? up.url : dataUrl;
                        const recRes = await apiClient.saveLessonRecording({
                          lesson_id: lesson.lesson_id,
                          title: lesson.title,
                          subject: lesson.subject,
                          class_id: lesson.class_id,
                          class_name: dbStore.getClasses().find((c) => c.class_id === lesson.class_id)?.class_name,
                          video_url: videoUrl,
                          duration_seconds: durationSecs,
                          whiteboard_snapshot: whiteboard.items,
                        });
                        dbStore.addLessonRecording(
                          recRes.recording || {
                            recording_id: `rec_${Date.now()}`,
                            lesson_id: lesson.lesson_id,
                            title: lesson.title,
                            subject: lesson.subject,
                            class_id: lesson.class_id,
                            class_name: dbStore.getClasses().find((c) => c.class_id === lesson.class_id)?.class_name,
                            teacher_name: displayName,
                            recorded_by_user_id: participants.find((p) => p.peerId === selfPeerId)?.userId || 0,
                            recorded_at: new Date().toISOString(),
                            duration_seconds: durationSecs,
                            video_url: videoUrl,
                          }
                        );
                        setHostActionNotice('Lesson replay saved to the Recorded Replays archive.');
                      } finally {
                        setRecordingUploading(false);
                      }
                    };
                    recorder.start(1000);
                    mediaRecorderRef.current = recorder;
                    setIsRecording(true);
                    setHostActionNotice('Recording lesson audio & video to replay archive...');
                  } catch {
                    setMediaNotice('Could not initialize lesson recording in this browser.');
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isRecording
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                {isRecording ? <Square className="w-3.5 h-3.5" /> : <Disc className="w-4 h-4 text-rose-400" />}
                <span>{recordingUploading ? 'Saving Replay...' : isRecording ? 'Stop Recording' : 'Record Lesson'}</span>
              </button>
            )}

            {isHost && (
              <button
                type="button"
                onClick={handleHostMuteAll}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <VolumeX className="w-4 h-4 text-amber-400" />
                <span>
                  {lesson.meeting_type === 'staff_meeting' || lesson.meeting_type === 'parent_meeting'
                    ? 'Mute All Participants'
                    : 'Mute All Pupils'}
                </span>
              </button>
            )}

            {isHost && (
              <button
                type="button"
                onClick={() => setSidePanel(sidePanel === 'requests' ? null : 'requests')}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  sidePanel === 'requests'
                    ? 'bg-indigo-600 text-white'
                    : combinedPendingRequests.length > 0
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Requests ({combinedPendingRequests.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'chat' ? null : 'chat')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                sidePanel === 'chat'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat ({chatMessages.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSidePanel(sidePanel === 'people' ? null : 'people')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                sidePanel === 'people'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>People ({participants.length})</span>
              {raisedHandsCount > 0 && (
                <span className="font-mono text-amber-400">· {raisedHandsCount} hand</span>
              )}
            </button>

            {isHost ? (
              confirmEndOpen ? (
                <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-lg border border-rose-500/60">
                  <button
                    type="button"
                    onClick={handleEndLesson}
                    className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Confirm End for All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEndOpen(false)}
                    className="px-2.5 py-1 rounded text-slate-300 hover:text-white text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEndOpen(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>{lesson.meeting_type === 'staff_meeting' || lesson.meeting_type === 'parent_meeting' ? 'End Meeting' : 'End Lesson'}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <PhoneOff className="w-4 h-4" />
                <span>{lesson.meeting_type === 'staff_meeting' || lesson.meeting_type === 'parent_meeting' ? 'Leave Meeting' : 'Leave Lesson'}</span>
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
};
