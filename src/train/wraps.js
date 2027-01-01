import { canvasTex } from '../core/util.js';

export const WRAPS = [
  { id: 'none', name: 'Classic Purple & Mango (Standard)', bg: null },
  { id: 'ube', name: 'Ube Heritage Commemorative', bg: '#4C1D95' },
  { id: 'katipunan', name: 'Katipunan Academic Express', bg: '#1E3A8A' },
  { id: 'marikina', name: 'Marikina Valley Green', bg: '#065F46' },
  { id: 'fiesta', name: 'Mabuhay East–West Fiesta', bg: '#B45309' },
];

export function makeWrapTexture(id) {
  if (!id || id === 'none') return null;
  return canvasTex(1024, 256, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, w, h);
    if (id === 'ube') {
      grad.addColorStop(0, '#3B0764');
      grad.addColorStop(0.5, '#6D28D9');
      grad.addColorStop(1, '#F5B800');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      for (let x = -40; x < w + 80; x += 90) {
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + 55, 0);
        c.lineTo(x + 85, 0);
        c.lineTo(x + 30, h);
        c.fill();
      }
      c.fillStyle = '#FFFFFF';
      c.font = 'bold 48px Inter, sans-serif';
      c.fillText('LRT-2 · PURPLE LINE', 48, 178);
      c.font = 'bold 20px Inter, sans-serif';
      c.fillStyle = '#FDE68A';
      c.fillText('RECTO  ↔  ANTIPOLO  ·  2003–2026', 50, 212);
    } else if (id === 'katipunan') {
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.55, '#1D4ED8');
      grad.addColorStop(1, '#7C3AED');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#38BDF8';
      c.fillRect(0, h - 42, w, 12);
      c.fillStyle = '#FFFFFF';
      c.font = 'bold 44px Inter, sans-serif';
      c.fillText('UNIVERSITY BELT → KATIPUNAN', 44, 172);
      c.font = 'bold 20px Inter, sans-serif';
      c.fillStyle = '#BAE6FD';
      c.fillText('CEU · SAN BEDA · UE · PUP · ATENEO · UP · MIRIAM', 46, 206);
    } else if (id === 'marikina') {
      grad.addColorStop(0, '#064E3B');
      grad.addColorStop(0.55, '#059669');
      grad.addColorStop(1, '#F59E0B');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.beginPath();
      c.moveTo(0, h);
      c.quadraticCurveTo(280, 90, 560, 170);
      c.quadraticCurveTo(800, 230, w, 60);
      c.lineTo(w, h);
      c.fill();
      c.fillStyle = '#FFFFFF';
      c.font = 'bold 46px Inter, sans-serif';
      c.fillText('MARIKINA & SIERRA MADRE', 44, 176);
      c.font = 'bold 20px Inter, sans-serif';
      c.fillStyle = '#FEF3C7';
      c.fillText('EAST EXTENSION · ANTIPOLO CITY', 46, 210);
    } else {
      grad.addColorStop(0, '#7C2D12');
      grad.addColorStop(0.5, '#D97706');
      grad.addColorStop(1, '#5B21B6');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#FDE68A';
      for (let x = 0; x < w; x += 64) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 32, 48);
        c.lineTo(x + 64, 0);
        c.fill();
      }
      c.fillStyle = '#FFFFFF';
      c.font = 'bold 48px Inter, sans-serif';
      c.fillText('MABUHAY METRO MANILA', 44, 178);
      c.font = 'bold 20px Inter, sans-serif';
      c.fillStyle = '#FDE68A';
      c.fillText('FAST · SAFE · RELIABLE MEGATREN', 46, 212);
    }
  });
}
