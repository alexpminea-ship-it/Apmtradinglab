import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Layers,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type {
  CoordinatorDecision,
  SquadAgentRole,
  SquadAgentVote,
} from '../types/trading';
import {
  SOCIAL_SQUAD_AGENTS,
  type SocialAgentRole,
  type SocialDebateLog,
} from '../utils/socialBotSquadEngine';

export type HqCameraPreset = 'overview' | 'investment' | 'social' | 'follow';
export type HqWingFocus = 'investment' | 'social';

export interface UnifiedAgentSelection {
  wing: HqWingFocus;
  role: string;
}

interface Headquarters3DProps {
  initialPreset?: HqCameraPreset;
  investmentDecision?: CoordinatorDecision;
  socialDebate?: SocialDebateLog[];
  selectedAgentId?: string | null;
  onSelectAgent?: (selection: UnifiedAgentSelection) => void;
  onSelectCoordinator?: (wing: HqWingFocus) => void;
  bridgeTriggerKey?: string;
}

type AgentMotionPhase =
  | 'IDLE_SEATED'
  | 'STANDING_UP'
  | 'WALK_TO_TARGET'
  | 'AT_TARGET'
  | 'WALK_TO_DESK'
  | 'SITTING_DOWN';

type AgentTaskKind =
  | 'DESK'
  | 'MEETING'
  | 'WALL_CHECK'
  | 'PEER_CHAT'
  | 'BRIDGE_LIAISON'
  | 'LOUNGE_BREAK';

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

interface StationSpec {
  id: string;
  wing: HqWingFocus;
  code: string;
  label: string;
  x: number;
  z: number;
  faceAngleY: number;
  isVetoRole: boolean;
  meetingSpot: THREE.Vector3;
}

interface ProjectedOverlay {
  id: string;
  wing: HqWingFocus;
  code: string;
  label: string;
  x: number;
  y: number;
  activeSpeech?: string;
  stance?: string;
  veto?: boolean;
  moving?: boolean;
  priority: number;
}

// Left Wing (Investment): X from -16.4 to -3.6, Z from -7.4 to +7.4
const INVESTMENT_STATIONS: StationSpec[] = [
  { id: 'SCANNER', wing: 'investment', code: 'SCAN', label: 'Scanner', x: -14.8, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(-11.4, 0, -1.7) },
  { id: 'TECHNICAL', wing: 'investment', code: 'TECH', label: 'Analisi Tecnica', x: -11.6, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(-10.0, 0, -2.0) },
  { id: 'MACRO_NEWS', wing: 'investment', code: 'MACRO', label: 'Macro & News', x: -8.4, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(-8.6, 0, -1.7) },
  { id: 'RISK', wing: 'investment', code: 'RISK', label: 'Risk Veto', x: -5.2, z: -5.6, faceAngleY: 0, isVetoRole: true, meetingSpot: new THREE.Vector3(-8.0, 0, -0.5) },
  { id: 'EXECUTION', wing: 'investment', code: 'EXEC', label: 'Esecuzione', x: -14.8, z: -2.2, faceAngleY: Math.PI / 2, isVetoRole: false, meetingSpot: new THREE.Vector3(-12.0, 0, -0.5) },
  { id: 'JOURNAL', wing: 'investment', code: 'JRNL', label: 'Journal', x: -5.2, z: -2.2, faceAngleY: -Math.PI / 2, isVetoRole: false, meetingSpot: new THREE.Vector3(-8.0, 0, 0.8) },
  { id: 'REGIME_VOL', wing: 'investment', code: 'REGM', label: 'Regime Vol', x: -14.8, z: 2.2, faceAngleY: Math.PI / 2, isVetoRole: false, meetingSpot: new THREE.Vector3(-12.0, 0, 0.8) },
  { id: 'CORRELATION', wing: 'investment', code: 'CORR', label: 'Correlazioni', x: -5.2, z: 2.2, faceAngleY: -Math.PI / 2, isVetoRole: false, meetingSpot: new THREE.Vector3(-8.6, 0, 1.7) },
  { id: 'EXECUTION_QUALITY', wing: 'investment', code: 'QUAL', label: 'Qualita Esec', x: -14.8, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(-11.4, 0, 1.7) },
  { id: 'BACKTEST_OPT', wing: 'investment', code: 'BACK', label: 'Backtest', x: -11.6, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(-10.0, 0, 2.0) },
  { id: 'SENTIMENT', wing: 'investment', code: 'SENT', label: 'Sentiment', x: -8.4, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(-9.2, 0, 1.9) },
  { id: 'SECURITY_GUARDIAN', wing: 'investment', code: 'GUARD', label: 'Guardian Veto', x: -5.2, z: 5.6, faceAngleY: Math.PI, isVetoRole: true, meetingSpot: new THREE.Vector3(-8.2, 0, 0.2) },
];

// Right Wing (Social / Content Studio): X from +3.6 to +16.4, Z from -7.4 to +7.4
const SOCIAL_STATIONS: StationSpec[] = [
  { id: 'TREND_CALENDAR', wing: 'social', code: 'TREND', label: 'Trend & News', x: 5.2, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(8.3, 0, -1.2) },
  { id: 'HOOK_WRITER', wing: 'social', code: 'HOOK', label: 'Hook Writer', x: 8.4, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(9.6, 0, -1.5) },
  { id: 'COPYWRITER', wing: 'social', code: 'COPY', label: 'Copywriter', x: 11.6, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(11.1, 0, -1.3) },
  { id: 'DESIGNER', wing: 'social', code: 'DSGN', label: 'Designer', x: 14.8, z: -5.6, faceAngleY: 0, isVetoRole: false, meetingSpot: new THREE.Vector3(11.9, 0, -0.4) },
  { id: 'VIDEO_EDITOR', wing: 'social', code: 'VIDEO', label: 'Video Studio', x: 5.2, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(8.3, 0, 1.6) },
  { id: 'PERFORMANCE_ANALYST', wing: 'social', code: 'ANLST', label: 'Analyst', x: 8.4, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(9.6, 0, 2.0) },
  { id: 'COMMUNITY', wing: 'social', code: 'COMM', label: 'Community', x: 11.6, z: 5.6, faceAngleY: Math.PI, isVetoRole: false, meetingSpot: new THREE.Vector3(11.1, 0, 1.8) },
  { id: 'COMPLIANCE', wing: 'social', code: 'COMPL', label: 'Compliance Veto', x: 14.8, z: 5.6, faceAngleY: Math.PI, isVetoRole: true, meetingSpot: new THREE.Vector3(11.9, 0, 0.8) },
  { id: 'SOCIAL_COORDINATOR', wing: 'social', code: 'COORD', label: 'Coord. Social', x: 14.8, z: 0.4, faceAngleY: -Math.PI / 2, isVetoRole: false, meetingSpot: new THREE.Vector3(11.7, 0, 0.4) },
];

const ALL_STATIONS: StationSpec[] = [...INVESTMENT_STATIONS, ...SOCIAL_STATIONS];

function getPresetCameraGoal(
  preset: Exclude<HqCameraPreset, 'follow'>,
  aspect: number
): { pos: THREE.Vector3; lookAt: THREE.Vector3 } {
  const isPortrait = aspect < 0.95;
  if (preset === 'overview') {
    return isPortrait
      ? {
          pos: new THREE.Vector3(0, 22.5, 25.0),
          lookAt: new THREE.Vector3(0, 0.6, 0),
        }
      : {
          pos: new THREE.Vector3(0, 18.8, 22.2),
          lookAt: new THREE.Vector3(0, 0.6, -0.3),
        };
  }
  if (preset === 'investment') {
    return isPortrait
      ? {
          pos: new THREE.Vector3(-7.6, 12.6, 14.2),
          lookAt: new THREE.Vector3(-10.0, 0.65, 0),
        }
      : {
          pos: new THREE.Vector3(-9.6, 11.4, 13.8),
          lookAt: new THREE.Vector3(-10.0, 0.65, -0.2),
        };
  }
  return isPortrait
    ? {
        pos: new THREE.Vector3(7.6, 12.6, 14.2),
        lookAt: new THREE.Vector3(10.0, 0.65, 0),
      }
    : {
        pos: new THREE.Vector3(9.6, 11.4, 13.8),
        lookAt: new THREE.Vector3(10.0, 0.65, -0.2),
      };
}

/**
 * Custom dark Obsidian & Champagne Gold studio IBL environment so marble stays jet-black
 * and brushed gold trim catches warm museum-grade highlights (replaces bright grey RoomEnvironment).
 */
function createLuxuryDarkEnvScene(): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x020305);

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(40, 22, 40),
    new THREE.MeshBasicMaterial({ color: 0x030407, side: THREE.BackSide })
  );
  env.add(shell);

  // Warm overhead linear gold light strips for metallic reflections
  const warmMat = new THREE.MeshBasicMaterial({ color: 0xffdf99 });
  const softAmberMat = new THREE.MeshBasicMaterial({ color: 0x8f6b22 });
  const deepSlateMat = new THREE.MeshBasicMaterial({ color: 0x161a24 });

  const strip1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.4), warmMat);
  strip1.position.set(0, 9.5, -2);
  strip1.rotation.x = Math.PI / 2;
  env.add(strip1);

  const strip2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.9), softAmberMat);
  strip2.position.set(-8, 8.8, 5);
  strip2.rotation.x = Math.PI / 2;
  env.add(strip2);

  const strip3 = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.9), softAmberMat);
  strip3.position.set(8, 8.8, 5);
  strip3.rotation.x = Math.PI / 2;
  env.add(strip3);

  const rimSideL = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), deepSlateMat);
  rimSideL.position.set(-18, 4, 0);
  rimSideL.rotation.y = Math.PI / 2;
  env.add(rimSideL);

  const rimSideR = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), deepSlateMat);
  rimSideR.position.set(18, 4, 0);
  rimSideR.rotation.y = -Math.PI / 2;
  env.add(rimSideR);

  return env;
}

function createObsidianMarbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, 0, 1024, 1024);

    // Rich dark charcoal cloud variation so black marble feels natural and volumetric
    for (let i = 0; i < 40; i++) {
      const x = (i * 179) % 1024;
      const y = (i * 263) % 1024;
      const r = 90 + (i % 5) * 35;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
      grad.addColorStop(0, 'rgba(22, 24, 32, 0.22)');
      grad.addColorStop(1, 'rgba(4, 5, 8, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Large architectural marble slab joints with thin warm-gold seam hint
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.085)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 1024; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(1024, i);
      ctx.stroke();
    }

    // Organic fine diagonal brushed-gold marble veins
    for (let v = 0; v < 22; v++) {
      ctx.beginPath();
      ctx.strokeStyle =
        v % 4 === 0
          ? 'rgba(212, 175, 55, 0.16)'
          : v % 2 === 0
            ? 'rgba(180, 145, 70, 0.07)'
            : 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = v % 4 === 0 ? 1.8 : 0.9;
      let x = (v * 97) % 1024;
      let y = (v * 61) % 1024;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += 64 + ((s * 43 + v * 29) % 85);
        y += (s % 2 === 0 ? 1 : -1) * (28 + ((v * 17 + s * 13) % 48));
        ctx.lineTo(x % 1024, (y + 1024) % 1024);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  return tex;
}

function createWingSignTexture(
  title: string,
  subtitle: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07080C';
    ctx.fillRect(0, 0, 1024, 220);

    // Subtle brushed gold border inset
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 1004, 200);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, 984, 180);

    ctx.fillStyle = '#F7DF8D';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 512, 108);

    ctx.fillStyle = '#B8B1A3';
    ctx.font = '600 24px monospace';
    ctx.fillText(subtitle, 512, 162);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoomPlaqueTexture(
  title: string,
  accentHex: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 76;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#08090D';
    ctx.fillRect(0, 0, 320, 76);
    const borderHex = `#${accentHex.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 312, 68);
    ctx.fillStyle = '#F5D77F';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.slice(0, 12), 160, 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScreenTexture(
  code: string,
  accentHex: number,
  variant: 'chart' | 'social'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#05070B';
    ctx.fillRect(0, 0, 512, 256);

    const col = `#${accentHex.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 244);

    // Subtle dark gridlines
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.1)';
    ctx.lineWidth = 1;
    for (let y = 48; y < 236; y += 36) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(496, y);
      ctx.stroke();
    }

    if (variant === 'chart') {
      // Candlestick chart simulation
      const candles = [
        [170, 145, 138, 178, true],
        [145, 154, 140, 162, false],
        [154, 128, 120, 160, true],
        [128, 112, 102, 136, true],
        [112, 124, 108, 134, false],
        [124, 96, 88, 130, true],
        [96, 82, 74, 104, true],
        [82, 92, 76, 102, false],
        [92, 68, 56, 98, true],
        [68, 54, 46, 76, true],
      ] as const;
      candles.forEach(([o, cl, h, l, bull], idx) => {
        const cx = 42 + idx * 42;
        ctx.strokeStyle = bull ? '#22C55E' : '#EF4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, h);
        ctx.lineTo(cx, l);
        ctx.stroke();
        ctx.fillStyle = bull ? '#22C55E' : '#EF4444';
        const top = Math.min(o, cl);
        const hgt = Math.max(6, Math.abs(cl - o));
        ctx.fillRect(cx - 8, top, 16, hgt);
      });
      // Gold EMA trend curve
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(30, 186);
      ctx.quadraticCurveTo(230, 132, 476, 70);
      ctx.stroke();
    } else {
      // Creative Studio Multi-Tile Grid (Reel/Carousel/Analytics preview)
      const tiles = ['#D4AF37', '#10B981', '#C084FC', '#F59E0B', '#38BDF8', '#D4AF37'];
      for (let i = 0; i < 6; i++) {
        const tx = 28 + (i % 3) * 155;
        const ty = 64 + Math.floor(i / 3) * 86;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(tx, ty, 138, 72);
        ctx.strokeStyle = tiles[i];
        ctx.lineWidth = 2;
        ctx.strokeRect(tx, ty, 138, 72);
        ctx.fillStyle = tiles[i];
        ctx.fillRect(tx + 10, ty + 12, 54, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(tx + 10, ty + 28, 108, 6);
        ctx.fillRect(tx + 10, ty + 42, 82, 6);
      }
    }

    ctx.fillStyle = '#F8F6F0';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(code, 22, 38);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawWallBoardFrame(
  ctx: CanvasRenderingContext2D,
  mode: 'markets' | 'studio' | 'stage',
  tickStep: number
): void {
  ctx.fillStyle = '#05060A';
  ctx.fillRect(0, 0, 768, 384);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 752, 368);

  if (mode === 'markets') {
    const xau = (2685.4 + Math.sin(tickStep * 0.55) * 6.8).toFixed(2);
    const eur = (1.0842 + Math.cos(tickStep * 0.4) * 0.0018).toFixed(4);
    const spx = (5942 + Math.sin(tickStep * 0.35) * 14).toFixed(0);
    const pctVal = (1.12 + Math.sin(tickStep * 0.55) * 0.28).toFixed(2);
    ctx.fillStyle = '#F5D77F';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`XAU/USD ${xau} +${pctVal}%   EUR/USD ${eur}   SP500 ${spx}`, 24, 46);

    // Subtle horizontal price grid
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.12)';
    ctx.lineWidth = 1;
    for (let gy = 86; gy <= 326; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(24, gy);
      ctx.lineTo(744, gy);
      ctx.stroke();
    }

    const emaPts: Array<[number, number]> = [];
    for (let i = 0; i < 18; i++) {
      const wave = Math.sin((i + tickStep * 0.7) * 0.52) * 32 + Math.cos((i + tickStep * 0.3) * 0.28) * 18;
      const bull = Math.sin((i + tickStep) * 0.9) >= -0.25;
      const x = 42 + i * 39;
      const h = 28 + Math.abs(Math.sin((i + tickStep) * 1.15)) * 62;
      const baseY = 235 - i * 4.5 + wave;
      const y = Math.max(84, Math.min(295, baseY - h * 0.5));
      ctx.fillStyle = bull ? '#22C55E' : '#EF4444';
      ctx.fillRect(x - 9, y, 18, h);
      ctx.fillRect(x - 1.5, y - 14, 3, h + 28);
      emaPts.push([x, y + h * 0.5]);
    }
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.beginPath();
    emaPts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  } else if (mode === 'stage') {
    const grad = ctx.createRadialGradient(384, 192, 16, 384, 192, 340);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0.35)');
    grad.addColorStop(1, 'rgba(5, 6, 10, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(14, 14, 740, 356);

    ctx.strokeStyle = 'rgba(245, 215, 127, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 672, 288);

    ctx.fillStyle = '#F5D77F';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('DAILY MARKET RECAP', 384, 178);
    ctx.fillStyle = '#D5D3CB';
    ctx.font = '600 22px monospace';
    ctx.fillText('APM CONTENT STUDIO · LIVE PRODUCTION', 384, 232);
  } else {
    ctx.fillStyle = '#F5D77F';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CONTENT GRID · EDITORIAL & REELS', 28, 46);
    const colors = ['#D4AF37', '#22C55E', '#A855F7', '#F59E0B'];
    const highlightIdx = tickStep % 8;
    for (let i = 0; i < 8; i++) {
      const bx = 30 + (i % 4) * 176;
      const by = 82 + Math.floor(i / 4) * 136;
      ctx.fillStyle = i === highlightIdx ? '#171C29' : '#0D1018';
      ctx.fillRect(bx, by, 156, 114);
      ctx.strokeStyle = colors[i % colors.length];
      ctx.lineWidth = i === highlightIdx ? 3.5 : 2;
      ctx.strokeRect(bx, by, 156, 114);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(bx + 14, by + 18, 72, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(bx + 14, by + 40, 124, 8);
      ctx.fillRect(bx + 14, by + 58, 96, 8);
      const barW = 42 + ((i * 19 + tickStep * 13) % 86);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(bx + 14, by + 84, barW, 8);
    }
  }
}

function createLiveWallBoard(
  mode: 'markets' | 'studio' | 'stage',
  maxAnisotropy: number
): { texture: THREE.CanvasTexture; update: (tickStep: number) => void } {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (ctx) {
    drawWallBoardFrame(ctx, mode, 0);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy || 1);
  return {
    texture,
    update: (tickStep: number) => {
      if (!ctx) return;
      drawWallBoardFrame(ctx, mode, tickStep);
      texture.needsUpdate = true;
    },
  };
}

/**
 * Anatomically articulated luxury executive (~1.74m scale) with proper hip/knee/shoulder/elbow/neck pivots
 * and optional golden briefing tablet for realistic walking, typing, gesturing, and seated transitions.
 */
function buildLuxuryHumanCharacter(accentColorHex: number, variantIdx: number): {
  root: THREE.Group;
  pelvis: THREE.Group;
  torsoGroup: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  head: THREE.Group;
  tablet: THREE.Mesh;
  lapelMat: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();

  const suitPalette = [0x11131a, 0x161923, 0x0e141f, 0x1a1718];
  const hairPalette = [0x0b0c10, 0x261a14, 0x3a2a1e, 0x19181b];
  const skinPalette = [0xdec4a6, 0xd4b292, 0xe5ccb0, 0xc39975];

  const suitMat = new THREE.MeshStandardMaterial({
    color: suitPalette[variantIdx % suitPalette.length],
    roughness: 0.44,
    metalness: 0.22,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x07080a,
    roughness: 0.22,
    metalness: 0.35,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: accentColorHex,
    emissive: new THREE.Color(accentColorHex),
    emissiveIntensity: 0.42,
    roughness: 0.2,
    metalness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinPalette[variantIdx % skinPalette.length],
    roughness: 0.5,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairPalette[variantIdx % hairPalette.length],
    roughness: 0.54,
    metalness: 0.14,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xe8e5de,
    roughness: 0.56,
    metalness: 0.04,
  });
  const tabletMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    emissive: new THREE.Color(0xf5d77f),
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.85,
  });

  // Pelvis pivot (grounded at Y=0.72 standing, lowers cleanly when seated)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.72, 0);
  root.add(pelvis);

  const hipBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.2), suitMat);
  hipBlock.castShadow = true;
  pelvis.add(hipBlock);

  // Articulated Legs (Hip -> Thigh -> Knee -> Shin + Shoe)
  const buildLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.34, 0.145), suitMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.32, 0.125), suitMat);
    shin.position.set(0, -0.16, 0);
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.065, 0.21), shoeMat);
    shoe.position.set(0, -0.33, 0.035);
    knee.add(shoe);

    hip.add(knee);
    pelvis.add(hip);
    return { hip, knee };
  };

  const leftLegRig = buildLeg(-0.1);
  const rightLegRig = buildLeg(0.1);

  // Upper Body (Torso + Shirt + Tie + Shoulders + Head)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0);
  pelvis.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.22), suitMat);
  torso.position.set(0, 0.26, 0);
  torso.castShadow = true;
  torsoGroup.add(torso);

  const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.23), suitMat);
  shoulderPad.position.set(0, 0.46, 0);
  torsoGroup.add(shoulderPad);

  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.34, 0.226), shirtMat);
  shirt.position.set(0, 0.33, 0);
  torsoGroup.add(shirt);

  const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.33, 0.234), lapelMat);
  lapel.position.set(0, 0.31, 0);
  torsoGroup.add(lapel);

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand)
  const buildArm = (xOff: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 0.46, 0);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.26, 0.105), suitMat);
    upperArm.position.set(0, -0.13, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.09), suitMat);
    forearm.position.set(0, -0.12, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.075), skinMat);
    hand.position.set(0, -0.26, 0.01);
    elbow.add(hand);

    shoulder.add(elbow);
    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArmRig = buildArm(-0.27);
  const rightArmRig = buildArm(0.27);

  // Golden briefing tablet carried in right hand when walking to meetings/bridge
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.28), tabletMat);
  tablet.position.set(-0.04, -0.26, 0.12);
  tablet.visible = false;
  rightArmRig.elbow.add(tablet);

  // Neck + Sculpted Head + Hair
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 10), skinMat);
  neck.position.set(0, 0.02, 0);
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 16), skinMat);
  skull.position.set(0, 0.14, 0);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.16, -0.005);
  head.add(hair);

  torsoGroup.add(head);

  return {
    root,
    pelvis,
    torsoGroup,
    leftHip: leftLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightHip: rightLegRig.hip,
    rightKnee: rightLegRig.knee,
    leftShoulder: leftArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightShoulder: rightArmRig.shoulder,
    rightElbow: rightArmRig.elbow,
    head,
    tablet,
    lapelMat,
  };
}

function buildPlanterBox(
  goldMat: THREE.Material,
  darkStoneMat: THREE.Material,
  foliageMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), darkStoneMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.65), goldMat);
  rim.position.y = 0.42;
  g.add(rim);

  const leafA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), foliageMat);
  leafA.position.set(0, 0.68, 0);
  leafA.castShadow = true;
  g.add(leafA);

  const leafB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 1), foliageMat);
  leafB.position.set(0.14, 0.88, -0.08);
  g.add(leafB);

  return g;
}

function buildGlassOfficeStation(
  spec: StationSpec,
  glassMat: THREE.Material,
  goldTrimMat: THREE.Material,
  walnutWoodMat: THREE.Material,
  leatherMat: THREE.Material,
  foliageMat: THREE.Material
): {
  officeGroup: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  screenMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
} {
  const officeGroup = new THREE.Group();
  officeGroup.position.set(spec.x, 0, spec.z);
  officeGroup.rotation.y = spec.faceAngleY;

  const accentHex = spec.isVetoRole
    ? 0xef4444
    : spec.wing === 'social'
      ? 0xe8c468
      : 0xd4af37;

  // Base floor inlay ring (outside Z-fight)
  const ringMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.08, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.022;
  officeGroup.add(ring);

  // Veto / Active Selection Halo
  const haloMesh = new THREE.Mesh(
    new THREE.RingGeometry(1.16, 1.30, 28),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );
  haloMesh.rotation.x = -Math.PI / 2;
  haloMesh.position.y = 0.026;
  officeGroup.add(haloMesh);

  // Architectural Gold Corner Pillars
  const pillarGeo = new THREE.BoxGeometry(0.065, 2.02, 0.065);
  [
    [-1.24, -1.08],
    [1.24, -1.08],
    [-1.24, 1.08],
    [1.24, 1.08],
  ].forEach(([px, pz]) => {
    const pil = new THREE.Mesh(pillarGeo, goldTrimMat);
    pil.position.set(px, 1.01, pz);
    pil.castShadow = true;
    officeGroup.add(pil);
  });

  // Low-glare Smoked Glass Partition Walls (open front center entry)
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(2.44, 1.98, 0.04), glassMat);
  backGlass.position.set(0, 0.99, -1.08);
  officeGroup.add(backGlass);

  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.98, 2.12), glassMat);
  sideGlassL.position.set(-1.24, 0.99, 0);
  officeGroup.add(sideGlassL);

  const sideGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.98, 2.12), glassMat);
  sideGlassR.position.set(1.24, 0.99, 0);
  officeGroup.add(sideGlassR);

  // Top Brushed-Gold Mullion Frame & Room Nameplate Plaque integrated on architecture
  const topFrameBack = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.055, 0.09), goldTrimMat);
  topFrameBack.position.set(0, 2.02, -1.08);
  officeGroup.add(topFrameBack);

  const topFrameFront = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.055, 0.09), goldTrimMat);
  topFrameFront.position.set(0, 2.02, 1.08);
  officeGroup.add(topFrameFront);

  const plaqueTex = createRoomPlaqueTexture(spec.code, accentHex);
  const plaquePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.22),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaquePlane.position.set(0, 2.13, 1.085);
  officeGroup.add(plaquePlane);

  const plaqueBack = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.22),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaqueBack.position.set(0, 2.13, -1.03);
  officeGroup.add(plaqueBack);

  // Executive Dark Walnut/Obsidian Desk + Gold Trim
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.085, 0.76), walnutWoodMat);
  deskTop.position.set(0, 0.74, -0.34);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  officeGroup.add(deskTop);

  const deskGoldRim = new THREE.Mesh(new THREE.BoxGeometry(1.69, 0.032, 0.79), goldTrimMat);
  deskGoldRim.position.set(0, 0.705, -0.34);
  officeGroup.add(deskGoldRim);

  // Desk Legs
  const legGeo = new THREE.BoxGeometry(0.06, 0.70, 0.56);
  const legL = new THREE.Mesh(legGeo, walnutWoodMat);
  legL.position.set(-0.74, 0.35, -0.34);
  officeGroup.add(legL);
  const legR = new THREE.Mesh(legGeo, walnutWoodMat);
  legR.position.set(0.74, 0.35, -0.34);
  officeGroup.add(legR);

  // Brass Executive Desk Lamp on left corner
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.03, 12), goldTrimMat);
  lampBase.position.set(-0.68, 0.79, -0.42);
  officeGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), goldTrimMat);
  lampStem.position.set(-0.68, 0.91, -0.42);
  officeGroup.add(lampStem);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.10, 14),
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      emissive: new THREE.Color(0xffd275),
      emissiveIntensity: 0.7,
      metalness: 0.7,
      roughness: 0.25,
    })
  );
  lampShade.position.set(-0.68, 1.03, -0.40);
  officeGroup.add(lampShade);

  // Dual Curved Trading / Creative Monitors
  const scrTex = createScreenTexture(
    spec.code,
    accentHex,
    spec.wing === 'social' ? 'social' : 'chart'
  );
  const screenMat = new THREE.MeshStandardMaterial({
    map: scrTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: scrTex,
    emissiveIntensity: 0.78,
    roughness: 0.22,
  });

  const monitorL = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.35), screenMat);
  monitorL.position.set(-0.34, 1.02, -0.54);
  monitorL.rotation.y = 0.22;
  officeGroup.add(monitorL);

  const monitorR = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.35), screenMat);
  monitorR.position.set(0.34, 1.02, -0.54);
  monitorR.rotation.y = -0.22;
  officeGroup.add(monitorR);

  // Leather Executive High-Back Chair
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.50), leatherMat);
  chairSeat.position.set(0, 0.44, 0.34);
  chairSeat.castShadow = true;
  officeGroup.add(chairSeat);

  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.68, 0.09), leatherMat);
  chairBack.position.set(0, 0.80, 0.58);
  chairBack.castShadow = true;
  officeGroup.add(chairBack);

  const chairTrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.52), goldTrimMat);
  chairTrim.position.set(0, 0.39, 0.34);
  officeGroup.add(chairTrim);

  // Corner Small Office Plant
  const cornerPot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 10), walnutWoodMat);
  cornerPot.position.set(0.92, 0.11, -0.78);
  officeGroup.add(cornerPot);
  const cornerLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), foliageMat);
  cornerLeaf.position.set(0.92, 0.32, -0.78);
  officeGroup.add(cornerLeaf);

  return { officeGroup, ringMat, screenMat, haloMesh };
}

export const Headquarters3D: React.FC<Headquarters3DProps> = ({
  initialPreset = 'overview',
  investmentDecision,
  socialDebate = [],
  selectedAgentId,
  onSelectAgent,
  onSelectCoordinator,
  bridgeTriggerKey,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return '2d';
    }
    return '3d';
  });

  // On narrow viewports, auto-focus the active wing large & legible instead of cramped macro zoom
  const [cameraPreset, setCameraPreset] = useState<HqCameraPreset>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640 && initialPreset === 'overview') {
      return 'investment';
    }
    return initialPreset;
  });
  const [webglError, setWebglError] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [overlays, setOverlays] = useState<ProjectedOverlay[]>([]);
  const [viewportDims, setViewportDims] = useState<{ w: number; h: number }>({ w: 800, h: 520 });
  const [activeEventBanner, setActiveEventBanner] = useState<string>(
    'Ufficio 4K Live · Gli specialisti monitorano schermi real-time, briefing e ponte di vetro.'
  );

  const cameraPresetRef = useRef<HqCameraPreset>(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const resetFlagRef = useRef<boolean>(false);
  const userGrabbingRef = useRef<boolean>(false);

  const invDecisionRef = useRef(investmentDecision);
  invDecisionRef.current = investmentDecision;
  const socialDebateRef = useRef(socialDebate);
  socialDebateRef.current = socialDebate;
  const selectedRef = useRef(selectedAgentId);
  selectedRef.current = selectedAgentId;
  const onSelectRef = useRef(onSelectAgent);
  onSelectRef.current = onSelectAgent;
  const onSelectCoordRef = useRef(onSelectCoordinator);
  onSelectCoordRef.current = onSelectCoordinator;

  const eventTriggerRef = useRef<{
    invKey: string;
    socKey: string;
    bridgeKey: string;
    pendingMode: 'INVESTMENT' | 'SOCIAL' | 'BRIDGE' | null;
  }>({
    invKey: '',
    socKey: '',
    bridgeKey: '',
    pendingMode: null,
  });

  useEffect(() => {
    const k = investmentDecision?.id ?? '';
    if (k && k !== eventTriggerRef.current.invKey) {
      eventTriggerRef.current.invKey = k;
      eventTriggerRef.current.pendingMode = 'INVESTMENT';
    }
  }, [investmentDecision?.id]);

  useEffect(() => {
    const k = socialDebate.map((d) => `${d.agentRole}:${d.opinion}`).join('|');
    if (k && k !== eventTriggerRef.current.socKey) {
      eventTriggerRef.current.socKey = k;
      eventTriggerRef.current.pendingMode = 'SOCIAL';
    }
  }, [socialDebate]);

  useEffect(() => {
    if (bridgeTriggerKey && bridgeTriggerKey !== eventTriggerRef.current.bridgeKey) {
      eventTriggerRef.current.bridgeKey = bridgeTriggerKey;
      eventTriggerRef.current.pendingMode = 'BRIDGE';
    }
  }, [bridgeTriggerKey]);

  const invVotesMap = useMemo(() => {
    const m = new Map<SquadAgentRole, SquadAgentVote>();
    if (investmentDecision) {
      for (const v of investmentDecision.agents) m.set(v.agentId, v);
    }
    return m;
  }, [investmentDecision]);

  useEffect(() => {
    if (viewMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let isSoftGl = false;
    try {
      const probe = document.createElement('canvas');
      const rawGl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!rawGl) {
        setWebglError(true);
        setViewMode('2d');
        return;
      }
      const dbg = rawGl.getExtension('WEBGL_debug_renderer_info');
      const gpu = dbg ? String(rawGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      rawGl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
      // Crisp 4K-ready DPR on GPU, capped to 1 on software WebGL
      renderer.setPixelRatio(
        isSoftGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.5)
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !isSoftGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch {
      setWebglError(true);
      setViewMode('2d');
      return;
    }

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(380, container.clientHeight);
    setViewportDims({ w: width, h: height });

    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040507');
    scene.fog = new THREE.FogExp2('#040507', 0.011);

    // Dark luxury architectural reflection environment (NOT white RoomEnvironment!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = createLuxuryDarkEnvScene();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material && !Array.isArray(m.material)) m.material.dispose();
    });
    pmrem.dispose();

    const startAspect = width / height;
    const fov = startAspect < 0.95 ? 50 : 40;
    const initialGoal = getPresetCameraGoal(
      cameraPresetRef.current === 'follow' ? 'investment' : cameraPresetRef.current,
      startAspect
    );
    const camera = new THREE.PerspectiveCamera(fov, startAspect, 0.25, 120);
    camera.position.copy(initialGoal.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialGoal.lookAt);
    controls.enableDamping = !isSoftGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.minDistance = 6.5;
    controls.maxDistance = 38;
    controls.minPolarAngle = 0.30;
    controls.maxPolarAngle = Math.PI / 2.2;

    const handleControlStart = () => {
      userGrabbingRef.current = true;
    };
    controls.addEventListener('start', handleControlStart);

    // Warm Architectural Luxury Lighting (dark rich marble contrast + gleaming gold)
    const hemi = new THREE.HemisphereLight(0x2a241a, 0x040507, 0.62);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0cc, 1.95);
    keyLight.position.set(11, 24, 15);
    if (!isSoftGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 15;
      keyLight.shadow.camera.bottom = -15;
    }
    scene.add(keyLight);

    const invSpotlight = new THREE.PointLight(0xffd275, 4.2, 16, 1.5);
    invSpotlight.position.set(-10, 4.2, 0);
    scene.add(invSpotlight);

    const socSpotlight = new THREE.PointLight(0xffd275, 4.2, 16, 1.5);
    socSpotlight.position.set(10, 4.2, 0);
    scene.add(socSpotlight);

    const stageLight = new THREE.PointLight(0xfde68a, 3.2, 11, 1.6);
    stageLight.position.set(10, 3.4, -2.5);
    scene.add(stageLight);

    const bridgeLight = new THREE.PointLight(0xd4af37, 2.5, 11, 1.6);
    bridgeLight.position.set(0, 3.2, 0);
    scene.add(bridgeLight);

    // Shared PBR Luxury Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const marbleTex = createObsidianMarbleTexture(maxAniso);

    const floorMarbleMat = new THREE.MeshStandardMaterial({
      map: marbleTex,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.18,
      envMapIntensity: 0.32,
    });
    const wallCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d12,
      roughness: 0.58,
      metalness: 0.18,
      envMapIntensity: 0.35,
    });
    const walnutWoodMat = new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.38,
      metalness: 0.14,
      envMapIntensity: 0.45,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x0d0e13,
      roughness: 0.44,
      metalness: 0.12,
      envMapIntensity: 0.40,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.18,
      metalness: 0.94,
      anisotropy: 0.7,
      envMapIntensity: 1.35,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd7cfb8,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftGl ? 0.18 : 0.22,
      depthWrite: false,
      envMapIntensity: 0.65,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x1a3821,
      roughness: 0.62,
      metalness: 0.04,
    });

    // Wing Marble Floor Slabs + Outer Brushed Gold Base Plinth
    const leftWingFloor = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.28, 15.6), floorMarbleMat);
    leftWingFloor.position.set(-10, -0.14, 0);
    leftWingFloor.receiveShadow = true;
    scene.add(leftWingFloor);

    const leftFloorTrim = new THREE.Mesh(new THREE.BoxGeometry(13.72, 0.06, 15.72), goldMat);
    leftFloorTrim.position.set(-10, -0.02, 0);
    scene.add(leftFloorTrim);

    const rightWingFloor = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.28, 15.6), floorMarbleMat);
    rightWingFloor.position.set(10, -0.14, 0);
    rightWingFloor.receiveShadow = true;
    scene.add(rightWingFloor);

    const rightFloorTrim = new THREE.Mesh(new THREE.BoxGeometry(13.72, 0.06, 15.72), goldMat);
    rightFloorTrim.position.set(10, -0.02, 0);
    scene.add(rightFloorTrim);

    // Architectural Charcoal Perimeter Walls + Gold Cornices + Wing Signs
    const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(13.6, 3.6, 0.22), wallCharcoalMat);
    backWallLeft.position.set(-10, 1.8, -7.7);
    backWallLeft.receiveShadow = true;
    scene.add(backWallLeft);

    const backWallRight = new THREE.Mesh(new THREE.BoxGeometry(13.6, 3.6, 0.22), wallCharcoalMat);
    backWallRight.position.set(10, 1.8, -7.7);
    backWallRight.receiveShadow = true;
    scene.add(backWallRight);

    // Central Mezzanine Stair Wall (between wings behind bridge)
    const centerBackWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 0.22), wallCharcoalMat);
    centerBackWall.position.set(0, 1.8, -7.7);
    scene.add(centerBackWall);

    // Gold Architectural Steps going up toward Central Mezzanine
    for (let s = 0; s < 8; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.36), walnutWoodMat);
      stair.position.set(0, 0.1 + s * 0.18, -3.8 - s * 0.38);
      scene.add(stair);
      const stairEdge = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.03, 0.05), goldMat);
      stairEdge.position.set(0, 0.18 + s * 0.18, -3.62 - s * 0.38);
      scene.add(stairEdge);
    }

    // Gold Cornice Strips along Back Walls
    const corniceFull = new THREE.Mesh(new THREE.BoxGeometry(33.8, 0.10, 0.28), goldMat);
    corniceFull.position.set(0, 3.62, -7.7);
    scene.add(corniceFull);

    // Outer Architectural Side Walls (left & right flanks cutaway at Z = +2.5 for isometric view)
    const sideWallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 10.6), wallCharcoalMat);
    sideWallLeft.position.set(-16.7, 1.55, -2.5);
    scene.add(sideWallLeft);
    const sideCorniceL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 10.65), goldMat);
    sideCorniceL.position.set(-16.7, 3.12, -2.5);
    scene.add(sideCorniceL);

    const sideWallRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 10.6), wallCharcoalMat);
    sideWallRight.position.set(16.7, 1.55, -2.5);
    scene.add(sideWallRight);
    const sideCorniceR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 10.65), goldMat);
    sideCorniceR.position.set(16.7, 3.12, -2.5);
    scene.add(sideCorniceR);

    // Wall-Mounted Giant Live Animated Displays (Left Trading Wall Display + Right Content Grid Display)
    const liveMarketWall = createLiveWallBoard('markets', maxAniso);
    const wallMarketScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.0),
      new THREE.MeshBasicMaterial({ map: liveMarketWall.texture })
    );
    wallMarketScreen.position.set(-16.56, 1.75, -0.6);
    wallMarketScreen.rotation.y = Math.PI / 2;
    scene.add(wallMarketScreen);

    const liveStudioWall = createLiveWallBoard('studio', maxAniso);
    const wallStudioScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.0),
      new THREE.MeshBasicMaterial({ map: liveStudioWall.texture })
    );
    wallStudioScreen.position.set(16.56, 1.75, -0.6);
    wallStudioScreen.rotation.y = -Math.PI / 2;
    scene.add(wallStudioScreen);

    // Executive Espresso & Briefing Lounge Bar (center rear near mezzanine stairs)
    const loungeCounter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.96, 0.62), walnutWoodMat);
    loungeCounter.position.set(0, 0.48, -2.55);
    loungeCounter.castShadow = true;
    scene.add(loungeCounter);
    const loungeTopTrim = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.05, 0.66), goldMat);
    loungeTopTrim.position.set(0, 0.98, -2.55);
    scene.add(loungeTopTrim);
    const espressoMachine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.32), goldMat);
    espressoMachine.position.set(-0.6, 1.16, -2.55);
    scene.add(espressoMachine);

    // Architectural Backlit Wing Signs
    const invSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.45),
      new THREE.MeshBasicMaterial({
        map: createWingSignTexture('INVESTMENT', 'TRADING · RESEARCH · GROWTH'),
      })
    );
    invSignMesh.position.set(-10, 2.75, -7.56);
    scene.add(invSignMesh);

    const socSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.45),
      new THREE.MeshBasicMaterial({
        map: createWingSignTexture('SOCIAL CONTENT STUDIO', 'IDEAS · CREATE · GROW'),
      })
    );
    socSignMesh.position.set(10, 2.75, -7.56);
    scene.add(socSignMesh);

    // Center Walkable Glass & Gold Bridge (X = -3.2 to +3.2)
    const bridgeFloor = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.14, 3.0),
      new THREE.MeshPhysicalMaterial({
        color: 0xd4af37,
        roughness: 0.16,
        metalness: 0.25,
        transparent: true,
        opacity: 0.42,
      })
    );
    bridgeFloor.position.set(0, -0.03, 0);
    bridgeFloor.receiveShadow = true;
    scene.add(bridgeFloor);

    const railNorth = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.65, 0.06), glassMat);
    railNorth.position.set(0, 0.34, -1.48);
    scene.add(railNorth);
    const railNorthTop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 0.10), goldMat);
    railNorthTop.position.set(0, 0.68, -1.48);
    scene.add(railNorthTop);

    const railSouth = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.65, 0.06), glassMat);
    railSouth.position.set(0, 0.34, 1.48);
    scene.add(railSouth);
    const railSouthTop = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 0.10), goldMat);
    railSouthTop.position.set(0, 0.68, 1.48);
    scene.add(railSouthTop);

    // Investment Central Rotunda (-10, 0): Gold Floor Rings + Curved Executive Sofas + Conference Table + Golden Core
    const invTableGroup = new THREE.Group();
    invTableGroup.position.set(-10, 0, 0);

    const rotundaRingOuter = new THREE.Mesh(new THREE.RingGeometry(2.75, 2.86, 48), goldMat);
    rotundaRingOuter.rotation.x = -Math.PI / 2;
    rotundaRingOuter.position.y = 0.025;
    invTableGroup.add(rotundaRingOuter);

    const invTop = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.48, 0.12, 32), walnutWoodMat);
    invTop.position.y = 0.76;
    invTop.castShadow = true;
    invTableGroup.add(invTop);

    const invRim = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.038, 12, 36), goldMat);
    invRim.rotation.x = Math.PI / 2;
    invRim.position.y = 0.78;
    invTableGroup.add(invRim);

    const invPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.72, 16), leatherMat);
    invPedestal.position.y = 0.36;
    invTableGroup.add(invPedestal);

    // Curved Lounge Benches around Rotunda
    [-1, 1].forEach((side) => {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.42, 0.56), leatherMat);
      seg.position.set(0, 0.21, side * 2.55);
      seg.castShadow = true;
      invTableGroup.add(seg);
      const segBack = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.36, 0.12), leatherMat);
      segBack.position.set(0, 0.52, side * 2.80);
      invTableGroup.add(segBack);
      const segGold = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 0.58), goldMat);
      segGold.position.set(0, 0.04, side * 2.55);
      invTableGroup.add(segGold);
    });

    const globe = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 1),
      new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        emissive: new THREE.Color(0xd4af37),
        emissiveIntensity: 0.95,
        wireframe: true,
      })
    );
    globe.position.y = 1.38;
    invTableGroup.add(globe);

    const coreBullPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.14, 12), goldMat);
    coreBullPlinth.position.y = 0.88;
    invTableGroup.add(coreBullPlinth);

    invTableGroup.traverse((o) => {
      o.userData = { coordinatorWing: 'investment' as HqWingFocus };
    });
    scene.add(invTableGroup);

    // Social Wing: Filming Production Stage (X = +10, Z = -2.4) + Podcast/Coordinator Table (X = +10, Z = +1.4)
    const stageGroup = new THREE.Group();
    stageGroup.position.set(10, 0, -2.5);
    const stagePlinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 2.2), walnutWoodMat);
    stagePlinth.position.y = 0.12;
    stagePlinth.receiveShadow = true;
    stageGroup.add(stagePlinth);
    const stageGold = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.05, 2.28), goldMat);
    stageGold.position.y = 0.03;
    stageGroup.add(stageGold);

    const liveStageWall = createLiveWallBoard('stage', maxAniso);
    const stageScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.55),
      new THREE.MeshBasicMaterial({ map: liveStageWall.texture })
    );
    stageScreen.position.set(0, 1.18, -0.98);
    stageGroup.add(stageScreen);

    // Two Studio Softbox Light Tripods flanking filming stage
    [-2.1, 2.1].forEach((lx) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.55, 8), goldMat);
      stand.position.set(lx, 0.78, 0.45);
      stageGroup.add(stand);
      const boxLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.32, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
      );
      boxLight.position.set(lx, 1.56, 0.45);
      boxLight.rotation.y = lx < 0 ? 0.45 : -0.45;
      stageGroup.add(boxLight);
    });
    scene.add(stageGroup);

    // Social Coordinator Round Conference Table (X = +10, Z = +1.4)
    const socTableGroup = new THREE.Group();
    socTableGroup.position.set(10, 0, 1.4);
    const socRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.32, 40), goldMat);
    socRing.rotation.x = -Math.PI / 2;
    socRing.position.y = 0.025;
    socTableGroup.add(socRing);

    const socTop = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.32, 0.12, 28), walnutWoodMat);
    socTop.position.y = 0.76;
    socTop.castShadow = true;
    socTableGroup.add(socTop);

    const socRim = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.035, 12, 32), goldMat);
    socRim.rotation.x = Math.PI / 2;
    socRim.position.y = 0.78;
    socTableGroup.add(socRim);

    const socPrism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.34, 0.52, 6),
      new THREE.MeshStandardMaterial({
        color: 0xf5d77f,
        emissive: new THREE.Color(0xd4af37),
        emissiveIntensity: 0.78,
        wireframe: true,
      })
    );
    socPrism.position.y = 1.32;
    socTableGroup.add(socPrism);
    socTableGroup.traverse((o) => {
      o.userData = { coordinatorWing: 'social' as HqWingFocus };
    });
    scene.add(socTableGroup);

    // Perimeter Luxury Terrace Planters (framing scene cleanly against backdrop)
    [
      [-16.2, 7.2],
      [-4.1, 7.2],
      [4.1, 7.2],
      [16.2, 7.2],
      [-16.2, -7.0],
      [16.2, -7.0],
    ].forEach(([px, pz]) => {
      const planter = buildPlanterBox(goldMat, leatherMat, foliageMat);
      planter.position.set(px, 0, pz);
      scene.add(planter);
    });

    // Illuminated Bridge Guide Strip (pulses softly when a specialist crosses between wings)
    const bridgePulseMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      emissive: new THREE.Color(0xf5d77f),
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.85,
    });
    const bridgeGuideStrip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.02, 0.14), bridgePulseMat);
    bridgeGuideStrip.position.set(0, 0.055, 0);
    scene.add(bridgeGuideStrip);

    // Build all 21 Private Glass Executive Offices + 21 Articulated Human Executives
    interface ActorState {
      spec: StationSpec;
      officeGroup: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      haloMesh: THREE.Mesh;
      char: ReturnType<typeof buildLuxuryHumanCharacter>;
      seatWorldPos: THREE.Vector3;
      doorwayPos: THREE.Vector3;
      phase: AgentMotionPhase;
      taskKind: AgentTaskKind;
      sitBlend: number; // 1 = fully seated, 0 = standing
      walkCycle: number;
      waypoints: THREE.Vector3[];
      wpIndex: number;
      pauseRemaining: number;
      targetLookPos: THREE.Vector3 | null;
      peerId?: string;
    }

    const actors: ActorState[] = ALL_STATIONS.map((spec, idx) => {
      const builtOffice = buildGlassOfficeStation(
        spec,
        glassMat,
        goldMat,
        walnutWoodMat,
        leatherMat,
        foliageMat
      );
      builtOffice.officeGroup.traverse((obj) => {
        obj.userData = { stationId: spec.id, wing: spec.wing };
      });
      scene.add(builtOffice.officeGroup);

      const char = buildLuxuryHumanCharacter(spec.isVetoRole ? 0xef4444 : 0xd4af37, idx);
      const yAxis = new THREE.Vector3(0, 1, 0);
      const localSeat = new THREE.Vector3(0, 0, 0.34).applyAxisAngle(yAxis, spec.faceAngleY);
      const localDoor = new THREE.Vector3(0, 0, 1.48).applyAxisAngle(yAxis, spec.faceAngleY);
      const seatWorldPos = new THREE.Vector3(spec.x + localSeat.x, 0, spec.z + localSeat.z);
      const doorwayPos = new THREE.Vector3(spec.x + localDoor.x, 0, spec.z + localDoor.z);

      char.root.position.copy(seatWorldPos);
      char.root.rotation.y = spec.faceAngleY + Math.PI;
      char.root.traverse((obj) => {
        obj.userData = { stationId: spec.id, wing: spec.wing };
      });
      scene.add(char.root);

      return {
        spec,
        officeGroup: builtOffice.officeGroup,
        ringMat: builtOffice.ringMat,
        haloMesh: builtOffice.haloMesh,
        char,
        seatWorldPos,
        doorwayPos,
        phase: 'IDLE_SEATED',
        taskKind: 'DESK',
        sitBlend: 1,
        walkCycle: idx * 0.7,
        waypoints: [],
        wpIndex: 0,
        pauseRemaining: 0,
        targetLookPos: null,
      };
    });

    const dispatchActorRoute = (
      actor: ActorState,
      taskKind: AgentTaskKind,
      destWaypoints: THREE.Vector3[],
      lookAtPos: THREE.Vector3,
      pauseSec: number,
      showTablet = false
    ) => {
      actor.taskKind = taskKind;
      actor.waypoints = [actor.doorwayPos.clone(), ...destWaypoints];
      actor.wpIndex = 0;
      actor.targetLookPos = lookAtPos.clone();
      actor.pauseRemaining = pauseSec;
      actor.char.tablet.visible = showTablet;
      actor.phase = actor.sitBlend > 0.2 ? 'STANDING_UP' : 'WALK_TO_TARGET';
    };

    const triggerRealMovement = (mode: 'INVESTMENT' | 'SOCIAL' | 'BRIDGE') => {
      if (mode === 'INVESTMENT') {
        setActiveEventBanner(
          'Riunione Investment al Tavolo Centrale: gli specialisti presentano le view reali.'
        );
        const participants = new Set([
          'SCANNER',
          'TECHNICAL',
          'MACRO_NEWS',
          'RISK',
          'EXECUTION',
          'SECURITY_GUARDIAN',
        ]);
        const tableCenter = new THREE.Vector3(-10, 0, 0);
        actors.forEach((a) => {
          if (a.spec.wing !== 'investment' || !participants.has(a.spec.id)) return;
          dispatchActorRoute(
            a,
            'MEETING',
            [new THREE.Vector3(a.spec.x, 0, a.spec.z > 0 ? 2.8 : -2.8), a.spec.meetingSpot.clone()],
            tableCenter,
            5.2,
            true
          );
        });
      } else if (mode === 'SOCIAL') {
        setActiveEventBanner(
          'Riunione Squadra Social & Veto Compliance: sintesi pacchetto editoriale.'
        );
        const participants = new Set([
          'TREND_CALENDAR',
          'HOOK_WRITER',
          'COMPLIANCE',
          'DESIGNER',
          'VIDEO_EDITOR',
        ]);
        const tableCenter = new THREE.Vector3(10, 0, 1.4);
        actors.forEach((a) => {
          if (a.spec.wing !== 'social' || !participants.has(a.spec.id)) return;
          dispatchActorRoute(
            a,
            'MEETING',
            [new THREE.Vector3(a.spec.x, 0, a.spec.z > 0 ? 3.2 : -2.6), a.spec.meetingSpot.clone()],
            tableCenter,
            5.2,
            true
          );
        });
      } else if (mode === 'BRIDGE') {
        setActiveEventBanner(
          'Attraversamento Ponte di Vetro: briefing reale condiviso tra Investment e Content Studio.'
        );
        const bridgeCourier =
          actors.find((a) => a.spec.id === 'MACRO_NEWS' && a.phase === 'IDLE_SEATED') ??
          actors.find((a) => a.spec.id === 'JOURNAL' && a.phase === 'IDLE_SEATED') ??
          actors.find((a) => a.spec.id === 'MACRO_NEWS');
        if (bridgeCourier) {
          dispatchActorRoute(
            bridgeCourier,
            'BRIDGE_LIAISON',
            [
              new THREE.Vector3(-6.2, 0, 0),
              new THREE.Vector3(-3.0, 0, 0),
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(3.2, 0, 0),
              new THREE.Vector3(7.6, 0, 0.8),
            ],
            new THREE.Vector3(10, 0, 1.4),
            4.2,
            true
          );
        }
      }
    };

    // Organic continuous living-office choreographer (keeps 3-5 specialists purposefully active)
    let ambientCycleIdx = 0;
    let nextAmbientEventAt = 1.4;
    const runAmbientOfficeRoutine = () => {
      const busyCount = actors.filter((a) => a.phase !== 'IDLE_SEATED').length;
      if (busyCount >= 5) return;

      const routine = ambientCycleIdx % 5;
      ambientCycleIdx += 1;

      if (routine === 0) {
        // Specialist inspects the Giant Live Market Wall Display
        const pool = ['SCANNER', 'TECHNICAL', 'REGIME_VOL', 'SENTIMENT'];
        const pick = actors.find((a) => pool.includes(a.spec.id) && a.phase === 'IDLE_SEATED');
        if (pick) {
          dispatchActorRoute(
            pick,
            'WALL_CHECK',
            [new THREE.Vector3(-12.8, 0, -0.6), new THREE.Vector3(-14.6, 0, -0.6)],
            new THREE.Vector3(-16.6, 0, -0.6),
            4.5,
            true
          );
          setActiveEventBanner(`${pick.spec.label} controlla i grafici live sul Maxi-Schermo Mercati.`);
        }
      } else if (routine === 1) {
        // Peer desk briefing between Risk & Execution or Backtest & Correlation
        const pairs: Array<[string, string]> = [
          ['RISK', 'EXECUTION'],
          ['CORRELATION', 'JOURNAL'],
          ['HOOK_WRITER', 'COPYWRITER'],
          ['DESIGNER', 'VIDEO_EDITOR'],
        ];
        const [fromId, toId] = pairs[ambientCycleIdx % pairs.length];
        const walker = actors.find((a) => a.spec.id === fromId && a.phase === 'IDLE_SEATED');
        const target = actors.find((a) => a.spec.id === toId);
        if (walker && target) {
          const midZ = walker.spec.wing === 'investment' ? 0 : 1.0;
          dispatchActorRoute(
            walker,
            'PEER_CHAT',
            [new THREE.Vector3(walker.doorwayPos.x, 0, midZ), target.doorwayPos.clone()],
            target.seatWorldPos,
            4.0,
            false
          );
          walker.peerId = target.spec.id;
          setActiveEventBanner(`${walker.spec.label} si confronta con ${target.spec.label} sulla strategia.`);
        }
      } else if (routine === 2) {
        // Cross-wing Glass Bridge handoff
        const couriers = ['MACRO_NEWS', 'JOURNAL', 'TREND_CALENDAR'];
        const walker = actors.find((a) => couriers.includes(a.spec.id) && a.phase === 'IDLE_SEATED');
        if (walker) {
          const goingRight = walker.spec.wing === 'investment';
          dispatchActorRoute(
            walker,
            'BRIDGE_LIAISON',
            goingRight
              ? [
                  new THREE.Vector3(-5.8, 0, 0),
                  new THREE.Vector3(0, 0, 0),
                  new THREE.Vector3(6.8, 0, 0.6),
                ]
              : [
                  new THREE.Vector3(5.8, 0, 0),
                  new THREE.Vector3(0, 0, 0),
                  new THREE.Vector3(-6.8, 0, 0.2),
                ],
            goingRight ? new THREE.Vector3(10, 0, 1.4) : new THREE.Vector3(-10, 0, 0),
            3.8,
            true
          );
          setActiveEventBanner(
            `${walker.spec.label} attraversa il Ponte di Vetro per sincronizzare le due ali.`
          );
        }
      } else if (routine === 3) {
        // Social specialist reviews Content Wall Screen
        const pool = ['DESIGNER', 'PERFORMANCE_ANALYST', 'SOCIAL_COORDINATOR'];
        const pick = actors.find((a) => pool.includes(a.spec.id) && a.phase === 'IDLE_SEATED');
        if (pick) {
          dispatchActorRoute(
            pick,
            'WALL_CHECK',
            [new THREE.Vector3(12.8, 0, -0.6), new THREE.Vector3(14.5, 0, -0.6)],
            new THREE.Vector3(16.6, 0, -0.6),
            4.2,
            true
          );
          setActiveEventBanner(`${pick.spec.label} verifica la griglia editoriale sul Content Wall.`);
        }
      } else {
        // Quick espresso bar pause near central mezzanine
        const pool = ['BACKTEST_OPT', 'EXECUTION_QUALITY', 'COMMUNITY'];
        const pick = actors.find((a) => pool.includes(a.spec.id) && a.phase === 'IDLE_SEATED');
        if (pick) {
          const sideEntryX = pick.spec.wing === 'investment' ? -4.5 : 4.5;
          dispatchActorRoute(
            pick,
            'LOUNGE_BREAK',
            [
              new THREE.Vector3(sideEntryX, 0, -1.0),
              new THREE.Vector3(pick.spec.wing === 'investment' ? -0.45 : 0.45, 0, -1.75),
            ],
            new THREE.Vector3(0, 0, -2.55),
            3.5,
            false
          );
          setActiveEventBanner(`${pick.spec.label} pausa breve al Lounge Bar tra una scansione e l'altra.`);
        }
      }
    };

    const _pointer = new THREE.Vector2();
    const _raycaster = new THREE.Raycaster();
    const _projVec = new THREE.Vector3();
    const _camGoal = new THREE.Vector3();
    const _lookGoal = new THREE.Vector3();
    let downPt = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        if (ud?.stationId && ud?.wing) {
          onSelectRef.current?.({
            wing: ud.wing as HqWingFocus,
            role: String(ud.stationId),
          });
          return;
        }
        if (ud?.coordinatorWing) {
          onSelectCoordRef.current?.(ud.coordinatorWing as HqWingFocus);
          return;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError(true);
      setViewMode('2d');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(380, container.clientHeight);
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.fov = nextAspect < 0.95 ? 50 : 40;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      setViewportDims({ w, h });
    });
    ro.observe(container);

    let rafId = 0;
    let disposed = false;
    let lastOverlaySync = -1;
    const clock = new THREE.Clock();
    const rawCtx = renderer.getContext() as WebGL2RenderingContext;

    const afterDraw = (cb: () => void) => {
      if (!isSoftGl) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      if (typeof rawCtx.fenceSync === 'function') {
        const sync = rawCtx.fenceSync(rawCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          rawCtx.flush();
          const poll = () => {
            if (disposed) return;
            const res = rawCtx.clientWaitSync(sync, 0, 0);
            if (res === rawCtx.ALREADY_SIGNALED || res === rawCtx.CONDITION_SATISFIED) {
              rawCtx.deleteSync(sync);
              window.setTimeout(() => {
                if (!disposed) rafId = requestAnimationFrame(cb);
              }, 80);
            } else {
              window.setTimeout(poll, 20);
            }
          };
          poll();
          return;
        }
      }
      window.setTimeout(() => {
        if (!disposed) rafId = requestAnimationFrame(cb);
      }, 80);
    };

    let lastWallTick = -1;
    let wallTickStep = 0;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      if (eventTriggerRef.current.pendingMode) {
        const m = eventTriggerRef.current.pendingMode;
        eventTriggerRef.current.pendingMode = null;
        triggerRealMovement(m);
        nextAmbientEventAt = elapsed + 7.5;
      } else if (elapsed >= nextAmbientEventAt) {
        runAmbientOfficeRoutine();
        nextAmbientEventAt = elapsed + 5.2;
      }

      // Refresh live animated market & studio wall monitors every ~2.2s
      if (elapsed - lastWallTick >= 2.2) {
        lastWallTick = elapsed;
        wallTickStep += 1;
        liveMarketWall.update(wallTickStep);
        liveStudioWall.update(wallTickStep);
      }

      globe.rotation.y = elapsed * 0.42;
      globe.position.y = 1.38 + Math.sin(elapsed * 1.4) * 0.04;
      socPrism.rotation.y = -elapsed * 0.48;
      socPrism.position.y = 1.32 + Math.cos(elapsed * 1.3) * 0.035;

      const canvasW = renderer.domElement.clientWidth || width;
      const canvasH = renderer.domElement.clientHeight || height;
      const curAspect = canvasW / Math.max(1, canvasH);

      const activePreset = cameraPresetRef.current;
      if (resetFlagRef.current) {
        userGrabbingRef.current = false;
        resetFlagRef.current = false;
      }
      if (!userGrabbingRef.current) {
        if (activePreset === 'follow') {
          const targetId = selectedRef.current || 'SCANNER';
          const tracked = actors.find((a) => a.spec.id === targetId) ?? actors[0];
          _lookGoal.set(
            tracked.char.root.position.x,
            1.05,
            tracked.char.root.position.z
          );
          _camGoal.set(
            tracked.char.root.position.x,
            4.8,
            tracked.char.root.position.z + 6.2
          );
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 4.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 4.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 4.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _lookGoal.x, 5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _lookGoal.y, 5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _lookGoal.z, 5, delta);
        } else {
          const presetTarget = getPresetCameraGoal(activePreset, curAspect);
          const dist = camera.position.distanceTo(presetTarget.pos);
          if (dist > 0.06) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, presetTarget.pos.x, 4.2, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, presetTarget.pos.y, 4.2, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, presetTarget.pos.z, 4.2, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, presetTarget.lookAt.x, 4.8, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, presetTarget.lookAt.y, 4.8, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, presetTarget.lookAt.z, 4.8, delta);
          }
        }
      }

      const invDec = invDecisionRef.current;
      const invVoteById = new Map<string, SquadAgentVote>(
        invDec?.agents.map((v) => [v.agentId, v]) ?? []
      );
      const socDebateById = new Map<string, SocialDebateLog>(
        socialDebateRef.current.map((d) => [d.agentRole, d])
      );

      const candidates: ProjectedOverlay[] = [];
      let anyOnBridge = false;
      const isNarrow = canvasW < 640;

      actors.forEach((a, idx) => {
        const invVote = a.spec.wing === 'investment' ? invVoteById.get(a.spec.id) : undefined;
        const socLog = a.spec.wing === 'social' ? socDebateById.get(a.spec.id) : undefined;
        const isVetoed = Boolean(invVote?.vetoTriggered || socLog?.opinion === 'VETO');
        const isSelected = selectedRef.current === a.spec.id;

        const haloMat = a.haloMesh.material as THREE.MeshBasicMaterial;
        haloMat.opacity = isVetoed ? 0.85 : isSelected ? 0.55 : 0;
        haloMat.color.setHex(isVetoed ? 0xef4444 : 0xf5d77f);

        const targetAccent = isVetoed
          ? 0xef4444
          : invVote?.stance === 'FAVOREVOLE' || socLog?.opinion === 'FAVORABLE'
            ? 0x10b981
            : invVote?.stance === 'CONTRARIO' || socLog?.opinion === 'CAUTION'
              ? 0xf59e0b
              : 0xd4af37;
        a.ringMat.color.setHex(isSelected ? 0xf5d77f : targetAccent);
        a.ringMat.emissive.setHex(isSelected ? 0xf5d77f : targetAccent);
        a.char.lapelMat.color.setHex(targetAccent);
        a.char.lapelMat.emissive.setHex(targetAccent);

        if (Math.abs(a.char.root.position.x) < 3.5 && Math.abs(a.char.root.position.z) < 1.8) {
          anyOnBridge = true;
        }

        // Articulated Human Pose & Smooth Locomotion State Machine
        const breath = Math.sin(elapsed * 2.1 + idx * 0.9);

        if (a.phase === 'STANDING_UP') {
          a.sitBlend = Math.max(0, a.sitBlend - delta * 2.6);
          a.char.pelvis.position.y = THREE.MathUtils.lerp(0.72, 0.46, a.sitBlend);
          a.char.leftHip.rotation.x = -Math.PI * 0.46 * a.sitBlend;
          a.char.rightHip.rotation.x = -Math.PI * 0.46 * a.sitBlend;
          a.char.leftKnee.rotation.x = Math.PI * 0.48 * a.sitBlend;
          a.char.rightKnee.rotation.x = Math.PI * 0.48 * a.sitBlend;
          a.char.torsoGroup.rotation.x = 0.16 * Math.sin(a.sitBlend * Math.PI);
          if (a.sitBlend <= 0.01) {
            a.sitBlend = 0;
            a.phase = 'WALK_TO_TARGET';
          }
        } else if (a.phase === 'SITTING_DOWN') {
          a.sitBlend = Math.min(1, a.sitBlend + delta * 2.4);
          a.char.root.rotation.y = dampAngle(a.char.root.rotation.y, a.spec.faceAngleY + Math.PI, 7, delta);
          a.char.pelvis.position.y = THREE.MathUtils.lerp(0.72, 0.46, a.sitBlend);
          a.char.leftHip.rotation.x = -Math.PI * 0.46 * a.sitBlend;
          a.char.rightHip.rotation.x = -Math.PI * 0.46 * a.sitBlend;
          a.char.leftKnee.rotation.x = Math.PI * 0.48 * a.sitBlend;
          a.char.rightKnee.rotation.x = Math.PI * 0.48 * a.sitBlend;
          a.char.torsoGroup.rotation.x = 0.14 * Math.sin(a.sitBlend * Math.PI);
          if (a.sitBlend >= 0.99) {
            a.sitBlend = 1;
            a.phase = 'IDLE_SEATED';
            a.taskKind = 'DESK';
            a.char.tablet.visible = false;
          }
        } else if (a.phase === 'WALK_TO_TARGET' || a.phase === 'WALK_TO_DESK') {
          const targetWp = a.waypoints[a.wpIndex];
          if (targetWp) {
            const dx = targetWp.x - a.char.root.position.x;
            const dz = targetWp.z - a.char.root.position.z;
            const dist = Math.hypot(dx, dz);
            // Smooth deceleration when approaching waypoint
            const speed = Math.min(2.35, Math.max(0.95, dist * 2.2));
            if (dist < 0.1) {
              a.wpIndex += 1;
              if (a.wpIndex >= a.waypoints.length) {
                if (a.phase === 'WALK_TO_TARGET') {
                  a.phase = 'AT_TARGET';
                } else {
                  a.char.root.position.copy(a.seatWorldPos);
                  a.phase = 'SITTING_DOWN';
                }
              }
            } else {
              a.char.root.position.x += (dx / dist) * speed * delta;
              a.char.root.position.z += (dz / dist) * speed * delta;
              const desiredYaw = Math.atan2(dx, dz);
              a.char.root.rotation.y = dampAngle(a.char.root.rotation.y, desiredYaw, 8.5, delta);

              // Natural human gait: opposite hip/shoulder swing + knee bend on backswing + vertical bob + hip sway
              a.walkCycle += delta * speed * 3.5;
              const s = Math.sin(a.walkCycle);
              const c = Math.cos(a.walkCycle);
              a.char.pelvis.position.y = 0.72 + Math.abs(c) * 0.028;
              a.char.pelvis.rotation.z = s * 0.035;
              a.char.torsoGroup.rotation.y = -s * 0.07;
              a.char.torsoGroup.rotation.x = 0.05;

              a.char.leftHip.rotation.x = s * 0.46;
              a.char.rightHip.rotation.x = -s * 0.46;
              a.char.leftKnee.rotation.x = Math.max(0, -s * 0.55);
              a.char.rightKnee.rotation.x = Math.max(0, s * 0.55);

              a.char.leftShoulder.rotation.x = -s * 0.36;
              a.char.leftElbow.rotation.x = -0.18 - Math.max(0, -s) * 0.22;
              if (a.char.tablet.visible) {
                // Carry golden tablet steadily while walking
                a.char.rightShoulder.rotation.x = -0.45 + s * 0.06;
                a.char.rightElbow.rotation.x = -0.78;
              } else {
                a.char.rightShoulder.rotation.x = s * 0.36;
                a.char.rightElbow.rotation.x = -0.18 - Math.max(0, s) * 0.22;
              }
              a.char.head.rotation.y = Math.sin(elapsed * 0.9 + idx) * 0.08;
            }
          }
        } else if (a.phase === 'AT_TARGET') {
          if (a.targetLookPos) {
            const lookYaw = Math.atan2(
              a.targetLookPos.x - a.char.root.position.x,
              a.targetLookPos.z - a.char.root.position.z
            );
            a.char.root.rotation.y = dampAngle(a.char.root.rotation.y, lookYaw, 6.5, delta);
          }

          // Smoothly settle legs to natural standing stance
          a.char.pelvis.position.y = THREE.MathUtils.damp(a.char.pelvis.position.y, 0.72 + breath * 0.006, 8, delta);
          a.char.pelvis.rotation.z = THREE.MathUtils.damp(a.char.pelvis.rotation.z, 0, 8, delta);
          a.char.leftHip.rotation.x = THREE.MathUtils.damp(a.char.leftHip.rotation.x, 0.04, 8, delta);
          a.char.rightHip.rotation.x = THREE.MathUtils.damp(a.char.rightHip.rotation.x, -0.04, 8, delta);
          a.char.leftKnee.rotation.x = THREE.MathUtils.damp(a.char.leftKnee.rotation.x, 0, 8, delta);
          a.char.rightKnee.rotation.x = THREE.MathUtils.damp(a.char.rightKnee.rotation.x, 0, 8, delta);

          // Context-aware upper-body gestures (presenting at roundtable, inspecting wallboard, chatting, espresso)
          if (a.taskKind === 'WALL_CHECK') {
            a.char.head.rotation.x = -0.18 + Math.sin(elapsed * 1.4 + idx) * 0.05;
            a.char.head.rotation.y = Math.sin(elapsed * 0.8 + idx) * 0.22;
            a.char.rightShoulder.rotation.x = -0.68 + Math.sin(elapsed * 2.2 + idx) * 0.12;
            a.char.rightElbow.rotation.x = -0.45;
            a.char.leftShoulder.rotation.x = -0.22;
            a.char.leftElbow.rotation.x = -0.5;
          } else if (a.taskKind === 'LOUNGE_BREAK') {
            a.char.head.rotation.x = 0.05;
            a.char.head.rotation.y = Math.sin(elapsed * 0.7 + idx) * 0.18;
            a.char.rightShoulder.rotation.x = -0.48 + Math.sin(elapsed * 1.6 + idx) * 0.14;
            a.char.rightElbow.rotation.x = -1.05;
            a.char.leftShoulder.rotation.x = -0.1;
            a.char.leftElbow.rotation.x = -0.2;
          } else {
            // Expressive meeting / peer briefing gestures
            a.char.head.rotation.x = Math.sin(elapsed * 2.4 + idx) * 0.06;
            a.char.head.rotation.y = Math.sin(elapsed * 1.1 + idx) * 0.18;
            a.char.torsoGroup.rotation.y = Math.sin(elapsed * 0.9 + idx) * 0.08;
            a.char.leftShoulder.rotation.x = -0.35 + Math.sin(elapsed * 2.6 + idx) * 0.12;
            a.char.leftElbow.rotation.x = -0.68;
            a.char.rightShoulder.rotation.x = isVetoed
              ? -1.25
              : -0.52 + Math.cos(elapsed * 3.1 + idx) * 0.18;
            a.char.rightElbow.rotation.x = isVetoed ? -0.22 : -0.62;
          }

          a.pauseRemaining -= delta;
          if (a.pauseRemaining <= 0) {
            a.phase = 'WALK_TO_DESK';
            a.peerId = undefined;
            const wingCenterZ = a.spec.wing === 'social' ? 1.0 : 0;
            const crossWing =
              (a.char.root.position.x < 0 && a.spec.x > 0) ||
              (a.char.root.position.x > 0 && a.spec.x < 0);
            a.waypoints = crossWing
              ? [
                  new THREE.Vector3(0, 0, 0),
                  new THREE.Vector3(a.spec.x > 0 ? 5.2 : -5.2, 0, 0),
                  new THREE.Vector3(a.doorwayPos.x, 0, wingCenterZ),
                  a.doorwayPos.clone(),
                  a.seatWorldPos.clone(),
                ]
              : [
                  new THREE.Vector3(a.doorwayPos.x, 0, wingCenterZ),
                  a.doorwayPos.clone(),
                  a.seatWorldPos.clone(),
                ];
            a.wpIndex = 0;
          }
        } else {
          // Seated realistic desk work: dual-monitor head glance, typing forearms, gentle torso breathing
          a.char.pelvis.position.y = 0.46;
          a.char.pelvis.rotation.z = 0;
          a.char.leftHip.rotation.x = -Math.PI * 0.46;
          a.char.rightHip.rotation.x = -Math.PI * 0.46;
          a.char.leftKnee.rotation.x = Math.PI * 0.48;
          a.char.rightKnee.rotation.x = Math.PI * 0.48;

          const typingPhase = Math.sin(elapsed * 6.5 + idx * 1.7);
          const isReviewing = Math.sin(elapsed * 0.35 + idx * 1.3) > 0.55;
          a.char.torsoGroup.rotation.x = isReviewing ? -0.05 + breath * 0.015 : 0.09 + breath * 0.015;
          a.char.torsoGroup.rotation.y = Math.sin(elapsed * 0.45 + idx) * 0.06;

          if (isReviewing) {
            // Leaning slightly back, scanning both monitors
            a.char.leftShoulder.rotation.x = -0.35;
            a.char.leftElbow.rotation.x = -0.65;
            a.char.rightShoulder.rotation.x = -0.38;
            a.char.rightElbow.rotation.x = -0.7;
          } else {
            // Active keyboard/mouse cadence
            a.char.leftShoulder.rotation.x = -0.52 + typingPhase * 0.03;
            a.char.leftElbow.rotation.x = -0.82 - typingPhase * 0.06;
            a.char.rightShoulder.rotation.x = -0.52 - typingPhase * 0.03;
            a.char.rightElbow.rotation.x = -0.82 + typingPhase * 0.06;
          }

          a.char.head.rotation.x = isReviewing ? -0.04 : 0.06;
          a.char.head.rotation.y = Math.sin(elapsed * 0.65 + idx * 1.1) * 0.24;
        }

        if (elapsed - lastOverlaySync > 0.09) {
          const inFocusedWing =
            activePreset === 'overview' ||
            activePreset === 'follow' ||
            a.spec.wing === activePreset;

          if (!inFocusedWing && !isSelected) return;
          if (activePreset === 'overview' && isNarrow && !isSelected && !isVetoed && a.phase === 'IDLE_SEATED') {
            return;
          }

          _projVec.copy(a.char.root.position);
          _projVec.y += a.phase === 'IDLE_SEATED' ? 1.82 : 2.02;
          _projVec.project(camera);

          const inFront = _projVec.z > -1 && _projVec.z < 1;
          if (!inFront) return;

          const sx = (_projVec.x * 0.5 + 0.5) * canvasW;
          const sy = (-_projVec.y * 0.5 + 0.5) * canvasH;

          if (sx < 44 || sx > canvasW - 44 || sy < 44 || sy > canvasH - 86) {
            return;
          }

          let bubbleText: string | undefined;
          if (isSelected || a.phase === 'AT_TARGET') {
            if (invVote) {
              bubbleText = `${a.spec.label}: ${invVote.rationale}`;
            } else if (socLog) {
              bubbleText = `${a.spec.label}: ${socLog.message}`;
            }
          }

          const priority =
            (isSelected ? 1000 : 0) +
            (isVetoed ? 500 : 0) +
            (a.phase !== 'IDLE_SEATED' ? 200 : 0) +
            (a.spec.wing === activePreset ? 50 : 0);

          candidates.push({
            id: a.spec.id,
            wing: a.spec.wing,
            code: a.spec.code,
            label: a.spec.label,
            x: sx,
            y: sy,
            activeSpeech: bubbleText,
            stance: invVote?.stance ?? socLog?.opinion,
            veto: isVetoed,
            moving: a.phase !== 'IDLE_SEATED',
            priority,
          });
        }
      });

      // Illuminate bridge gold strip smoothly whenever a specialist crosses between wings
      bridgePulseMat.emissiveIntensity = THREE.MathUtils.damp(
        bridgePulseMat.emissiveIntensity,
        anyOnBridge ? 1.35 : 0.28,
        5,
        delta
      );

      if (elapsed - lastOverlaySync > 0.09) {
        lastOverlaySync = elapsed;

        candidates.sort((c1, c2) => c2.priority - c1.priority);
        const accepted: ProjectedOverlay[] = [];
        const minW = isNarrow ? 92 : 84;
        const minH = isNarrow ? 34 : 28;
        const maxChips = isNarrow ? 5 : 10;

        for (const cand of candidates) {
          if (accepted.length >= maxChips) break;
          const collides = accepted.some(
            (ok) => Math.abs(ok.x - cand.x) < minW && Math.abs(ok.y - cand.y) < minH
          );
          if (!collides) {
            accepted.push(cand);
          }
        }

        let bubbleAssigned = false;
        const finalOverlays = accepted.map((item) => {
          if (item.activeSpeech && !bubbleAssigned) {
            bubbleAssigned = true;
            return item;
          }
          return { ...item, activeSpeech: undefined };
        });

        setOverlays(finalOverlays);
      }

      controls.update();
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const list = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          list.forEach((m) => {
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) std.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, [viewMode]);

  const selectPreset = (preset: HqCameraPreset) => {
    userGrabbingRef.current = false;
    resetFlagRef.current = true;
    setCameraPreset(preset);
  };

  return (
    <div className="rounded-2xl bg-[#07080B] border border-[#D4AF37]/30 overflow-hidden shadow-2xl">
      {/* Compact Header Outside WebGL Surface */}
      <div className="px-4 py-3 border-b border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-2 bg-[#090B10]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#F5D77F] tracking-tight">
            APM Luxury HQ 4K · 2 Ali &amp; Ponte di Vetro
          </span>
          <span className="text-[#9C9A94] hidden sm:inline">
            Investment (12 Uffici) · Ponte Attivo · Content Studio (9 Uffici)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#050507] p-0.5 border border-[#D4AF37]/25">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              disabled={webglError}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-40 ${
                viewMode === '3d' ? 'gold-metallic-btn' : 'text-[#9C9A94] hover:text-white'
              }`}
            >
              <Box className="h-3 w-3" aria-hidden="true" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                viewMode === '2d' ? 'gold-metallic-btn' : 'text-[#9C9A94] hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              2D
            </button>
          </div>
        </div>
      </div>

      {/* Viewport */}
      {viewMode === '3d' ? (
        <div className="relative w-full h-[460px] sm:h-[520px] lg:h-[580px] bg-[#040507] select-none overflow-hidden">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Projected Anti-Collision Station Chips (Zero % clutter, strictly bounded!) */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {overlays.map((o) => {
              const isSelected = selectedAgentId === o.id;
              const chipTone = o.veto
                ? 'bg-[#2A0B0D] border-[#EF4444] text-[#FCA5A5]'
                : o.stance === 'FAVOREVOLE' || o.stance === 'FAVORABLE'
                  ? 'bg-[#08221A] border-[#10B981]/75 text-[#6EE7B7]'
                  : o.stance === 'CONTRARIO' || o.stance === 'CAUTION'
                    ? 'bg-[#261807] border-[#F59E0B]/75 text-[#FCD34D]'
                    : 'bg-[#0C0E14] border-[#D4AF37]/50 text-[#F5D77F]';

              // Clamp bubble X horizontally so text NEVER clips off the left or right edge
              const bubbleMaxW = Math.min(230, Math.max(170, viewportDims.w - 32));
              const clampedAnchorX = Math.max(
                bubbleMaxW / 2 + 12,
                Math.min(viewportDims.w - bubbleMaxW / 2 - 12, Math.round(o.x))
              );
              const chipX = Math.max(40, Math.min(viewportDims.w - 40, Math.round(o.x)));
              const chipY = Math.max(46, Math.min(viewportDims.h - 84, Math.round(o.y)));
              const bubbleBelow = chipY < 115;

              return (
                <React.Fragment key={o.id}>
                  {o.activeSpeech && (
                    <div
                      style={{
                        width: `${bubbleMaxW}px`,
                        left: `${clampedAnchorX}px`,
                        top: bubbleBelow ? `${chipY + 12}px` : `${Math.max(10, chipY - 30)}px`,
                        transform: bubbleBelow
                          ? 'translate(-50%, 0)'
                          : 'translate(-50%, -100%)',
                      }}
                      className="absolute z-10 rounded-lg bg-[#090B10]/95 border border-[#D4AF37]/55 px-2.5 py-1.5 text-[10px] leading-snug text-[#F8F6F0] shadow-2xl break-words"
                    >
                      {o.activeSpeech}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSelectAgent?.({ wing: o.wing, role: o.id })
                    }
                    style={{
                      transform: `translate3d(${chipX}px, ${chipY}px, 0) translate(-50%, -100%)`,
                    }}
                    className={`absolute top-0 left-0 pointer-events-auto px-2 py-0.5 rounded border text-[10px] font-mono font-bold whitespace-nowrap shadow-md transition-colors ${chipTone} ${
                      isSelected ? 'ring-2 ring-[#F5D77F]' : ''
                    }`}
                  >
                    {o.code}
                    {o.veto ? ' · VETO' : ''}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Sleek Bottom Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(860px,94%)] pointer-events-none z-20">
            <div className="pointer-events-auto rounded-xl bg-[#090B10]/95 border border-[#D4AF37]/35 px-3 py-2 text-[11px] text-[#D5D3CB] shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'overview', label: 'Vista Generale' },
                      { id: 'investment', label: 'Investment' },
                      { id: 'social', label: 'Social Studio' },
                      { id: 'follow', label: 'Segui Bot' },
                    ] as Array<{ id: HqCameraPreset; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPreset(p.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                        cameraPreset === p.id
                          ? 'gold-metallic-btn'
                          : 'bg-[#050507] border border-[#D4AF37]/25 text-[#C5C3BC] hover:text-white'
                      }`}
                    >
                      {p.id === 'follow' && <Crosshair className="h-3 w-3" aria-hidden="true" />}
                      {p.id === 'overview' && <Compass className="h-3 w-3" aria-hidden="true" />}
                      <span>{p.label}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => selectPreset(initialPreset === 'follow' ? 'overview' : initialPreset)}
                    className="px-2 py-1 rounded-lg bg-[#050507] border border-white/15 text-[#9C9A94] hover:text-[#F5D77F] inline-flex items-center gap-1"
                    title="Ripristina Camera"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="px-2 py-1 rounded-lg text-[#D4AF37] hover:text-[#F5D77F] inline-flex items-center gap-1 font-mono"
                >
                  <span>{dockOpen ? 'Chiudi Info' : 'Dettagli'}</span>
                  {dockOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {dockOpen && (
                <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#9C9A94]">
                  <span className="truncate max-w-[420px]">{activeEventBanner}</span>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono">
                    <button
                      type="button"
                      onClick={() => {
                        eventTriggerRef.current.pendingMode = 'INVESTMENT';
                      }}
                      className="text-[#F5D77F] hover:text-white underline underline-offset-2 whitespace-nowrap"
                    >
                      Riunione Investment
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        eventTriggerRef.current.pendingMode = 'SOCIAL';
                      }}
                      className="text-[#F5D77F] hover:text-white underline underline-offset-2 whitespace-nowrap"
                    >
                      Riunione Social
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        eventTriggerRef.current.pendingMode = 'BRIDGE';
                      }}
                      className="text-[#6EE7B7] hover:text-white underline underline-offset-2 whitespace-nowrap"
                    >
                      Ponte Live
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Accessible 2D Two-Wing Architectural Plan Fallback */
        <div className="p-4 space-y-4 bg-[#050507]">
          <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
            <div className="lg:col-span-5 rounded-xl bg-[#090B10] border border-[#D4AF37]/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#F5D77F]">
                <span>ALA INVESTMENT (12 UFFICI)</span>
                <button
                  type="button"
                  onClick={() => onSelectCoordinator?.('investment')}
                  className="text-[11px] font-mono text-[#D4AF37] underline"
                >
                  Tavolo Riunioni
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {INVESTMENT_STATIONS.map((s) => {
                  const vote = invVotesMap.get(s.id as SquadAgentRole);
                  const isSel = selectedAgentId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        onSelectAgent?.({ wing: 'investment', role: s.id })
                      }
                      className={`p-2 rounded-lg border text-left text-[11px] transition-colors ${
                        vote?.vetoTriggered
                          ? 'bg-[#2A0B0D] border-[#EF4444]/70 text-[#FCA5A5]'
                          : 'bg-[#050507] border-[#D4AF37]/20 text-[#F8F6F0] hover:border-[#D4AF37]/60'
                      } ${isSel ? 'ring-2 ring-[#F5D77F]' : ''}`}
                    >
                      <div className="font-bold truncate flex items-center justify-between">
                        <span>{s.label}</span>
                        {s.isVetoRole && (
                          <ShieldAlert className="h-3 w-3 text-[#D4AF37] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-[#9C9A94] mt-0.5">
                        {vote
                          ? `${vote.stance} ${vote.confidencePct}%`
                          : s.code}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-1 rounded-xl bg-[#0D0F15] border border-[#D4AF37]/40 p-2 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] font-mono text-[#F5D77F] font-bold">
                PONTE VETRO
              </span>
              <span className="text-[10px] text-[#9C9A94] mt-1">
                Sync Eventi Reali
              </span>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#090B10] border border-[#D4AF37]/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#F5D77F]">
                <span>ALA SOCIAL STUDIO (9 UFFICI)</span>
                <button
                  type="button"
                  onClick={() => onSelectCoordinator?.('social')}
                  className="text-[11px] font-mono text-[#D4AF37] underline"
                >
                  Tavolo 12:30 CET
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SOCIAL_STATIONS.map((s) => {
                  const meta = SOCIAL_SQUAD_AGENTS[s.id as SocialAgentRole];
                  const isSel = selectedAgentId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        onSelectAgent?.({ wing: 'social', role: s.id })
                      }
                      className={`p-2 rounded-lg border text-left text-[11px] bg-[#050507] border-[#D4AF37]/20 text-[#F8F6F0] hover:border-[#D4AF37]/60 transition-colors ${
                        isSel ? 'ring-2 ring-[#F5D77F]' : ''
                      }`}
                    >
                      <div className="font-bold truncate">{s.label}</div>
                      <div className="text-[10px] text-[#9C9A94] truncate mt-0.5">
                        {meta?.roleTitle ?? s.code}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
