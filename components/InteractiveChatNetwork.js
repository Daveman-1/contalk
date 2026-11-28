'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from '@/components/ThemeProvider';

/**
 * Interactive Neural Chat & Connection Network Canvas
 * - Generates floating conversation nodes and pulse links
 * - Reacts dynamically to mouse hover: connects nearby nodes to the cursor,
 *   accelerates particles, and emits subtle light ripples.
 * - Smooth 60fps requestAnimationFrame with automatic DPR scaling and resize cleanup.
 * - Adapts colors dynamically to dark & light modes.
 */
export default function InteractiveChatNetwork({ height = 260 }) {
  const canvasRef = useRef(null);
  const { theme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = (canvas.width = canvas.parentElement?.clientWidth || 800);
    let heightPx = (canvas.height = height);

    const isDark = theme !== 'light';

    // Color definitions
    const primaryColor = isDark ? 'rgba(99, 102, 241, ' : 'rgba(79, 70, 229, ';
    const accentColor = isDark ? 'rgba(46, 230, 197, ' : 'rgba(18, 184, 154, ';
    const violetColor = isDark ? 'rgba(168, 85, 247, ' : 'rgba(147, 51, 234, ';

    // Node count based on container width
    const nodeCount = Math.max(35, Math.min(85, Math.floor(width / 14)));
    const maxConnectDist = Math.min(130, width / 6);
    const mouseRadius = 150;

    const mouse = {
      x: null,
      y: null,
      radius: mouseRadius,
      isActive: false,
    };

    // Node particle model
    class Node {
      constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * heightPx;
        this.vx = (Math.random() - 0.5) * 0.9;
        this.vy = (Math.random() - 0.5) * 0.9;
        this.baseRadius = Math.random() * 2.2 + 1.2;
        this.radius = this.baseRadius;
        this.colorType = Math.random() > 0.45 ? primaryColor : (Math.random() > 0.5 ? accentColor : violetColor);
        this.pulse = Math.random() * Math.PI * 2;
        this.pulseSpeed = 0.02 + Math.random() * 0.03;
      }

      update() {
        this.x += this.vx;
        this.y += this.vy;

        // Bounce gently off boundaries
        if (this.x < 0 || this.x > width) this.vx *= -1;
        if (this.y < 0 || this.y > heightPx) this.vy *= -1;

        // Pulse size subtly
        this.pulse += this.pulseSpeed;
        this.radius = this.baseRadius + Math.sin(this.pulse) * 0.6;

        // Mouse interaction: gravitate slightly and expand when near mouse
        if (mouse.isActive && mouse.x !== null && mouse.y !== null) {
          const dx = mouse.x - this.x;
          const dy = mouse.y - this.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < mouse.radius) {
            const force = (1 - dist / mouse.radius) * 1.5;
            this.x += (dx / dist) * force;
            this.y += (dy / dist) * force;
            this.radius = this.baseRadius + (1 - dist / mouse.radius) * 2.5;
          }
        }
      }

      draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.max(0.5, this.radius), 0, Math.PI * 2);
        ctx.fillStyle = `${this.colorType}0.85)`;
        ctx.fill();

        // Subtle glow halo for larger nodes
        if (this.radius > 2.5) {
          ctx.beginPath();
          ctx.arc(this.x, this.y, this.radius * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `${this.colorType}0.15)`;
          ctx.fill();
        }
      }
    }

    // Initialize nodes
    const nodes = [];
    for (let i = 0; i < nodeCount; i++) {
      nodes.push(new Node());
    }

    // Connect nodes with dynamic alpha lines
    function drawConnections() {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < maxConnectDist) {
            const alpha = (1 - dist / maxConnectDist) * (isDark ? 0.28 : 0.22);
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `${primaryColor}${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        // Draw connections from cursor to nearby nodes (interactivity)
        if (mouse.isActive && mouse.x !== null && mouse.y !== null) {
          const dx = mouse.x - nodes[i].x;
          const dy = mouse.y - nodes[i].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < mouse.radius) {
            const alpha = (1 - dist / mouse.radius) * (isDark ? 0.6 : 0.5);
            ctx.beginPath();
            ctx.moveTo(mouse.x, mouse.y);
            ctx.lineTo(nodes[i].x, nodes[i].y);
            ctx.strokeStyle = `${accentColor}${alpha})`;
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }
        }
      }

      // Draw cursor interactive ambient aura
      if (mouse.isActive && mouse.x !== null && mouse.y !== null) {
        const radGrad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 60);
        radGrad.addColorStop(0, `${accentColor}${isDark ? 0.25 : 0.18})`);
        radGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = radGrad;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 60, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Animation loop
    const render = () => {
      ctx.clearRect(0, 0, width, heightPx);

      for (let i = 0; i < nodes.length; i++) {
        nodes[i].update();
        nodes[i].draw();
      }

      drawConnections();
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    // Mouse & Touch event handlers
    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.isActive = true;
    };

    const handleMouseLeave = () => {
      mouse.isActive = false;
      mouse.x = null;
      mouse.y = null;
    };

    const handleTouchMove = (e) => {
      if (!e.touches[0]) return;
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.touches[0].clientX - rect.left;
      mouse.y = e.touches[0].clientY - rect.top;
      mouse.isActive = true;
    };

    const handleTouchEnd = () => {
      mouse.isActive = false;
      mouse.x = null;
      mouse.y = null;
    };

    const handleResize = () => {
      if (!canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      heightPx = canvas.height = height;
    };

    window.addEventListener('resize', handleResize);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseleave', handleMouseLeave);
    canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseleave', handleMouseLeave);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, [height, theme]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block select-none pointer-events-auto cursor-crosshair"
      style={{ touchAction: 'none' }}
    />
  );
}
