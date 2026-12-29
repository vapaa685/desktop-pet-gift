(() => {
  const canvas = document.querySelector('#pet');
  const ctx = canvas.getContext('2d');
  const S = { rig: null, images: {}, character: 'bear', mode: 'idle', gaze: { x: 0, y: 0 }, smooth: { x: 0, y: 0 }, actionStart: 0, actionUntil: 0, blinkUntil: 0, nextBlink: 0, dragging: false, dragTilt: 0, velocity: 0, bellAngle: 0, bellVelocity: 0, frame: 0, timer: 0, running: false };
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  async function loadCharacter(id) {
    S.character = id || 'bear'; S.images = {};
    try {
      const response = await fetch(`../assets/${S.character}/rig.json`);
      if (!response.ok) throw new Error('rig.json not found');
      S.rig = await response.json();
      const files = [...Object.values(S.rig.parts).map(p => p.file), ...Object.values(S.rig.fullFallback || {})];
      [...new Set(files)].forEach(file => { const image = new Image(); image.src = `../assets/${S.character}/${file}`; S.images[file] = image; });
      S.nextBlink = performance.now() + rand(...S.rig.animationPresets.idle.blinkIntervalMs); start();
    } catch (error) { console.error('角色素材加载失败', error); }
  }
  function part(name, rotation = 0) {
    const p = S.rig.parts[name], image = p && S.images[p.file]; if (!p || !image?.complete || !image.naturalWidth) return;
    const [x, y] = p.pivotCanvas; ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.translate(-x, -y); ctx.drawImage(image, p.x, p.y, p.width, p.height); ctx.restore();
  }
  function pupil(eye) {
    const p = S.rig.parts[eye.pupilPart], image = p && S.images[p.file]; if (!p || !image?.complete || !image.naturalWidth) return;
    const [x, y] = eye.socketCenterCanvas, [rx, ry] = eye.socketRadii; ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, eye.socketAngleDeg * Math.PI / 180, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(image, p.x + S.smooth.x, p.y + S.smooth.y, p.width, p.height); ctx.restore();
  }
  function head(expression, now, tilt) {
    const h = S.rig.hierarchy.head_group, [x, y] = h.pivotCanvas; ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.translate(-x, -y);
    part('ear_left', -tilt * .6 + Math.sin(now / 420) * .025); part('ear_right', tilt * .6 - Math.sin(now / 420) * .025);
    if (expression === 'open' && S.rig.eyeTracking.enabled) { part('head_open_sclera'); pupil(S.rig.eyeTracking.left); pupil(S.rig.eyeTracking.right); part('head_open_frame'); }
    else part(expression === 'closed' ? 'head_closed' : 'head_happy'); ctx.restore();
  }
  function poseFor(mode, t) {
    const wave = Math.sin(t * Math.PI * 5), slow = Math.sin(t * Math.PI * 2);
    const pose = { bounce: 0, sway: 0, spin: 0, scale: 1, paw: 0, tilt: 0, happy: false };
    if (mode === 'wave') { pose.paw = .28 + .18 * wave; pose.tilt = .04 * slow; pose.happy = true; }
    if (mode === 'happy') { pose.bounce = Math.abs(Math.sin(t * Math.PI * 4)) * 18; pose.paw = .18 * wave; pose.happy = true; }
    if (mode === 'dance') { pose.bounce = Math.abs(Math.sin(t * Math.PI * 6)) * 14; pose.sway = Math.sin(t * Math.PI * 4) * .12; pose.paw = .22 * wave; pose.happy = true; }
    if (mode === 'hug') { pose.paw = -.42; pose.tilt = .05 * slow; pose.happy = true; }
    if (mode === 'spin') { pose.spin = Math.sin(t * Math.PI * 2) * .12; pose.sway = Math.sin(t * Math.PI * 2) * .18; pose.happy = true; }
    if (mode === 'jump') { pose.bounce = Math.abs(Math.sin(t * Math.PI * 2)) * 32; pose.scale = 1 + Math.sin(t * Math.PI) * .05; pose.happy = true; }
    return pose;
  }
  function draw(now) {
    if (!S.running || !S.rig) return;
    const idle = S.rig.animationPresets.idle, isAction = S.mode !== 'idle' && S.mode !== 'sleep';
    const duration = Math.max(1, S.actionUntil - S.actionStart), t = isAction ? clamp((now - S.actionStart) / duration, 0, 1) : 0;
    const pose = isAction ? poseFor(S.mode, t) : { bounce: 0, sway: 0, spin: 0, scale: 1, paw: 0, tilt: 0, happy: false };
    if (S.actionUntil && now >= S.actionUntil) { S.mode = 'idle'; S.actionUntil = 0; }
    if (now > S.nextBlink && S.mode === 'idle' && !S.blinkUntil) { S.blinkUntil = now + idle.blinkDurationMs; S.nextBlink = now + rand(...idle.blinkIntervalMs); }
    if (S.blinkUntil && now >= S.blinkUntil) S.blinkUntil = 0;
    S.smooth.x = lerp(S.smooth.x, S.mode === 'sleep' ? 0 : S.gaze.x, S.rig.gazeParallax.smoothingLerp);
    S.smooth.y = lerp(S.smooth.y, S.mode === 'sleep' ? 0 : S.gaze.y, S.rig.gazeParallax.smoothingLerp);
    const breath = Math.sin(now * Math.PI * 2 / (S.mode === 'sleep' ? 4200 : idle.breathPeriodMs)) * (S.mode === 'sleep' ? .025 : idle.breathScaleY);
    S.dragTilt = lerp(S.dragTilt, S.dragging ? clamp(S.velocity * .8, -12, 12) : 0, S.dragging ? .22 : .12);
    S.velocity *= S.dragging ? .86 : .78;
    ctx.clearRect(0, 0, 1024, 1024); ctx.save();
    ctx.translate(S.smooth.x * S.rig.gazeParallax.headTranslatePx[0] / 6.5, S.smooth.y * S.rig.gazeParallax.headTranslatePx[1] / 4.5 - pose.bounce);
    ctx.translate(515, 600); ctx.rotate(pose.spin + pose.sway + S.dragTilt * Math.PI / 180); ctx.scale(pose.scale, pose.scale + breath); ctx.translate(-515, -600);
    const [bx, by] = S.rig.parts.body.pivotCanvas; ctx.save(); ctx.translate(bx, by); ctx.rotate(S.dragTilt * Math.PI / 180 + pose.tilt); ctx.translate(-bx, -by);
    const paw = pose.paw || Math.sin(now * idle.pawSpeedHz * Math.PI / 500) * idle.pawWaveDeg * Math.PI / 180;
    part('paw_wave', paw); part('body');
    const targetBell = (isAction ? Math.sin(now / 90) * 10 : Math.sin(now / 320) * idle.bellSwingDeg) + S.velocity * .04;
    S.bellVelocity += (targetBell - S.bellAngle) * .14 - S.bellVelocity * .13; S.bellAngle += S.bellVelocity; part('bell', S.bellAngle * Math.PI / 180);
    const expression = S.mode === 'sleep' || S.blinkUntil ? 'closed' : (pose.happy ? 'happy' : 'open');
    const tilt = (S.smooth.x / 6.5) * idle.headTiltDeg * Math.PI / 180 + Math.sin(now / 1100) * idle.headTiltDeg * .35 * Math.PI / 180;
    head(expression, now, tilt); ctx.restore(); ctx.restore(); S.frame = requestAnimationFrame(draw);
  }
  function start() { if (!S.running) { S.running = true; S.frame = requestAnimationFrame(draw); } }
  function stop() { S.running = false; cancelAnimationFrame(S.frame); clearTimeout(S.timer); }
  window.rigEngine = {
    loadCharacter, start, stop,
    act(mode) { const valid = ['wave', 'happy', 'dance', 'hug', 'spin', 'jump', 'sleep']; S.mode = valid.includes(mode) ? mode : 'idle'; S.actionStart = performance.now(); S.actionUntil = S.mode === 'sleep' ? 0 : S.actionStart + 2200; S.blinkUntil = 0; start(); },
    gaze(nx, ny) { S.gaze = { x: nx * (S.rig?.eyeTracking?.maxOffsetPx[0] || 6.5), y: ny * (S.rig?.eyeTracking?.maxOffsetPx[1] || 4.5) }; },
    drag(value) { S.dragging = !!value; if (!value) S.velocity = 0; },
    velocity(value) { if (Number.isFinite(value)) S.velocity = clamp(value, -18, 18); },
    hitTest(x, y) { const r = canvas.getBoundingClientRect(), nx = ((x - r.left) / r.width - .5) * 2, ny = ((y - r.top) / r.height - .52) * 2; return nx * nx * .9 + ny * ny < 1.15; },
    get canvas() { return canvas; }, get ctx() { return ctx; }, get state() { return S; }
  };
})();
