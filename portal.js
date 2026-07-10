/* --- PORTAL ENVIRONMENT & GRAPHICS --- */
let scene, camera, renderer;
let particleSystem, particlePositions;
let centralMoon;
let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
let activeAudio = null;
let activeAudioId = null;
let currentActiveSection = null;

const PARTICLES_COUNT = 2500;
const DUST_BOUNDS = { x: 30, y: 20, z: 40 };

// Initialize on DOM Loaded
document.addEventListener('DOMContentLoaded', () => {
  initThree();
  createParticles();
  createCentralMoon();
  setupUIHandlers();
  initAnalytics();
  animate();
});

function initThree() {
  const canvas = document.getElementById('sanctuary-canvas');
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020208, 0.022); // Starry midnight fog

  // Camera
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 10);

  // WebGL Renderer
  renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(scene.fog.color);

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.2);
  scene.add(ambient);

  const cyanLight = new THREE.PointLight(0x00f0ff, 3, 25);
  cyanLight.position.set(-5, 3, 5);
  scene.add(cyanLight);

  const goldLight = new THREE.DirectionalLight(0xffd700, 1.2);
  goldLight.position.set(5, 5, 5);
  scene.add(goldLight);

  // Resize handler
  window.addEventListener('resize', onWindowResize);

  // Track mouse coordinates
  window.addEventListener('mousemove', (e) => {
    mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
  });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// Particle Texture
function createParticleTexture(colorStr) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, colorStr);
  gradient.addColorStop(0.3, 'rgba(255, 215, 0, 0.4)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(16, 16, 16, 0, Math.PI * 2);
  ctx.fill();
  
  return new THREE.CanvasTexture(canvas);
}

// Floating Sanctuary Particles (glowing gold & cyan stardust)
function createParticles() {
  const geometry = new THREE.BufferGeometry();
  particlePositions = new Float32Array(PARTICLES_COUNT * 3);
  const colors = new Float32Array(PARTICLES_COUNT * 3);
  const speeds = new Float32Array(PARTICLES_COUNT);
  
  const goldColor = new THREE.Color(0xffd700);
  const cyanColor = new THREE.Color(0x00f0ff);
  
  for (let i = 0; i < PARTICLES_COUNT; i++) {
    particlePositions[i * 3] = (Math.random() - 0.5) * DUST_BOUNDS.x;
    particlePositions[i * 3 + 1] = (Math.random() - 0.5) * DUST_BOUNDS.y;
    particlePositions[i * 3 + 2] = (Math.random() - 0.5) * DUST_BOUNDS.z;
    speeds[i] = 0.05 + Math.random() * 0.15;
    
    // Mix gold and cyan cosmic particles
    const mixedColor = Math.random() > 0.55 ? goldColor : cyanColor;
    colors[i * 3] = mixedColor.r;
    colors[i * 3 + 1] = mixedColor.g;
    colors[i * 3 + 2] = mixedColor.b;
  }
  
  geometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  const material = new THREE.PointsMaterial({
    size: 0.18,
    map: createParticleTexture('rgba(255, 255, 255, 1)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true
  });
  
  particleSystem = new THREE.Points(geometry, material);
  particleSystem.userData = { speeds: speeds };
  scene.add(particleSystem);
}

// Rotating golden crescent moon
function createCentralMoon() {
  const geom = new THREE.BufferGeometry();
  const pointsCount = 1500;
  const coords = new Float32Array(pointsCount * 3);
  
  const outerR = 1.6;
  const innerR = 1.45;
  const shiftX = 0.4;
  const shiftY = 0.25;
  
  let i = 0;
  while (i < pointsCount) {
    const theta = (Math.random() - 0.5) * Math.PI * 1.5;
    const r = Math.random() * outerR;
    const x = Math.cos(theta) * r;
    const y = Math.sin(theta) * r;
    const z = (Math.random() - 0.5) * 0.5;
    
    if (x*x + y*y <= outerR*outerR && Math.pow(x - shiftX, 2) + Math.pow(y - shiftY, 2) > innerR*innerR) {
      coords[i * 3] = x - 0.15;
      coords[i * 3 + 1] = y - 0.1;
      coords[i * 3 + 2] = z;
      i++;
    }
  }
  
  geom.setAttribute('position', new THREE.BufferAttribute(coords, 3));
  
  const mat = new THREE.PointsMaterial({
    size: 0.08,
    map: createParticleTexture('rgba(255, 215, 0, 1)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xffd700
  });
  
  centralMoon = new THREE.Points(geom, mat);
  scene.add(centralMoon);
}

// Render loop
let time = 0;
function animate() {
  requestAnimationFrame(animate);
  time += 0.005;

  // Rotate moon
  if (centralMoon) {
    centralMoon.rotation.y += 0.006;
    centralMoon.rotation.x = Math.cos(time * 0.5) * 0.1;
  }

  // Smooth mouse inertia
  mouse.x += (mouse.targetX - mouse.x) * 0.06;
  mouse.y += (mouse.targetY - mouse.y) * 0.06;

  // Move camera slightly
  camera.position.x += (mouse.x * 1.2 - camera.position.x) * 0.05;
  camera.position.y += (mouse.y * 1.2 - camera.position.y) * 0.05;
  camera.lookAt(new THREE.Vector3(0, 0, camera.position.z - 10));

  // Animate drift particles
  const posArr = particlePositions;
  const speeds = particleSystem.userData.speeds;
  
  for (let i = 0; i < PARTICLES_COUNT; i++) {
    // Wave paths using sine noise
    posArr[i * 3 + 2] += speeds[i] * 0.1; // Drift forward
    posArr[i * 3] += Math.sin(time + i) * 0.002;
    
    // Reset if passes camera
    if (posArr[i * 3 + 2] > camera.position.z + 2) {
      posArr[i * 3 + 2] = camera.position.z - 25;
      posArr[i * 3] = (Math.random() - 0.5) * DUST_BOUNDS.x;
      posArr[i * 3 + 1] = (Math.random() - 0.5) * DUST_BOUNDS.y;
    }
  }
  particleSystem.geometry.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
}

/* --- AUDIO SYNTHESIZER & HAPTICS MANAGER --- */
const SoundManager = {
  ctx: null,
  
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  },
  
  playTap() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(650, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    gainNode.gain.setValueAtTime(0.06, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  },
  
  playTasbih() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(440, now);
    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc1.start(now);
    osc1.stop(now + 0.25);
    
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now);
    gain2.gain.setValueAtTime(0.05, now);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc2.start(now);
    osc2.stop(now + 0.18);
  },
  
  playChime() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [523.25, 587.33, 783.99, 880.00, 1046.50];
    freqs.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.04);
      gainNode.gain.setValueAtTime(0.04, now + index * 0.04);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.04 + 0.25);
      osc.start(now + index * 0.04);
      osc.stop(now + index * 0.04 + 0.25);
    });
  },
  
  playHover() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, now);
    gainNode.gain.setValueAtTime(0.008, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    osc.start(now);
    osc.stop(now + 0.02);
  }
};

function triggerHaptic(duration = 15) {
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate(duration);
    } catch (e) {}
  }
}

/* --- PORTAL NAVIGATION & SECTION HANDLERS --- */
function setupUIHandlers() {
  // Audio initializer trigger
  const triggerAudioInit = () => {
    SoundManager.init();
    document.removeEventListener('click', triggerAudioInit);
    document.removeEventListener('touchstart', triggerAudioInit);
  };
  document.addEventListener('click', triggerAudioInit);
  document.addEventListener('touchstart', triggerAudioInit);

  // Close Modal trigger
  document.getElementById('modal-close').addEventListener('click', () => {
    SoundManager.playTap();
    triggerHaptic(10);
    closeModal();
  });
  
  document.getElementById('detail-modal').addEventListener('click', (e) => {
    if (e.target.id === 'detail-modal') {
      SoundManager.playTap();
      triggerHaptic(10);
      closeModal();
    }
  });

  // Toast Close
  document.getElementById('toast-close').addEventListener('click', () => {
    SoundManager.playTap();
    triggerHaptic(10);
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
      activeAudioId = null;
    }
    document.getElementById('audio-toast').classList.remove('active');
  });

  // Hover bindings for static buttons
  document.querySelectorAll('.back-btn, .section-back-btn, .close-btn, .toast-close').forEach(el => {
    el.addEventListener('mouseenter', () => SoundManager.playHover());
  });
}

// Enter a 3D gateway category
function enterSection(sectionId) {
  SoundManager.playChime();
  triggerHaptic(20);
  currentActiveSection = sectionId;

  // 3D camera push-in animation (zoom into the stars)
  gsap.to(camera.position, {
    z: 5.5,
    y: 0.5,
    duration: 1.2,
    ease: "power2.out"
  });

  // Slide moon to the side slightly to make space for the card
  if (centralMoon) {
    gsap.to(centralMoon.position, {
      x: -2.0,
      y: 0.2,
      duration: 1.2,
      ease: "power2.out"
    });
  }

  // Switch HTML view templates
  document.getElementById('dashboard-view').classList.add('hidden');
  
  const contentArea = document.getElementById('active-section-content');
  contentArea.innerHTML = '';
  
  const sectionView = document.getElementById('section-view');
  sectionView.classList.remove('hidden');

  // Load Content Modules dynamically
  if (sectionId === 'adhkar') {
    loadAdhkarModule(contentArea);
  } else if (sectionId === 'mulk') {
    loadMulkModule(contentArea);
  } else if (sectionId === 'calm') {
    loadCalmHeartsModule(contentArea);
  } else if (sectionId === 'rewards') {
    loadRewardsModule(contentArea);
  }

  // Auto-scroll directly to the duas (the content container)
  if (contentArea) {
    setTimeout(() => {
      contentArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }
}

// Back to the sanctuary main screen
function exitSection() {
  SoundManager.playTap();
  triggerHaptic(15);
  
  // Stop playback if playing
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
    activeAudioId = null;
    document.getElementById('audio-toast').classList.remove('active');
  }

  // Camera restore
  gsap.to(camera.position, {
    x: 0,
    y: 0,
    z: 10,
    duration: 1.0,
    ease: "power2.out"
  });
  
  if (centralMoon) {
    gsap.to(centralMoon.position, {
      x: 0,
      y: 0,
      duration: 1.0,
      ease: "power2.out"
    });
  }

  document.getElementById('section-view').classList.add('hidden');
  document.getElementById('dashboard-view').classList.remove('hidden');
  currentActiveSection = null;
}

/* --- MODULE CONTENT RENDERERS --- */

// 1. Morning & Evening Adhkar Module
function loadAdhkarModule(container) {
  container.innerHTML = `
    <div class="adhkar-3d-wrapper">
      <div id="adhkar-card-3d" class="adhkar-card-3d">
        
        <!-- Front: Morning -->
        <div class="adhkar-card-face adhkar-card-front glass-panel">
          <div class="adhkar-card-header">
            <h3>Morning Adhkar</h3>
            <span class="adhkar-time-badge morning">Morning</span>
          </div>
          <div id="morning-adhkar-list" class="adhkar-list-scroll"></div>
          <button class="adhkar-flip-btn" id="flip-to-evening">
            Switch to Evening Adhkar
            <svg style="width:16px; height:16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"></path>
            </svg>
          </button>
        </div>

        <!-- Back: Evening -->
        <div class="adhkar-card-face adhkar-card-back glass-panel">
          <div class="adhkar-card-header">
            <h3>Evening Adhkar</h3>
            <span class="adhkar-time-badge evening">Evening</span>
          </div>
          <div id="evening-adhkar-list" class="adhkar-list-scroll"></div>
          <button class="adhkar-flip-btn" id="flip-to-morning">
            Switch to Morning Adhkar
            <svg style="width:16px; height:16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"></path>
            </svg>
          </button>
        </div>

      </div>
    </div>
  `;

  // Render list data
  const morningContainer = document.getElementById('morning-adhkar-list');
  const eveningContainer = document.getElementById('evening-adhkar-list');
  
  renderAdhkarRows(window.islamicDatabase.adhkar.morning, morningContainer);
  renderAdhkarRows(window.islamicDatabase.adhkar.evening, eveningContainer);

  // Wire flip cards
  document.getElementById('flip-to-evening').addEventListener('click', () => {
    SoundManager.playChime();
    triggerHaptic(25);
    document.getElementById('adhkar-card-3d').classList.add('flipped');
  });
  
  document.getElementById('flip-to-morning').addEventListener('click', () => {
    SoundManager.playChime();
    triggerHaptic(25);
    document.getElementById('adhkar-card-3d').classList.remove('flipped');
  });
  
  document.querySelectorAll('.adhkar-flip-btn').forEach(btn => {
    btn.addEventListener('mouseenter', () => SoundManager.playHover());
  });
}

function renderAdhkarRows(data, container) {
  if (!container) return;
  container.innerHTML = '';

  data.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'adhkar-row';
    row.innerHTML = `
      <div class="adhkar-row-info">
        <h4 class="adhkar-row-title">${item.title}</h4>
        <p class="adhkar-row-arabic">${item.arabic}</p>
        <p class="adhkar-row-trans">${item.transliteration}</p>
        <p class="adhkar-row-translation">${item.translation}</p>
        <div class="adhkar-row-reward"><strong>Reward:</strong> ${item.reward}</div>
      </div>
      <div class="adhkar-counter-btn" id="counter-${item.id}">
        <span class="adhkar-counter-val" id="val-${item.id}">0</span>
        <span class="adhkar-counter-lbl">/ ${item.repeat}x</span>
      </div>
    `;

    // Tap row to open details modal
    const rowInfo = row.querySelector('.adhkar-row-info');
    rowInfo.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(22);
      showDetails(item, 'Dua / Dhikr');
    });
    rowInfo.addEventListener('mouseenter', () => SoundManager.playHover());

    // Counter clicker
    let count = 0;
    const counterBtn = row.querySelector(`#counter-${item.id}`);
    const counterVal = row.querySelector(`#val-${item.id}`);

    counterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (count < item.repeat) {
        count++;
        counterVal.textContent = count;
        if (count === item.repeat) {
          counterBtn.classList.add('completed');
          SoundManager.playChime();
          triggerHaptic(35);
        } else {
          SoundManager.playTasbih();
          triggerHaptic(20);
        }
      } else {
        count = 0;
        counterVal.textContent = count;
        counterBtn.classList.remove('completed');
        SoundManager.playTap();
        triggerHaptic(15);
      }
    });
    counterBtn.addEventListener('mouseenter', () => SoundManager.playHover());

    container.appendChild(row);
  });
}

// 2. Surah Al-Mulk Reader Module
function loadMulkModule(container) {
  container.innerHTML = `
    <div class="mulk-container glass-panel">
      <div class="mulk-header-panel">
        <div class="mulk-intro-info">
          <h3>سورة الملك</h3>
          <p>Surah Al-Mulk (Chapter 67) - 30 Verses</p>
          <span class="sunnah-badge">Sunnah: Read before sleeping for protection in the grave</span>
        </div>
        <div class="mulk-global-controls">
          <button id="mulk-play-full" class="back-btn" style="border-color: var(--color-gold); background: rgba(255,215,0,0.05); gap:0.6rem;">
            <svg style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path>
            </svg>
            Play Full Audio
          </button>
        </div>
      </div>
      <div id="mulk-verses-list" class="mulk-verses-list"></div>
    </div>
  `;

  const versesList = document.getElementById('mulk-verses-list');
  const versesData = window.islamicDatabase.surahMulk;

  versesData.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'mulk-verse-row';
    row.innerHTML = `
      <div class="mulk-verse-meta">
        <div class="mulk-verse-num">${item.v}</div>
        <button class="mulk-verse-play-btn" id="play-mulk-${item.v}">
          <svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path>
          </svg>
        </button>
      </div>
      <p class="mulk-verse-arabic">${item.ar}</p>
      <p class="mulk-verse-translit">${item.tr}</p>
      <p class="mulk-verse-translation">${item.en}</p>
    `;

    const playBtn = row.querySelector(`#play-mulk-${item.v}`);
    const verseNumPad = String(item.v).padStart(3, '0');
    const audioUrl = `https://everyayah.com/data/Alafasy_128kbps/067${verseNumPad}.mp3`;

    playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMulkAudio(audioUrl, `portal-mulk-${item.v}`, `Surah Al-Mulk - Verse ${item.v}`, `Chapter 67 [Verse ${item.v}]`, playBtn);
    });
    playBtn.addEventListener('mouseenter', () => SoundManager.playHover());

    versesList.appendChild(row);
  });

  const fullPlayBtn = document.getElementById('mulk-play-full');
  const fullAudioUrl = 'https://server8.mp3quran.net/afs/067.mp3';
  fullPlayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMulkAudio(fullAudioUrl, 'portal-mulk-full', 'Surah Al-Mulk (Full Recitation)', 'Chapter 67 [Complete]', fullPlayBtn);
  });
  fullPlayBtn.addEventListener('mouseenter', () => SoundManager.playHover());
}

let activeMulkPlayBtn = null;

function toggleMulkAudio(url, id, title, reference, playBtn) {
  if (activeMulkPlayBtn && activeMulkPlayBtn !== playBtn) {
    resetMulkPlayBtnIcon(activeMulkPlayBtn);
  }
  
  toggleAudio(url, id, title, reference);
  activeMulkPlayBtn = playBtn;

  setTimeout(() => {
    if (activeAudio && activeAudioId === id && !activeAudio.paused) {
      setMulkPlayBtnIcon(playBtn, true);
    } else {
      setMulkPlayBtnIcon(playBtn, false);
    }
  }, 100);

  if (activeAudio) {
    activeAudio.onended = () => {
      resetMulkPlayBtnIcon(playBtn);
      activeAudio = null;
      activeAudioId = null;
      document.getElementById('audio-toast').classList.remove('active');
    };
  }
}

function setMulkPlayBtnIcon(btn, isPlaying) {
  if (!btn) return;
  if (btn.id === 'mulk-play-full') {
    btn.innerHTML = isPlaying ? `
      <svg style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
      Pause Recitation
    ` : `
      <svg style="width: 16px; height: 16px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
      Play Full Audio
    `;
    if (isPlaying) btn.classList.add('playing');
    else btn.classList.remove('playing');
  } else {
    btn.innerHTML = isPlaying ? `
      <svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
    ` : `
      <svg style="width: 18px; height: 18px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
    `;
    if (isPlaying) btn.classList.add('playing');
    else btn.classList.remove('playing');
  }
}

function resetMulkPlayBtnIcon(btn) {
  setMulkPlayBtnIcon(btn, false);
}

// 3. Calm Hearts Comfort Verses Module
function loadCalmHeartsModule(container) {
  container.innerHTML = `
    <div class="dashboard-header" style="margin-bottom: 2rem;">
      <h2 style="font-family: var(--font-title); color: var(--color-gold); font-size: 2rem;">Calm Hearts Supplications</h2>
      <p style="font-size: 0.95rem; margin-top: 0.3rem;">Listen to soothing Quran recitations to ease anxiety and bring peace to the soul</p>
    </div>
    <div id="calm-grid" class="dashboard-detail-grid"></div>
  `;

  const calmGrid = document.getElementById('calm-grid');
  const calmData = window.islamicDatabase.calmHearts;

  calmData.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'glass-panel interactive-card';
    card.style.padding = '2.2rem';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.justifyContent = 'space-between';
    card.style.minHeight = '300px';
    card.style.cursor = 'pointer';

    card.innerHTML = `
      <div>
        <span class="adhkar-time-badge morning" style="margin-bottom: 1rem; display: inline-block;">Comfort</span>
        <h4 style="font-family: var(--font-title); color: var(--color-gold); font-size: 1.15rem; margin-bottom: 1rem;">${item.title}</h4>
        <p class="adhkar-row-arabic portal-card-arabic" style="text-align: right; line-height: 1.8; margin-bottom: 1rem;">${item.arabic}</p>
        <p style="font-size: 0.9rem; color: var(--color-text-muted); line-height: 1.5; font-weight: 300;">${item.translation}</p>
      </div>
      <div class="card-footer" style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.05); padding-top:1rem; margin-top: 1rem;">
        <span style="font-size:0.8rem; color:var(--color-gold-dim); font-weight:600;">${item.reference}</span>
        <button class="modal-audio-btn" style="padding: 0.5rem 1.2rem; min-height: 38px; font-size: 0.8rem; border-radius: 20px;" id="play-calm-${item.id}">
          <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
          Listen
        </button>
      </div>
    `;

    // Tap card to open modal details
    card.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(20);
      showDetails(item, 'Comfort');
    });
    card.addEventListener('mouseenter', () => SoundManager.playHover());

    // Stop propagation on play button so it toggles audio without opening modal
    const playBtn = card.querySelector(`#play-calm-${item.id}`);
    playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCalmAudio(item.audioUrl, `portal-calm-${item.id}`, item.title, item.reference, playBtn);
    });
    playBtn.addEventListener('mouseenter', () => SoundManager.playHover());

    calmGrid.appendChild(card);
  });
}

let activeCalmPlayBtn = null;

function toggleCalmAudio(url, id, title, reference, playBtn) {
  if (activeCalmPlayBtn && activeCalmPlayBtn !== playBtn) {
    resetCalmPlayBtnIcon(activeCalmPlayBtn);
  }
  
  toggleAudio(url, id, title, reference);
  activeCalmPlayBtn = playBtn;

  setTimeout(() => {
    if (activeAudio && activeAudioId === id && !activeAudio.paused) {
      setCalmPlayBtnIcon(playBtn, true);
    } else {
      setCalmPlayBtnIcon(playBtn, false);
    }
  }, 100);

  if (activeAudio) {
    activeAudio.onended = () => {
      resetCalmPlayBtnIcon(playBtn);
      activeAudio = null;
      activeAudioId = null;
      document.getElementById('audio-toast').classList.remove('active');
    };
  }
}

function setCalmPlayBtnIcon(btn, isPlaying) {
  if (!btn) return;
  btn.innerHTML = isPlaying ? `
    <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
    Pause
  ` : `
    <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
    Listen
  `;
  if (isPlaying) btn.classList.add('playing');
  else btn.classList.remove('playing');
}

function resetCalmPlayBtnIcon(btn) {
  setCalmPlayBtnIcon(btn, false);
}

// 4. Durood & Great Rewards Supplications Module
function loadRewardsModule(container) {
  container.innerHTML = `
    <div class="dashboard-header" style="margin-bottom: 2rem;">
      <h2 style="font-family: var(--font-title); color: var(--color-gold); font-size: 2rem;">Great Rewards & Durood</h2>
      <p style="font-size: 0.95rem; margin-top: 0.3rem;">Explore referenced Durood Ibrahimy and supplications packed with immense rewards in the Sunnah</p>
    </div>
    <div id="reward-grid" class="dashboard-detail-grid"></div>
  `;

  const rewardGrid = document.getElementById('reward-grid');
  const rewardData = window.islamicDatabase.rewardDuas;

  rewardData.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'glass-panel interactive-card';
    card.style.padding = '2.2rem';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.justifyContent = 'space-between';
    card.style.minHeight = '300px';
    card.style.cursor = 'pointer';

    card.innerHTML = `
      <div>
        <span class="adhkar-time-badge evening" style="margin-bottom: 1rem; display: inline-block;">Immense Reward</span>
        <h4 style="font-family: var(--font-title); color: var(--color-gold); font-size: 1.15rem; margin-bottom: 1rem;">${item.title}</h4>
        <p class="adhkar-row-arabic portal-card-arabic" style="text-align: right; line-height: 1.8; margin-bottom: 1rem;">${item.arabic}</p>
        <p style="font-size: 0.88rem; color: var(--color-text-muted); line-height: 1.6; font-weight: 300;">${item.translation}</p>
      </div>
      <div class="modal-significance" style="margin: 1rem 0; padding: 0.8rem; font-size: 0.82rem; line-height: 1.4; border-left: 3px solid var(--color-emerald);">
        <strong>Reward:</strong> ${item.significance}
      </div>
      <div class="card-footer" style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.05); padding-top:1rem; margin-top: 1rem;">
        <span style="font-size:0.8rem; color:var(--color-gold-dim); font-weight:600;">${item.reference}</span>
        <span class="gateway-action" style="padding: 0.4rem 1rem; font-size: 0.7rem; border-radius: 20px;">Open Info</span>
      </div>
    `;

    // Tap card to open modal details
    card.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(20);
      showDetails(item, 'Reward supplication');
    });
    card.addEventListener('mouseenter', () => SoundManager.playHover());

    rewardGrid.appendChild(card);
  });
}

/* --- DETAIL MODAL POPUP LOGIC --- */
function showDetails(item, customTag) {
  const modal = document.getElementById('detail-modal');
  const title = document.getElementById('modal-title');
  const arabic = document.getElementById('modal-arabic');
  const translit = document.getElementById('modal-translit');
  const translation = document.getElementById('modal-translation');
  const significance = document.getElementById('modal-significance');
  const ref = document.getElementById('modal-ref');
  const audioBtn = document.getElementById('modal-audio-btn');
  const tag = document.getElementById('modal-tag');

  tag.textContent = customTag || 'Supplication';
  title.textContent = item.title;
  arabic.textContent = item.arabic || '';
  translit.textContent = item.transliteration || '';
  translation.textContent = item.translation || '';
  ref.textContent = item.reference || item.number || '';

  if (item.significance || item.reward) {
    significance.style.display = 'block';
    significance.innerHTML = `<strong>Reward / Significance:</strong><br>${item.significance || item.reward}`;
  } else {
    significance.style.display = 'none';
  }

  if (item.audioUrl) {
    audioBtn.style.display = 'flex';
    updateAudioBtnState(item.id);
    audioBtn.onclick = (e) => {
      e.stopPropagation();
      toggleAudio(item.audioUrl, item.id, item.title, item.reference || item.number);
    };
  } else {
    audioBtn.style.display = 'none';
  }

  modal.classList.add('active');
}

function closeModal() {
  document.getElementById('detail-modal').classList.remove('active');
}

// Audio toggle player
function toggleAudio(url, id, title, reference) {
  SoundManager.playTap();
  triggerHaptic(15);
  
  const audioBtn = document.getElementById('modal-audio-btn');
  const toast = document.getElementById('audio-toast');
  const toastTitle = document.getElementById('toast-title');
  const toastSub = document.getElementById('toast-sub');

  if (activeAudio && activeAudioId === id) {
    if (activeAudio.paused) {
      activeAudio.play();
      audioBtn.classList.add('playing');
      audioBtn.innerHTML = 'Pause Recitation';
      toast.classList.add('active');
    } else {
      activeAudio.pause();
      audioBtn.classList.remove('playing');
      audioBtn.innerHTML = 'Listen Recitation';
    }
  } else {
    if (activeAudio) activeAudio.pause();
    
    audioBtn.classList.add('playing');
    audioBtn.innerHTML = 'Pause Recitation';
    toastTitle.textContent = title;
    toastSub.textContent = reference || '';
    toast.classList.add('active');
    
    activeAudio = new Audio(url);
    activeAudioId = id;
    activeAudio.play();
    
    activeAudio.onended = () => {
      audioBtn.classList.remove('playing');
      audioBtn.innerHTML = 'Listen Recitation';
      toast.classList.remove('active');
      activeAudio = null;
      activeAudioId = null;
    };
  }
}

function updateAudioBtnState(id) {
  const audioBtn = document.getElementById('modal-audio-btn');
  if (activeAudio && activeAudioId === id && !activeAudio.paused) {
    audioBtn.classList.add('playing');
    audioBtn.innerHTML = 'Pause Recitation';
  } else {
    audioBtn.classList.remove('playing');
    audioBtn.innerHTML = 'Listen Recitation';
  }
}

/* --- PRIVATE ANALYTICS PRESENCE TRACKER --- */
function initAnalytics() {
  let firebaseConfig = null;
  const localConfigRaw = localStorage.getItem('noor_firebase_config');
  if (localConfigRaw) {
    try {
      firebaseConfig = JSON.parse(localConfigRaw);
    } catch(e) {}
  }
  if (!firebaseConfig && window.islamicDatabase && window.islamicDatabase.firebaseConfig) {
    firebaseConfig = window.islamicDatabase.firebaseConfig;
  }

  if (firebaseConfig) {
    loadScript('https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js')
      .then(() => loadScript('https://www.gstatic.com/firebasejs/9.22.0/firebase-database-compat.js'))
      .then(() => {
        if (!firebase.apps.length) {
          firebase.initializeApp(firebaseConfig);
        }
        const db = firebase.database();
        const sessionId = getSessionId();
        const hasVisited = sessionStorage.getItem('noor_analytics_counted');
        
        if (!hasVisited) {
          db.ref('stats/totalVisits').transaction((current) => {
            return (current || 0) + 1;
          });
          sessionStorage.setItem('noor_analytics_counted', 'true');
        }

        const deviceData = getDeviceDetails();
        const myPresenceRef = db.ref('presence/' + sessionId);
        myPresenceRef.set({
          lastActive: firebase.database.ServerValue.TIMESTAMP,
          device: deviceData.model,
          os: deviceData.os
        });
        myPresenceRef.onDisconnect().remove();
      })
      .catch((err) => {
        console.error("Firebase load error in portal: ", err);
      });
  }

  function getDeviceDetails() {
    const ua = navigator.userAgent;
    let os = 'Unknown OS';
    let model = 'Unknown Device';

    if (/Windows/i.test(ua)) {
      os = 'Windows';
      model = 'Windows PC';
    } else if (/Macintosh/i.test(ua)) {
      os = 'macOS';
      model = 'Mac';
    } else if (/Linux/i.test(ua) && !/Android/i.test(ua)) {
      os = 'Linux';
      model = 'Linux PC';
    } else if (/Android/i.test(ua)) {
      os = 'Android';
      const androidMatch = ua.match(/Android\s+[^;]+;\s*([^;)]+)/);
      if (androidMatch && androidMatch[1]) {
        model = androidMatch[1].trim();
        if (model.startsWith('SM-')) {
          model = 'Samsung (' + model + ')';
        } else if (model.startsWith('Pixel')) {
          model = 'Google ' + model;
        }
      } else {
        model = 'Android Device';
      }
    } else if (/iPhone/i.test(ua)) {
      os = 'iOS';
      model = 'iPhone';
    } else if (/iPad/i.test(ua)) {
      os = 'iOS';
      model = 'iPad';
    }

    return { os, model };
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function getSessionId() {
    let sid = sessionStorage.getItem('noor_session_id');
    if (!sid) {
      sid = 'session_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      sessionStorage.setItem('noor_session_id', sid);
    }
    return sid;
  }
}
