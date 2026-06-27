function clamp(value, min, max, fallback = min) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function drawCover(ctx, source, alpha = 1, transform = null, filter = 'none') {
  if (!source) return;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const sourceWidth = source.videoWidth || source.naturalWidth || width;
  const sourceHeight = source.videoHeight || source.naturalHeight || height;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = filter;
  if (transform) {
    ctx.translate(width / 2, height / 2);
    if (transform.rotate) ctx.rotate(transform.rotate);
    ctx.scale(transform.scaleX || 1, transform.scaleY || 1);
    ctx.translate((transform.translateX || 0) * width, (transform.translateY || 0) * height);
    ctx.drawImage(source, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  } else {
    ctx.drawImage(source, x, y, drawWidth, drawHeight);
  }
  ctx.restore();
}

function drawWipe(ctx, source, progress, direction = 'left') {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const reveal = direction === 'right' ? 1 - progress : progress;
  ctx.save();
  if (direction === 'up' || direction === 'down') {
    const clipHeight = height * reveal;
    ctx.beginPath();
    ctx.rect(0, direction === 'up' ? height - clipHeight : 0, width, clipHeight);
  } else {
    const clipWidth = width * reveal;
    ctx.beginPath();
    ctx.rect(direction === 'right' ? width - clipWidth : 0, 0, clipWidth, height);
  }
  ctx.clip();
  drawCover(ctx, source, 1);
  ctx.restore();
}

function overlayGradient(ctx, colors = ['rgba(255,140,50,0.6)', 'rgba(255,250,200,0)', 'rgba(255,90,20,0.5)'], progress = 0.5) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const gradient = ctx.createLinearGradient(width * (0.2 + progress * 0.5), 0, width * (0.8 - progress * 0.3), height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.5, colors[1]);
  gradient.addColorStop(1, colors[2]);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawGlitch(ctx, sourceA, sourceB, progress) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  drawCover(ctx, sourceA, 1 - progress);
  drawCover(ctx, sourceB, progress);
  const slices = 8;
  for (let index = 0; index < slices; index += 1) {
    const y = (height / slices) * index;
    const sliceHeight = height / slices;
    const offset = ((index % 2 === 0 ? -1 : 1) * progress * 36);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, width, sliceHeight);
    ctx.clip();
    ctx.globalAlpha = 0.22 + (progress * 0.4);
    ctx.drawImage(sourceB, offset, 0, width, height);
    ctx.restore();
  }
}

function drawMorph(ctx, sourceA, sourceB, progress, blur = 0.18, zoom = 0.08) {
  const blurAmount = `${Math.round((blur + progress * blur) * 24)}px`;
  drawCover(ctx, sourceA, 1 - progress, {
    scaleX: 1 + (progress * zoom),
    scaleY: 1 + (progress * zoom),
  }, blurAmount);
  drawCover(ctx, sourceB, progress, {
    scaleX: 1 + ((1 - progress) * zoom),
    scaleY: 1 + ((1 - progress) * zoom),
  }, blurAmount);
}

export function createTimelineTransitionRenderer(canvas, {
  fromSource,
  toSource,
  transition,
  getProgress,
}) {
  if (!canvas || !fromSource || !transition || typeof getProgress !== 'function') return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let frameHandle = 0;
  let disposed = false;

  const render = () => {
    if (disposed) return;
    const progress = clamp(getProgress(), 0, 1, 0);
    const width = canvas.clientWidth || fromSource.videoWidth || fromSource.naturalWidth || 1;
    const height = canvas.clientHeight || fromSource.videoHeight || fromSource.naturalHeight || 1;
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    const name = transition.name || 'Cross Dissolve';
    const params = transition.params || {};

    if (name === 'Cross Dissolve' || name === 'Fade') {
      drawCover(ctx, fromSource, 1 - progress);
      if (toSource) drawCover(ctx, toSource, progress);
    } else if (name === 'Dip To Black' || name === 'Dip To White') {
      const dipColor = params.color || (name === 'Dip To White' ? '#ffffff' : '#000000');
      if (progress < 0.5) {
        drawCover(ctx, fromSource, 1 - (progress * 2));
      } else if (toSource) {
        drawCover(ctx, toSource, (progress - 0.5) * 2);
      }
      ctx.save();
      ctx.globalAlpha = progress < 0.5 ? progress * 2 : (1 - progress) * 2;
      ctx.fillStyle = dipColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (name === 'Slide') {
      const direction = params.direction === 'right' ? -1 : 1;
      drawCover(ctx, fromSource, 1, { translateX: -progress * direction, scaleX: 1, scaleY: 1 });
      if (toSource) drawCover(ctx, toSource, 1, { translateX: (1 - progress) * direction, scaleX: 1, scaleY: 1 });
    } else if (name === 'Push') {
      const direction = params.direction === 'right' ? -1 : 1;
      drawCover(ctx, fromSource, 1, { translateX: -progress * direction, scaleX: 1, scaleY: 1 });
      if (toSource) drawCover(ctx, toSource, 1, { translateX: (1 - progress) * direction, scaleX: 1, scaleY: 1 });
    } else if (name === 'Zoom') {
      const amount = clamp(params.amount, 0, 0.4, 0.22);
      drawCover(ctx, fromSource, 1 - progress, { scaleX: 1 + (progress * amount), scaleY: 1 + (progress * amount) });
      if (toSource) drawCover(ctx, toSource, progress, { scaleX: 1 + ((1 - progress) * amount), scaleY: 1 + ((1 - progress) * amount) });
    } else if (name === 'Spin') {
      const angle = clamp(params.angle, -360, 360, 90) * (Math.PI / 180);
      drawCover(ctx, fromSource, 1 - progress, { rotate: progress * angle, scaleX: 1, scaleY: 1 });
      if (toSource) drawCover(ctx, toSource, progress, { rotate: (progress - 1) * angle, scaleX: 1, scaleY: 1 });
    } else if (name === 'Wipe') {
      drawCover(ctx, fromSource, 1);
      if (toSource) drawWipe(ctx, toSource, progress, params.direction || 'left');
    } else if (name === 'Film Burn') {
      drawCover(ctx, fromSource, 1 - progress);
      if (toSource) drawCover(ctx, toSource, progress);
      overlayGradient(ctx, ['rgba(255,180,60,0.85)', 'rgba(255,255,230,0.12)', 'rgba(160,40,0,0.75)'], progress);
    } else if (name === 'Light Leak') {
      drawCover(ctx, fromSource, 1 - progress * 0.7);
      if (toSource) drawCover(ctx, toSource, progress);
      overlayGradient(ctx, ['rgba(255,110,90,0.52)', 'rgba(255,240,210,0.08)', 'rgba(255,210,120,0.5)'], progress);
    } else if (name === 'Glitch') {
      if (toSource) drawGlitch(ctx, fromSource, toSource, progress);
      else drawCover(ctx, fromSource, 1);
    } else if (name === 'Whip Pan') {
      const direction = params.direction === 'right' ? -1 : 1;
      const blur = clamp(params.blur, 0, 1, 0.85);
      drawCover(ctx, fromSource, 1 - progress, { translateX: -progress * 1.4 * direction }, `blur(${Math.round(blur * 28)}px)`);
      if (toSource) drawCover(ctx, toSource, progress, { translateX: (1 - progress) * 1.4 * direction }, `blur(${Math.round(blur * 24)}px)`);
    } else if (name === 'Morph') {
      if (toSource) drawMorph(ctx, fromSource, toSource, progress, params.blur, params.zoom);
      else drawCover(ctx, fromSource, 1);
    } else if (name === 'Smooth Zoom') {
      const amount = clamp(params.amount, 0, 0.4, 0.16);
      const blur = clamp(params.blur, 0, 0.3, 0.1);
      drawCover(ctx, fromSource, 1 - progress, { scaleX: 1 + (progress * amount), scaleY: 1 + (progress * amount) }, `blur(${Math.round(blur * 28)}px)`);
      if (toSource) drawCover(ctx, toSource, progress, { scaleX: 1 + ((1 - progress) * amount), scaleY: 1 + ((1 - progress) * amount) }, `blur(${Math.round(blur * 18)}px)`);
    } else {
      drawCover(ctx, fromSource, 1 - progress);
      if (toSource) drawCover(ctx, toSource, progress);
    }

    frameHandle = window.requestAnimationFrame(render);
  };

  frameHandle = window.requestAnimationFrame(render);

  return {
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(frameHandle);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
