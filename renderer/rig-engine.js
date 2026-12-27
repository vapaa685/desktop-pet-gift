(() => {
  const canvas = document.querySelector('#pet');
  const THREE = window.THREE;
  const state = { dragTilt: 0, dragging: false };
  let engine = null;
  let character = 'bear';
  let queuedAction = null;
  const api = {
    canvas, ctx: null, state,
    loadCharacter(id) { character = id || 'bear'; engine?.loadCharacter(character); },
    start() { engine?.start(); }, stop() { engine?.stop(); },
    act(name) { queuedAction = name; engine?.act(name); },
    gaze(x, y) { engine?.gaze(x, y); },
    drag(value) { state.dragging = value; engine?.drag(value); },
    velocity(value) { engine?.velocity(value); },
    hitTest(x, y) {
      const r = canvas.getBoundingClientRect();
      const nx = ((x - r.left) / r.width - .5) * 2;
      const ny = ((y - r.top) / r.height - .52) * 2;
      return nx * nx * .9 + ny * ny < 1.15;
    }
  };
  window.rigEngine = api;

  function startFallback() {
    const script = document.createElement('script');
    script.src = 'rig-engine-2d.js';
    script.onload = () => { api.loadCharacter(character); if (queuedAction) api.act(queuedAction); };
    document.head.appendChild(script);
  }

  try {
    if (!THREE) throw new Error('Three.js bundle did not load');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(1024, 1024, false);
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(27, 1, .1, 50);
    camera.position.set(0, .65, 7.3); camera.lookAt(0, .1, 0);
    scene.add(new THREE.HemisphereLight(0xfff3e9, 0x725c67, 2.1));
    const key = new THREE.DirectionalLight(0xfff7ed, 3); key.position.set(-3, 4, 5); scene.add(key);
    const rim = new THREE.PointLight(0xffb69f, 1.8, 9); rim.position.set(3, 2, 3); scene.add(rim);
    const material = (color, roughness = .88, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
    const fur = material(0xe6e1d9), muzzle = material(0xf5eadc), belly = material(0xfff9ef), innerEar = material(0xe99a9b), dark = material(0x392b34, .5), gold = material(0xf2b342, .32, .35), white = material(0xfff6ec, .45);
    const geo = {
      ball: new THREE.SphereGeometry(1, 12, 8),
      arm: new THREE.CylinderGeometry(.22, .29, .78, 9, 2),
      bell: new THREE.CylinderGeometry(.17, .25, .29, 10, 2)
    };
    const bone = name => { const b = new THREE.Bone(); b.name = name; return b; };
    const mesh = (parent, geometry, mat, pos, scale = [1, 1, 1], rot = [0, 0, 0]) => {
      const m = new THREE.Mesh(geometry, mat); m.position.set(...pos); m.scale.set(...scale); m.rotation.set(...rot); parent.add(m); return m;
    };
    const root = bone('Root'), torso = bone('Torso'), neck = bone('Neck'), head = bone('Head'), gaze = bone('Gaze');
    const earL = bone('EarLeft'), earR = bone('EarRight'), armL = bone('ArmLeft'), foreL = bone('ForearmLeft'), armR = bone('ArmRight'), foreR = bone('ForearmRight');
    const legL = bone('LegLeft'), legR = bone('LegRight'), bell = bone('Bell'), tail = bone('Tail');
    root.position.y = -.2; root.add(torso); torso.position.y = .12;
    neck.position.y = .65; torso.add(neck); head.position.y = .28; neck.add(head); head.add(gaze);
    earL.position.set(-.53, .39, 0); earR.position.set(.53, .39, 0); head.add(earL, earR);
    armL.position.set(-.83, .42, 0); armR.position.set(.83, .42, 0); torso.add(armL, armR);
    foreL.position.y = -.56; foreR.position.y = -.56; armL.add(foreL); armR.add(foreR);
    legL.position.set(-.43, -.76, 0); legR.position.set(.43, -.76, 0); torso.add(legL, legR);
    bell.position.set(0, .04, .68); torso.add(bell); tail.position.set(0, -.25, -.53); torso.add(tail);
    mesh(torso, geo.ball, fur, [0, -.16, 0], [1, 1.28, .78]);
    mesh(torso, geo.ball, belly, [0, -.28, .61], [.72, .76, .24]);
    mesh(head, geo.ball, fur, [0, 0, 0], [.82, .78, .72]);
    mesh(head, geo.ball, muzzle, [0, -.16, .62], [.45, .34, .25]);
    mesh(head, geo.ball, dark, [0, -.08, .85], [.115, .085, .09]);
    const eyeL = mesh(head, geo.ball, dark, [-.29, .16, .64], [.09, .12, .08]);
    const eyeR = mesh(head, geo.ball, dark, [.29, .16, .64], [.09, .12, .08]);
    mesh(head, geo.ball, white, [-.31, .2, .71], [.035, .045, .025], [0, 0, -.2]); mesh(head, geo.ball, white, [.27, .2, .71], [.035, .045, .025]);
    for (const ear of [earL, earR]) { mesh(ear, geo.ball, fur, [0, 0, 0], [.31, .34, .21]); mesh(ear, geo.ball, innerEar, [0, 0, .16], [.17, .2, .09]); }
    mesh(armL, geo.arm, fur, [0, -.36, 0], [1, 1, 1], [0, 0, .16]); mesh(foreL, geo.ball, muzzle, [0, -.14, .07], [.25, .24, .22]);
    mesh(armR, geo.arm, fur, [0, -.36, 0], [1, 1, 1], [0, 0, -.16]); mesh(foreR, geo.ball, muzzle, [0, -.14, .07], [.25, .24, .22]);
    mesh(legL, geo.ball, fur, [0, -.08, .06], [.34, .4, .34]); mesh(legR, geo.ball, fur, [0, -.08, .06], [.34, .4, .34]);
    mesh(bell, geo.bell, gold, [0, -.03, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); mesh(bell, geo.ball, dark, [0, -.2, .01], [.06, .07, .06]);
    mesh(tail, geo.ball, muzzle, [0, 0, 0], [.24, .24, .2]);
    const rig = new THREE.Group(); rig.name = 'LowPolyBearRig'; rig.add(root); scene.add(rig);
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    api.hitTest = (x, y) => {
      const r = canvas.getBoundingClientRect();
      pointer.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(rig, true).length > 0;
    };
    const skeleton = new THREE.Skeleton([root, torso, neck, head, gaze, earL, earR, armL, foreL, armR, foreR, legL, legR, bell, tail]);
    rig.userData.skeleton = skeleton;
    const mixer = new THREE.AnimationMixer(rig);
    const track = (path, values, length) => new THREE.NumberKeyframeTrack(path, values.map((_, i) => i * length / (values.length - 1)), values);
    const action = (name, length, tracks) => mixer.clipAction(new THREE.AnimationClip(name, length, tracks));
    const actions = {
      idle: action('Idle', 2.4, [track('Torso.scale[y]', [1, 1.025, 1], 2.4), track('EarLeft.rotation[z]', [0, -.045, 0], 2.4), track('EarRight.rotation[z]', [0, .045, 0], 2.4)]),
      wave: action('Wave', 1.6, [track('ArmRight.rotation[z]', [-.12, -1.05, -.75, -.12], 1.6), track('ForearmRight.rotation[z]', [0, .55, -.38, 0], 1.6), track('Torso.rotation[z]', [0, -.06, .04, 0], 1.6)]),
      happy: action('Happy', 1.4, [track('Root.position[y]', [-.2, .02, -.2, .02, -.2], 1.4), track('ArmLeft.rotation[z]', [.12, .55, .12], 1.4), track('ArmRight.rotation[z]', [-.12, -.55, -.12], 1.4)]),
      dance: action('Dance', 2.2, [track('Torso.rotation[z]', [0, -.2, .2, -.2, 0], 2.2), track('ArmLeft.rotation[z]', [.12, .85, .18, .85, .12], 2.2), track('ArmRight.rotation[z]', [-.12, -.85, -.18, -.85, -.12], 2.2), track('Root.position[y]', [-.2, -.02, -.2, -.02, -.2], 2.2)]),
      hug: action('Hug', 1.6, [track('ArmLeft.rotation[z]', [.12, 1.05, .9, .12], 1.6), track('ArmRight.rotation[z]', [-.12, -1.05, -.9, -.12], 1.6)]),
      spin: action('Spin', 1.8, [track('Root.rotation[y]', [0, Math.PI, Math.PI * 2], 1.8), track('Root.position[y]', [-.2, -.04, -.2], 1.8)]),
      jump: action('Jump', 1.1, [track('Root.position[y]', [-.2, .3, -.2], 1.1), track('LegLeft.rotation[z]', [0, -.24, 0], 1.1), track('LegRight.rotation[z]', [0, .24, 0], 1.1)]),
      sleep: action('Sleep', 2.5, [track('Head.rotation[z]', [0, -.08, 0], 2.5), track('ArmLeft.rotation[z]', [.12, .48, .42], 2.5), track('ArmRight.rotation[z]', [-.12, -.48, -.42], 2.5), track('Torso.scale[y]', [1, 1.02, 1], 2.5)])
    };
    let current = 'idle', running = true, last = performance.now(), gazeTarget = { x: 0, y: 0 }, gazeNow = { x: 0, y: 0 }, velocity = 0;
    let nextBlink = performance.now() + 1800 + Math.random() * 3000, blinkUntil = 0;
    let finishListener = null;
    function play(name) {
      if (finishListener) { mixer.removeEventListener('finished', finishListener); finishListener = null; }
      const next = actions[name] ? name : 'idle';
      Object.values(actions).forEach(a => { if (a.isRunning()) a.stop(); });
      const a = actions[next], loops = next === 'idle' || next === 'sleep'; current = next; a.reset(); a.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1); a.clampWhenFinished = !loops; a.fadeIn(.12).play();
      if (!loops) { finishListener = e => { if (e.action === a && current === next) play('idle'); }; mixer.addEventListener('finished', finishListener); }
    }
    play('idle');
    function draw(now) {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, .05); last = now;
      gazeNow.x += (gazeTarget.x - gazeNow.x) * .12; gazeNow.y += (gazeTarget.y - gazeNow.y) * .12;
      head.rotation.y = gazeNow.x * .2; head.rotation.x = gazeNow.y * .14;
      if (now >= nextBlink && current !== 'sleep' && !blinkUntil) { blinkUntil = now + 125; nextBlink = now + 1800 + Math.random() * 3600; }
      const closed = current === 'sleep' || (blinkUntil && now < blinkUntil);
      if (blinkUntil && now >= blinkUntil) blinkUntil = 0;
      eyeL.scale.y = eyeR.scale.y = closed ? .012 : .12;
      if (state.dragging) root.rotation.z += (state.dragTilt * Math.PI / 180 - root.rotation.z) * .18;
      else root.rotation.z += (gazeNow.x * .035 - root.rotation.z) * .08;
      bell.rotation.z += (Math.sin(now / 180) * .08 + velocity * .02 - bell.rotation.z) * .08; velocity *= .9;
      mixer.update(dt); renderer.render(scene, camera); requestAnimationFrame(draw);
    }
    engine = { loadCharacter() {}, start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(draw); } }, stop() { running = false; }, act: play, gaze(x, y) { gazeTarget = { x, y }; }, drag(v) { state.dragging = v; }, velocity(v) { velocity = v; } };
    if (queuedAction) api.act(queuedAction); requestAnimationFrame(draw);
  } catch (error) { console.warn('3D unavailable, using 2D fallback', error); startFallback(); }
})();
