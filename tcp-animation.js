// =========================================================
// TCP CONGESTION CONTROL — ANIMATION
// =========================================================
// Uses $anim() so it does not conflict with app.js
// =========================================================

const $anim = id => document.getElementById(`anim-${id}`);

const state = {
  running: false,
  loopActive: false,
  cwnd: 1,
  threshold: 8,
  rtt: 0,
  losses: 0,
  phase: 'Ready',
  points: [],
  packetNo: 1,
  pendingLossRemaining: 0,
  lossMode: 'duplicate',
  activeAnimations: new Set(),
  timerWaits: new Set(),
  runToken: 0,
  pendingLossIds: []
};

const graph = $anim('cwndGraph');
const ctx = graph.getContext('2d');

const BASE_PACKET_MS = 3600;

// =========================================================
// LOG + MESSAGE
// =========================================================

function log(t) {
  const li = document.createElement('li');
  li.textContent = `RTT ${state.rtt}: ${t}`;
  $anim('eventLog').prepend(li);
}

function message(t) {
  $anim('eventMessage').textContent = t;
  $anim('flowStatus').textContent = t;
}

// =========================================================
// UPDATE STATISTICS
// =========================================================

function updateStats() {
  $anim('cwndValue').textContent = Number(state.cwnd.toFixed(1));
  $anim('ssthreshValue').textContent = state.threshold;
  $anim('rttValue').textContent = state.rtt;
  $anim('lossValue').textContent = state.losses;
  $anim('phaseBadge').textContent = state.phase.toUpperCase();
}

// =========================================================
// GRAPH
// =========================================================

function addGraphPoint(eventLabel = '') {
  state.points.push({
    x: state.rtt,
    y: state.cwnd,
    event: eventLabel
  });

  drawGraph();
  updateStats();
}

function drawGraph() {
  const w = graph.clientWidth || 600;
  const h = 270;
  const dpr = window.devicePixelRatio || 1;

  graph.width = w * dpr;
  graph.height = h * dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const pad = {
    l: 42,
    r: 18,
    t: 22,
    b: 34
  };

  const maxPointX = Math.max(
    0,
    ...state.points.map(p => p.x)
  );

  const maxX = Math.max(4, maxPointX + 1);

  const maxY =
    Math.max(
      state.threshold + 2,
      8,
      ...state.points.map(p => p.y)
    ) + 2;

  const X = x =>
    pad.l +
    (x / maxX) *
      (w - pad.l - pad.r);

  const Y = y =>
    h -
    pad.b -
    (y / maxY) *
      (h - pad.t - pad.b);

  // Grid
  ctx.strokeStyle = '#29425d';
  ctx.lineWidth = 1;

  ctx.fillStyle = '#91a7c1';
  ctx.font = '11px Arial';

  for (let i = 0; i <= 4; i++) {
    const val = (i * maxY) / 4;

    ctx.beginPath();
    ctx.moveTo(pad.l, Y(val));
    ctx.lineTo(w - pad.r, Y(val));
    ctx.stroke();

    ctx.fillText(
      String(Math.round(val)),
      6,
      Y(val) + 3
    );
  }

  // X-axis numbers
  for (
    let i = 0;
    i <= Math.min(maxX, 10);
    i++
  ) {
    ctx.fillText(
      String(i),
      X(i) - 3,
      h - 12
    );
  }

  ctx.fillText(
    'RTT',
    w - 35,
    h - 3
  );

  // SSThresh line
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = '#ffb454';

  ctx.beginPath();
  ctx.moveTo(
    pad.l,
    Y(state.threshold)
  );

  ctx.lineTo(
    w - pad.r,
    Y(state.threshold)
  );

  ctx.stroke();

  ctx.setLineDash([]);

  // CWND line
  if (state.points.length) {
    ctx.strokeStyle = '#70b8ff';
    ctx.lineWidth = 2.7;

    ctx.beginPath();

    state.points.forEach((p, i) => {
      if (i) {
        ctx.lineTo(
          X(p.x),
          Y(p.y)
        );
      } else {
        ctx.moveTo(
          X(p.x),
          Y(p.y)
        );
      }
    });

    ctx.stroke();

    // Points
    state.points.forEach(p => {
      ctx.fillStyle = p.event
        ? '#ff7187'
        : '#70b8ff';

      ctx.beginPath();

      ctx.arc(
        X(p.x),
        Y(p.y),
        4,
        0,
        Math.PI * 2
      );

      ctx.fill();

      // Loss event marker
      if (p.event) {
        ctx.strokeStyle = '#ff7187';
        ctx.setLineDash([3, 3]);

        ctx.beginPath();

        ctx.moveTo(
          X(p.x),
          pad.t
        );

        ctx.lineTo(
          X(p.x),
          Y(p.y)
        );

        ctx.stroke();

        ctx.setLineDash([]);

        ctx.fillStyle = '#ff9cab';
        ctx.font = '10px Arial';

        ctx.fillText(
          p.event,
          X(p.x) + 5,
          Math.max(
            12,
            Y(p.y) - 9
          )
        );
      }
    });
  }
}

// =========================================================
// WAIT
// =========================================================

function wait(
  ms,
  token = state.runToken
) {
  return new Promise(resolve => {
    let remaining = ms;
    let last = performance.now();

    const tick = () => {
      if (token !== state.runToken) {
        resolve();
        return;
      }

      if (!state.running) {
        last = performance.now();
        setTimeout(tick, 50);
        return;
      }

      const now = performance.now();

      const speed =
        Number($anim('speed').value) || 1;

      remaining -=
        (now - last) * speed;

      last = now;

      if (remaining <= 0) {
        resolve();
      } else {
        setTimeout(tick, 25);
      }
    };

    setTimeout(tick, 25);
  });
}

// =========================================================
// PACKET ANIMATION
// =========================================================

function animateBlock(
  el,
  from,
  to,
  duration
) {
  const speed =
    Number($anim('speed').value) || 1;

  const anim = el.animate(
    [
      {
        left: from,
        opacity: 0,
        transform: 'scale(.92)'
      },
      {
        left: from,
        opacity: 1,
        transform: 'scale(1)',
        offset: 0.08
      },
      {
        left: to,
        opacity: 1,
        transform: 'scale(1)'
      }
    ],
    {
      duration,
      easing: 'linear',
      fill: 'forwards'
    }
  );

  state.activeAnimations.add(anim);

  anim.playbackRate = speed;

  if (!state.running) {
    anim.pause();
  }

  return anim;
}

function addBlock(
  label,
  type,
  track,
  duration = BASE_PACKET_MS
) {
  const el = document.createElement('div');

  el.className = `packet ${type}`;
  el.textContent = label;

  $anim(track).appendChild(el);

  const lane = $anim(track);

  const end = Math.max(
    0,
    lane.clientWidth - el.offsetWidth
  );

  const from =
    type === 'ack' ||
    type === 'duplicate'
      ? `${end}px`
      : '0px';

  const to =
    type === 'ack' ||
    type === 'duplicate'
      ? '0px'
      : `${end}px`;

  return {
    el,
    animation: animateBlock(
      el,
      from,
      to,
      duration
    ),
    duration
  };
}

async function moveBlock(
  label,
  type = 'data',
  track = 'dataTrack',
  duration = BASE_PACKET_MS
) {
  const b = addBlock(
    label,
    type,
    track,
    duration
  );

  await wait(duration);

  b.animation.cancel();

  state.activeAnimations.delete(
    b.animation
  );

  b.el.remove();
}

// =========================================================
// EVENT BLOCK
// =========================================================

async function showEventBlock(
  label,
  type = 'event-block',
  duration = 2600
) {
  const el =
    document.createElement('div');

  el.className =
    `packet ${type}`;

  el.textContent = label;

  $anim('dataTrack').appendChild(el);

  const a = el.animate(
    [
      {
        left: '38%',
        opacity: 0,
        transform: 'scale(.85)'
      },
      {
        left: '38%',
        opacity: 1,
        transform: 'scale(1)',
        offset: 0.15
      },
      {
        left: '38%',
        opacity: 1,
        transform: 'scale(1)',
        offset: 0.8
      },
      {
        left: '38%',
        opacity: 0,
        transform: 'scale(1)'
      }
    ],
    {
      duration,
      fill: 'forwards'
    }
  );

  state.activeAnimations.add(a);

  a.playbackRate =
    Number($anim('speed').value) || 1;

  if (!state.running) {
    a.pause();
  }

  await wait(duration);

  a.cancel();

  state.activeAnimations.delete(a);

  el.remove();
}

// =========================================================
// NORMAL TRANSMISSION
// =========================================================

async function sendDataAndAck(
  id,
  isLost = false
) {
  await moveBlock(
    isLost
      ? `P${id} · LOST`
      : `P${id}`,
    isLost
      ? 'lost'
      : 'data',
    'dataTrack'
  );

  if (!isLost) {
    await moveBlock(
      `ACK ${id}`,
      'ack',
      'ackTrack',
      BASE_PACKET_MS * 0.82
    );
  }
}

async function transmitNormalRound(token) {
  if (
    token !== state.runToken ||
    !state.running
  ) {
    return;
  }

  state.rtt++;

  const count = Math.max(
    1,
    Math.ceil(state.cwnd)
  );

  const round = [];

  message(
    `RTT ${state.rtt}: sending ${count} packet(s), one by one.`
  );

  const inFlight = [];

  // -------------------------------------------------------
  // SEND DATA PACKETS
  // -------------------------------------------------------

  for (let i = 0; i < count; i++) {
    if (!state.running) return;

    const id = state.packetNo++;

    const willLose =
      state.pendingLossIds.length
        ? state.pendingLossIds.includes(id)
        : state.pendingLossRemaining > 0;

    if (willLose) {
      if (state.pendingLossIds.length) {
        state.pendingLossIds =
          state.pendingLossIds.filter(
            n => n !== id
          );
      } else {
        state.pendingLossRemaining--;
      }
    }

    const packet = {
      id,
      lost: willLose
    };

    round.push(packet);

    const label = willLose
      ? `P${id} · LOST`
      : `P${id}`;

    const block = addBlock(
      label,
      willLose ? 'lost' : 'data',
      'dataTrack',
      BASE_PACKET_MS
    );

    const journey =
      block.animation.finished
        .then(() => {
          state.activeAnimations.delete(
            block.animation
          );

          block.el.remove();
        })
        .catch(() => {});

    inFlight.push(journey);

    await wait(220, token);

    if (
      token !== state.runToken ||
      !state.running
    ) {
      return;
    }
  }

  message(
    `RTT ${state.rtt}: data packets sent. Waiting for all packets to reach the receiver.`
  );

  await Promise.all(inFlight);

  if (
    !state.running ||
    token !== state.runToken
  ) {
    return;
  }

  // -------------------------------------------------------
  // ACKNOWLEDGEMENTS
  // -------------------------------------------------------

  message(
    `RTT ${state.rtt}: data packets reached the receiver. Sending acknowledgements back.`
  );

  const ackJourneys = [];

  for (const packet of round) {
    if (!state.running) return;

    if (!packet.lost) {
      const ack = addBlock(
        `ACK ${packet.id}`,
        'ack',
        'ackTrack',
        BASE_PACKET_MS * 0.82
      );

      const journey =
        ack.animation.finished
          .then(() => {
            state.activeAnimations.delete(
              ack.animation
            );

            ack.el.remove();
          })
          .catch(() => {});

      ackJourneys.push(journey);

      await wait(220, token);

      if (
        !state.running ||
        token !== state.runToken
      ) {
        return;
      }
    }
  }

  await Promise.all(ackJourneys);

  if (
    !state.running ||
    token !== state.runToken
  ) {
    return;
  }

  // -------------------------------------------------------
  // CHECK FOR LOSS
  // -------------------------------------------------------

  const lost = round
    .filter(packet => packet.lost)
    .map(packet => packet.id);

  if (lost.length) {
    message(
      `${lost.length} packet(s) lost in RTT ${state.rtt}. Recovery begins.`
    );

    for (const id of lost) {
      if (
        !state.running ||
        token !== state.runToken
      ) {
        return;
      }

      await handleLoss(id, token);
    }

    return;
  }

  // -------------------------------------------------------
  // TCP WINDOW UPDATE
  // -------------------------------------------------------

  if (state.cwnd < state.threshold) {
    state.phase = 'Slow Start';

    state.cwnd = Math.min(
      state.cwnd * 2,
      state.threshold
    );
  } else {
    state.phase =
      'Congestion Avoidance';

    state.cwnd += 1;
  }

  log(
    `${count} packet(s) sent one by one; all ${count} ACKs received. ${state.phase}; CWND = ${state.cwnd} MSS.`
  );

  addGraphPoint();

  await wait(450);
}

// =========================================================
// HANDLE LOSS
// =========================================================

async function handleLoss(id, token) {
  state.losses++;

  const mode =
    $anim('lossMode').value;

  state.threshold = Math.max(
    2,
    Math.floor(state.cwnd / 2)
  );

  // -------------------------------------------------------
  // DUPLICATE ACK MODE
  // -------------------------------------------------------

  if (mode === 'duplicate') {
    state.phase = '3 Duplicate ACKs';

    message(
      `P${id} lost. Simulating 3 duplicate ACKs.`
    );

    log(
      `P${id} lost; 3 duplicate ACKs.`
    );

    addGraphPoint('3 dup ACKs');

    for (let n = 1; n <= 3; n++) {
      await moveBlock(
        `DUP ACK ${n}`,
        'duplicate',
        'ackTrack',
        BASE_PACKET_MS * 0.72
      );

      await wait(120);
    }

    state.phase =
      'Fast Retransmit';

    await showEventBlock(
      'FAST RETRANSMIT',
      'event-block',
      1500
    );

    await moveBlock(
      `RETX P${id}`,
      'retransmit',
      'dataTrack',
      BASE_PACKET_MS
    );

    await moveBlock(
      `ACK P${id} RECOVERED`,
      'ack',
      'ackTrack',
      BASE_PACKET_MS * 0.85
    );

    state.phase =
      'Fast Recovery';

    state.cwnd =
      state.threshold + 3;

    message(
      `P${id} recovered. Fast Recovery: CWND = SSThresh + 3.`
    );

    addGraphPoint(
      'Fast Recovery'
    );

    await wait(800);

    state.cwnd =
      state.threshold;

    state.phase =
      'Congestion Avoidance';

    message(
      'Fast Recovery complete; Congestion Avoidance resumes.'
    );

    addGraphPoint();
  }

  // -------------------------------------------------------
  // TIMEOUT MODE
  // -------------------------------------------------------

  else {
    state.phase = 'TIMEOUT';

    const rto =
      Number($anim('rto').value);

    message(
      `Waiting ${rto}s for the retransmission timeout.`
    );

    log(
      `P${id} lost; waiting ${rto}s timeout.`
    );

    await wait(rto * 1000);

    await showEventBlock(
      'RETRANSMISSION TIMEOUT',
      'event-block',
      1200
    );

    state.cwnd = 1;

    addGraphPoint('TIMEOUT');

    message(
      `Timeout: CWND reset to 1 MSS. Retransmitting P${id}.`
    );

    await moveBlock(
      `RETX P${id}`,
      'retransmit',
      'dataTrack',
      BASE_PACKET_MS
    );

    await moveBlock(
      `ACK P${id} RECOVERED`,
      'ack',
      'ackTrack',
      BASE_PACKET_MS * 0.85
    );

    state.phase = 'Slow Start';

    message(
      `P${id} recovered. Slow Start resumes at CWND = 1 MSS.`
    );

    addGraphPoint();
  }

  await wait(500);
}

// =========================================================
// MAIN LOOP
// =========================================================

async function runLoop(token) {
  if (token !== state.runToken) {
    return;
  }

  state.loopActive = true;

  while (
    state.running &&
    token === state.runToken
  ) {
    await transmitNormalRound(token);
  }

  if (token === state.runToken) {
    state.loopActive = false;
  }
}

// =========================================================
// START
// =========================================================

function start() {
  if (state.running) {
    return;
  }

  state.running = true;

  const token =
    state.runToken;

  document.body.classList.remove(
    'paused'
  );

  state.activeAnimations.forEach(
    animation => animation.play()
  );

  $anim('startBtn').textContent =
    '▶ Start';

  $anim('phaseBadge').textContent =
    'RUNNING';

  message(
    'Simulation running.'
  );

  runLoop(token);
}

// =========================================================
// PAUSE
// =========================================================

function pause() {
  if (!state.running) {
    return;
  }

  state.running = false;

  document.body.classList.add(
    'paused'
  );

  state.activeAnimations.forEach(
    animation => animation.pause()
  );

  $anim('startBtn').textContent =
    '▶ Resume';

  $anim('phaseBadge').textContent =
    'PAUSED';

  message(
    'Paused in place. Press Resume to continue.'
  );
}

// =========================================================
// SPECIFIC PACKET LOSS
// =========================================================

function scheduleSpecificLoss() {
  const raw =
    $anim('lossPacketIds')
      .value
      .trim();

  if (!raw) {
    message(
      'Enter packet numbers first, for example 50, 55.'
    );

    return;
  }

  if (!state.running) {
    message(
      'Press Start before scheduling packet loss.'
    );

    return;
  }

  if (
    state.pendingLossRemaining ||
    state.pendingLossIds.length
  ) {
    message(
      'Packet loss is already scheduled.'
    );

    return;
  }

  const parts =
    raw
      .split(',')
      .map(v => v.trim());

  const ids = [
    ...new Set(
      parts.map(Number)
    )
  ];

  if (
    parts.some(
      v => !/^\d+$/.test(v)
    ) ||
    ids.some(
      n =>
        !Number.isInteger(n) ||
        n < state.packetNo
    )
  ) {
    message(
      `Enter valid future packet numbers starting from P${state.packetNo}.`
    );

    return;
  }

  state.pendingLossIds =
    ids.sort(
      (a, b) => a - b
    );

  message(
    `Scheduled P${state.pendingLossIds.join(
      ', P'
    )} for loss. They will be dropped automatically when those packet numbers are sent.`
  );

  log(
    `Scheduled specific packet loss: ${state.pendingLossIds.join(
      ', '
    )}.`
  );
}

// =========================================================
// RESET
// =========================================================

function reset() {
  state.runToken++;

  pause();

  state.running = false;

  $anim('startBtn').textContent =
    '▶ Start';

  state.activeAnimations.forEach(
    animation => {
      try {
        animation.cancel();
      } catch (e) {}
    }
  );

  state.cwnd = 1;

  state.threshold =
    Number(
      $anim('initialThreshold').value
    );

  state.rtt = 0;
  state.losses = 0;
  state.phase = 'Ready';
  state.points = [];
  state.packetNo = 1;
  state.pendingLossRemaining = 0;
  state.pendingLossIds = [];

  state.activeAnimations.clear();

  $anim('dataTrack').innerHTML = '';
  $anim('ackTrack').innerHTML = '';

  $anim('eventLog').innerHTML =
    '<li>Simulation reset. Initial CWND = 1 MSS.</li>';

  message(
    'Ready. Initial CWND = 1 MSS. Press Start.'
  );

  addGraphPoint();
}

// =========================================================
// BUTTON EVENTS
// =========================================================

$anim('startBtn')
  .addEventListener(
    'click',
    start
  );

$anim('pauseBtn')
  .addEventListener(
    'click',
    pause
  );

$anim('resetBtn')
  .addEventListener(
    'click',
    reset
  );

$anim('lossBtn')
  .addEventListener(
    'click',
    () => {
      if (
        $anim('lossPacketIds')
          .value
          .trim()
      ) {
        scheduleSpecificLoss();
        return;
      }

      if (!state.running) {
        message(
          'Press Start first, then trigger packet loss.'
        );

        return;
      }

      if (
        state.pendingLossRemaining ||
        state.pendingLossIds.length
      ) {
        message(
          'Packet loss is already scheduled.'
        );

        return;
      }

      state.pendingLossRemaining =
        Number(
          $anim('lossCount').value
        );

      message(
        `${state.pendingLossRemaining} packet(s) scheduled to be dropped in the next outgoing round.`
      );

      log(
        `Scheduled ${state.pendingLossRemaining} packet loss(es).`
      );
    }
  );

// =========================================================
// SPECIFIC LOSS — ENTER KEY
// =========================================================

$anim('lossPacketIds')
  .addEventListener(
    'keydown',
    e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        scheduleSpecificLoss();
      }
    }
  );

// =========================================================
// THRESHOLD
// =========================================================

$anim('initialThreshold')
  .addEventListener(
    'input',
    e => {
      $anim('thresholdOut').textContent =
        `${e.target.value} MSS`;

      if (!state.running) {
        reset();
      }
    }
  );

// =========================================================
// SPEED
// =========================================================

$anim('speed')
  .addEventListener(
    'input',
    e => {
      $anim('speedOut').textContent =
        `${e.target.value}×`;

      const s =
        Number(e.target.value) || 1;

      state.activeAnimations.forEach(
        animation => {
          if (
            animation.playState !==
            'finished'
          ) {
            animation.playbackRate = s;
          }
        }
      );
    }
  );

// =========================================================
// RETRANSMISSION TIMEOUT
// =========================================================

$anim('rto')
  .addEventListener(
    'input',
    e => {
      $anim('rtoOut').textContent =
        `${e.target.value} s`;
    }
  );

// =========================================================
// LOSS COUNT
// =========================================================

$anim('lossCount')
  .addEventListener(
    'input',
    e => {
      const n =
        Number(e.target.value);

      $anim('lossCountOut')
        .textContent =
        `${n} packet${
          n === 1 ? '' : 's'
        }`;
    }
  );

// =========================================================
// WINDOW RESIZE
// =========================================================

window.addEventListener(
  'resize',
  drawGraph
);

// =========================================================
// INITIAL VALUES
// =========================================================

$anim('thresholdOut').textContent =
  `${$anim('initialThreshold').value} MSS`;

$anim('speedOut').textContent =
  `${$anim('speed').value}×`;

$anim('rtoOut').textContent =
  `${$anim('rto').value} s`;

$anim('lossCountOut').textContent =
  `${$anim('lossCount').value} packet(s)`;

// =========================================================
// INITIALIZE
// =========================================================

reset();



setTimeout(() => {
  const testGraph = $anim('cwndGraph');

  if (testGraph) {
    const testCtx = testGraph.getContext('2d');

    testCtx.fillStyle = '#60a5fa';
    testCtx.fillRect(20, 20, 200, 100);

    testCtx.fillStyle = '#ffffff';
    testCtx.font = '18px Arial';
    testCtx.fillText(
      'GRAPH TEST',
      40,
      75
    );
  }
}, 500);
