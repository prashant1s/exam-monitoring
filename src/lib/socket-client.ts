"use client";

import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "@/lib/events";

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let fallbackDeviceId: string | null = null;

const DEVICE_ID_KEY = "exam-monitor-device-id";

function newDeviceId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function getDeviceId() {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = newDeviceId();
    window.localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    fallbackDeviceId ??= newDeviceId();
    return fallbackDeviceId;
  }
}

function getDeviceDescriptor() {
  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean; platform?: string };
  };
  const looksLikeIPad = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

  return {
    id: getDeviceId(),
    isMobile: nav.userAgentData?.mobile
      ?? (looksLikeIPad || /Android|iPhone|iPad|iPod|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent)),
    platform: (nav.userAgentData?.platform || navigator.platform || "Unknown").slice(0, 80),
  };
}

export function getSocket(token: string) {
  if (socket) return socket;
  const url = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";
  socket = io(url, {
    auth: { token, device: getDeviceDescriptor() },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 750,
    reconnectionDelayMax: 5000,
    timeout: 8000,
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
