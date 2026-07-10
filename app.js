/* --- GLOBAL STATE & INITIALIZATION --- */
let scene, camera, renderer;
let particleSystem, particlePositions, originalPositions;
let centralObject = null; // Will hold the crescent or mandala
let currentVisualType = 'crescent'; // 'crescent' or 'mandala'
let floatingPlanes = []; // Holds 3D image planes
let mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
let activeAudio = null; // Current playing Audio object
let activeAudioId = null; // ID of the verse currently playing

const PARTICLES_COUNT = 3500;
const DUST_BOUNDS = { x: 45, y: 30, z: 80 };

// Initialize App on DOM Loaded
document.addEventListener('DOMContentLoaded', () => {
  initThree();
  createParticles();
  createCentralObject();
  loadFloatingPlanes();
  setupGSAP();
  setupUIHandlers();
  initAnalytics();
  animate();
});

/* --- THREE.JS SETUP --- */
function initThree() {
  const canvas = document.getElementById('webgl-canvas');
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x030611, 0.015);

  // Camera
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 12);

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
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambientLight);

  const goldDirectionalLight = new THREE.DirectionalLight(0xffd700, 1.5);
  goldDirectionalLight.position.set(5, 5, 10);
  scene.add(goldDirectionalLight);

  const emeraldPointLight = new THREE.PointLight(0x10b981, 2, 30);
  emeraldPointLight.position.set(-10, -5, -20);
  scene.add(emeraldPointLight);

  // Window Resize handler
  window.addEventListener('resize', onWindowResize);
  
  // Track Mouse Move
  window.addEventListener('mousemove', (e) => {
    // Normalise mouse: -1 to +1
    mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
  });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

/* --- PROCEDURAL PARTICLE SYSTEM (BACKGROUND NOOR DUST) --- */
// Generates a soft glow canvas texture for the points
function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255, 220, 100, 1)');
  gradient.addColorStop(0.2, 'rgba(255, 195, 37, 0.8)');
  gradient.addColorStop(0.5, 'rgba(255, 195, 37, 0.15)');
  gradient.addColorStop(1, 'rgba(255, 195, 37, 0)');
  
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(16, 16, 16, 0, Math.PI * 2);
  ctx.fill();
  
  return new THREE.CanvasTexture(canvas);
}

function createParticles() {
  const geometry = new THREE.BufferGeometry();
  particlePositions = new Float32Array(PARTICLES_COUNT * 3);
  originalPositions = new Float32Array(PARTICLES_COUNT * 3);
  
  const randomSpeeds = new Float32Array(PARTICLES_COUNT);
  
  for (let i = 0; i < PARTICLES_COUNT; i++) {
    // Distribute in a large rectangular tunnel/box along the Z axis
    const x = (Math.random() - 0.5) * DUST_BOUNDS.x;
    const y = (Math.random() - 0.5) * DUST_BOUNDS.y;
    const z = (Math.random() - 0.8) * DUST_BOUNDS.z; // Stretch deeper back
    
    particlePositions[i * 3] = x;
    particlePositions[i * 3 + 1] = y;
    particlePositions[i * 3 + 2] = z;
    
    originalPositions[i * 3] = x;
    originalPositions[i * 3 + 1] = y;
    originalPositions[i * 3 + 2] = z;
    
    randomSpeeds[i] = 0.2 + Math.random() * 0.8;
  }
  
  geometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  
  const material = new THREE.PointsMaterial({
    size: 0.18,
    map: createParticleTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xffd700
  });
  
  particleSystem = new THREE.Points(geometry, material);
  scene.add(particleSystem);
  
  // Attach speed property for the animation loop
  particleSystem.userData = { speeds: randomSpeeds };
}

/* --- PROCEDURAL CENTRAL 3D ELEMENTS --- */
function createCentralObject() {
  if (centralObject) scene.remove(centralObject);
  
  centralObject = new THREE.Group();
  centralObject.position.set(0, 0, 0);
  
  if (currentVisualType === 'crescent') {
    centralObject.add(generateParticleCrescent());
  } else {
    centralObject.add(generateMandalaLines());
  }
  
  scene.add(centralObject);
}

// Generate volumetric crescent moon made of glowing points
function generateParticleCrescent() {
  const pointCount = 1800;
  const geom = new THREE.BufferGeometry();
  const coords = new Float32Array(pointCount * 3);
  
  const outerR = 2.0;
  const innerR = 1.8;
  const shiftX = 0.5; // Offset to create the crescent thickness skew
  const shiftY = 0.3;
  
  let i = 0;
  while (i < pointCount) {
    // Generate within a sphere of outer radius
    const theta = (Math.random() - 0.5) * Math.PI * 1.4; // Limit sweep slightly for nice crescent tips
    const radius = Math.random() * outerR;
    const x = Math.cos(theta) * radius;
    const y = Math.sin(theta) * radius;
    const z = (Math.random() - 0.5) * 0.8; // Depth
    
    // Check if it's inside the outer circle AND outside the inner circle
    const insideOuter = (x * x + y * y <= outerR * outerR);
    const insideInner = (Math.pow(x - shiftX, 2) + Math.pow(y - shiftY, 2) <= innerR * innerR);
    
    if (insideOuter && !insideInner) {
      coords[i * 3] = x - 0.2; // Recenter slightly
      coords[i * 3 + 1] = y - 0.15;
      coords[i * 3 + 2] = z;
      i++;
    }
  }
  
  geom.setAttribute('position', new THREE.BufferAttribute(coords, 3));
  
  const mat = new THREE.PointsMaterial({
    size: 0.1,
    map: createParticleTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xffd700
  });
  
  return new THREE.Points(geom, mat);
}

// Generate a volumetric 3D geometric wireframe mandala (8-pointed star)
function generateMandalaLines() {
  const group = new THREE.Group();
  
  // Create stars at different depths connected by lines
  const layers = [
    { z: -0.4, scale: 0.7, color: 0xc59b27 },
    { z: 0, scale: 1.1, color: 0xffd700 },
    { z: 0.4, scale: 0.7, color: 0xc59b27 }
  ];
  
  const starPointsCount = 16;
  const layersPoints = [];
  
  // 1. Generate star geometry points for each layer
  layers.forEach((layer) => {
    const points = [];
    for (let j = 0; j <= starPointsCount; j++) {
      const angle = (j / starPointsCount) * Math.PI * 2;
      const isOuter = j % 2 === 0;
      const r = (isOuter ? 1.6 : 0.8) * layer.scale;
      
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      points.push(new THREE.Vector3(x, y, layer.z));
    }
    layersPoints.push(points);
    
    // Create layer outline mesh
    const starGeom = new THREE.BufferGeometry().setFromPoints(points);
    const starMat = new THREE.LineBasicMaterial({
      color: layer.color,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    });
    const starLine = new THREE.Line(starGeom, starMat);
    group.add(starLine);
  });
  
  // 2. Add connecting transverse lines between layers for volumetric grid look
  const connectMat = new THREE.LineBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending
  });
  
  const connectPoints = [];
  for (let j = 0; j < starPointsCount; j++) {
    // Back to Center
    connectPoints.push(layersPoints[0][j]);
    connectPoints.push(layersPoints[1][j]);
    
    // Center to Front
    connectPoints.push(layersPoints[1][j]);
    connectPoints.push(layersPoints[2][j]);
  }
  
  const connectGeom = new THREE.BufferGeometry().setFromPoints(connectPoints);
  const connectLines = new THREE.LineSegments(connectGeom, connectMat);
  group.add(connectLines);
  
  // 3. Add glowing center sphere
  const centerGeom = new THREE.SphereGeometry(0.2, 16, 16);
  const centerMat = new THREE.MeshBasicMaterial({
    color: 0xffd700,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending
  });
  const centerSphere = new THREE.Mesh(centerGeom, centerMat);
  group.add(centerSphere);
  
  return group;
}

/* --- LOADING FLOATING 3D PLANES (MIDGROUND IMAGES) --- */
function loadFloatingPlanes() {
  const textureLoader = new THREE.TextureLoader();
  
  const cardData = [
    { url: 'assets/mosque.jpg', x: 4.8, y: 0.5, z: -18, rx: -0.1, ry: -0.4 },
    { url: 'assets/kaaba.jpg', x: -4.8, y: -0.5, z: -38, rx: 0.1, ry: 0.4 },
    { url: 'assets/mandala.jpg', x: 4.8, y: 0.2, z: -58, rx: -0.1, ry: -0.4 }
  ];
  
  cardData.forEach((data, index) => {
    // Load local generated image
    textureLoader.load(data.url, (texture) => {
      // 16:9 Aspect Ratio Plane
      const geom = new THREE.PlaneGeometry(7.2, 4.05);
      
      // Make it slightly emissive and glowing
      const mat = new THREE.MeshStandardMaterial({
        map: texture,
        side: THREE.DoubleSide,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.9
      });
      
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(data.x, data.y, data.z);
      mesh.rotation.set(data.rx, data.ry, 0);
      
      // Add a thin glowing golden frame around the plane
      const edges = new THREE.EdgesGeometry(geom);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xffd700,
        linewidth: 2,
        transparent: true,
        opacity: 0.4
      });
      const frame = new THREE.LineSegments(edges, lineMat);
      mesh.add(frame);
      
      scene.add(mesh);
      floatingPlanes.push({
        mesh: mesh,
        baseX: data.x,
        baseY: data.y,
        baseRotationX: data.rx,
        baseRotationY: data.ry
      });
    }, undefined, (err) => {
      console.warn("Failed to load image texture, using fallback solid color plane", err);
      // Fallback in case textures don't load
      const geom = new THREE.PlaneGeometry(7.2, 4.05);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x021a15,
        roughness: 0.5,
        metalness: 0.5,
        transparent: true,
        opacity: 0.7
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(data.x, data.y, data.z);
      mesh.rotation.set(data.rx, data.ry, 0);
      scene.add(mesh);
      floatingPlanes.push({
        mesh: mesh,
        baseX: data.x,
        baseY: data.y,
        baseRotationX: data.rx,
        baseRotationY: data.ry
      });
    });
  });
}

/* --- GSAP SCROLLTRIGGER ANIMATION --- */
function setupGSAP() {
  gsap.registerPlugin(ScrollTrigger);

  // Fade-in animations for HTML glass content boxes
  const animElements = document.querySelectorAll('.fade-in');
  animElements.forEach((el) => {
    gsap.fromTo(el, 
      { opacity: 0, y: 40 },
      {
        opacity: 1, 
        y: 0,
        duration: 1.2,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          toggleActions: "play none none reverse"
        }
      }
    );
  });

  // Camera Fly-Through / Scroll Parallax
  // As the user scrolls, the camera pushes forward inside the particle cloud
  gsap.to(camera.position, {
    z: -70, // Push camera forward past all floating cards
    ease: "none",
    scrollTrigger: {
      trigger: ".app-container",
      start: "top top",
      end: "bottom bottom",
      scrub: 1.2 // High smoothing factor
    }
  });
  
  // Rotate the camera slightly on scroll to add cinematic dynamic angles
  gsap.to(camera.rotation, {
    z: -Math.PI * 0.15,
    ease: "none",
    scrollTrigger: {
      trigger: ".app-container",
      start: "top top",
      end: "bottom bottom",
      scrub: 1.5
    }
  });

  // Hero Section Elements Fade-Out
  gsap.to(".hero-overlay-text", {
    opacity: 0,
    y: -80,
    ease: "power2.inOut",
    scrollTrigger: {
      trigger: ".hero",
      start: "top top",
      end: "bottom 30%",
      scrub: true
    }
  });

  // Shrink/fade the central moon element as the user scrolls away from the Hero section
  if (centralObject) {
    gsap.to(centralObject.scale, {
      x: 0.1,
      y: 0.1,
      z: 0.1,
      ease: "power2.in",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom 40%",
        scrub: true
      }
    });
  }
}

/* --- ANIMATION LOOP --- */
let time = 0;
function animate() {
  requestAnimationFrame(animate);
  time += 0.005;

  // 1. Rotate central 3D crescent/mandala
  if (centralObject) {
    centralObject.rotation.y += 0.008;
    centralObject.rotation.x = Math.sin(time) * 0.15;
    
    // Pulse central object scale slightly
    const pulseFactor = 1 + Math.sin(time * 3) * 0.03;
    // Central object scale is primarily controlled by ScrollTrigger, so only pulse if near top
    if (camera.position.z > 0) {
      centralObject.scale.set(pulseFactor, pulseFactor, pulseFactor);
    }
  }

  // 2. Mouse inertia / easing
  mouse.x += (mouse.targetX - mouse.x) * 0.08;
  mouse.y += (mouse.targetY - mouse.y) * 0.08;

  // 3. Move camera slightly based on mouse (Parallax)
  // Combine scroll camera position with tiny mouse offsets
  camera.position.x += (mouse.x * 2.5 - camera.position.x) * 0.05;
  camera.position.y += (mouse.y * 2.5 - camera.position.y) * 0.05;
  camera.lookAt(new THREE.Vector3(0, 0, camera.position.z - 10));

  // 4. Animate floating cards with responsive tilting
  floatingPlanes.forEach((card) => {
    // Add tiny passive drift
    const driftY = Math.sin(time * 2 + card.mesh.position.z) * 0.1;
    card.mesh.position.y = card.baseY + driftY;
    
    // Tilt mesh based on mouse
    card.mesh.rotation.y = card.baseRotationY + (mouse.x * 0.25);
    card.mesh.rotation.x = card.baseRotationX - (mouse.y * 0.2);
  });

  // 5. Update Background Particles (Noor golden dust)
  const posArr = particlePositions;
  const speeds = particleSystem.userData.speeds;
  
  // Project mouse into 3D Space (approximating mouse depth)
  // Using simplified vector arithmetic since projection is clean enough for particle repulsion
  const mouse3D = new THREE.Vector3(mouse.x * 12, mouse.y * 8, camera.position.z - 6);

  for (let i = 0; i < PARTICLES_COUNT; i++) {
    const px = posArr[i * 3];
    const py = posArr[i * 3 + 1];
    const pz = posArr[i * 3 + 2];
    
    // Default drift (drifts forward in Z)
    posArr[i * 3 + 2] += speeds[i] * 0.02; // Particles float towards camera
    
    // Loop particles if they pass the camera
    if (posArr[i * 3 + 2] > camera.position.z + 5) {
      posArr[i * 3 + 2] = camera.position.z - DUST_BOUNDS.z; // Send back to tunnel start
      posArr[i * 3] = (Math.random() - 0.5) * DUST_BOUNDS.x;
      posArr[i * 3 + 1] = (Math.random() - 0.5) * DUST_BOUNDS.y;
    }
    
    // Add Brownian noise drift
    posArr[i * 3] += Math.sin(time + i) * 0.003;
    posArr[i * 3 + 1] += Math.cos(time + i) * 0.003;

    // Repulsion physics from mouse
    const dx = px - mouse3D.x;
    const dy = py - mouse3D.y;
    const dz = pz - mouse3D.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    const repulsionRadiusSq = 25; // 5 units radius

    if (distSq < repulsionRadiusSq) {
      const dist = Math.sqrt(distSq);
      const force = (1.0 - dist / 5.0) * 0.08; // Stronger repulsion the closer it is
      posArr[i * 3] += (dx / dist) * force;
      posArr[i * 3 + 1] += (dy / dist) * force;
    } else {
      // Gently spring back to natural track
      const origX = originalPositions[i * 3];
      const origY = originalPositions[i * 3 + 1];
      
      posArr[i * 3] += (origX - posArr[i * 3]) * 0.005;
      posArr[i * 3 + 1] += (origY - posArr[i * 3 + 1]) * 0.005;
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
  
  // Tactical short click for buttons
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
  
  // Rich woodblock / bell resonance for Tasbih count clicks
  playTasbih() {
    this.init();
    if (!this.ctx) return;
    
    const now = this.ctx.currentTime;
    
    // Fundamental tone
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(440, now); // A4 note
    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc1.start(now);
    osc1.stop(now + 0.25);
    
    // Higher ringing tone for premium feel
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now); // A5 overtone
    gain2.gain.setValueAtTime(0.05, now);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc2.start(now);
    osc2.stop(now + 0.18);
  },
  
  // Uplifting multi-tonal chime sweep for opening details
  playChime() {
    this.init();
    if (!this.ctx) return;
    
    const now = this.ctx.currentTime;
    // Pentatonic scale sweep for harmony (C5, D5, G5, A5, C6)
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
  
  // High-frequency tick for UI hover states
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
    
    gainNode.gain.setValueAtTime(0.008, now); // Extremely subtle
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    
    osc.start(now);
    osc.stop(now + 0.02);
  },
  
  // Gentle melodic slide for tabs switching
  playTab() {
    this.init();
    if (!this.ctx) return;
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(293.66, now); // D4
    osc.frequency.linearRampToValueAtTime(392.00, now + 0.12); // G4
    
    gainNode.gain.setValueAtTime(0.05, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    
    osc.start(now);
    osc.stop(now + 0.12);
  }
};

// Vibrate helper for mobile touch haptic response
function triggerHaptic(duration = 15) {
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate(duration);
    } catch (e) {
      // Swallowed silently (user gestures / browser permissions block this sometimes)
    }
  }
}

/* --- CONTENT LOGIC (FILTERING, SEARCH & RENDER) --- */
let activeTab = 'verses'; // 'verses', 'duas', 'hadiths'
let activeCategory = 'all';

function setupUIHandlers() {
  renderDatabase();

  // Initialize Audio Context on first interaction
  const triggerAudioInit = () => {
    SoundManager.init();
    document.removeEventListener('click', triggerAudioInit);
    document.removeEventListener('touchstart', triggerAudioInit);
  };
  document.addEventListener('click', triggerAudioInit);
  document.addEventListener('touchstart', triggerAudioInit);

  // Navigation Links smooth scroll
  document.querySelectorAll('.nav-links a, .hero-btn, .nav-logo').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      SoundManager.playTap();
      triggerHaptic(12);
      
      const targetId = this.getAttribute('href');
      if (targetId && targetId.startsWith('#')) {
        const targetSection = document.querySelector(targetId);
        if (targetSection) {
          targetSection.scrollIntoView({ behavior: 'smooth' });
        }
      }
    });
    anchor.addEventListener('mouseenter', () => SoundManager.playHover());
  });

  // Tab Buttons (Verses, Duas, Hadiths)
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      SoundManager.playTab();
      triggerHaptic(18);
      
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      activeTab = this.dataset.tab;
      activeCategory = 'all';
      
      // Update sidebar category active button
      document.querySelectorAll('.category-btn').forEach(b => {
        if (b.dataset.cat === 'all') b.classList.add('active');
        else b.classList.remove('active');
      });
      
      renderCategoriesList();
      renderDatabase();
    });
    btn.addEventListener('mouseenter', () => SoundManager.playHover());
  });

  // Sidebar Categories (dynamically filtered)
  renderCategoriesList();

  // Search Input
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', renderDatabase);
  }

  // 3D Object Switcher (Crescent / Mandala)
  document.querySelectorAll('.config-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      SoundManager.playTap();
      triggerHaptic(15);
      
      document.querySelectorAll('.config-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      currentVisualType = this.dataset.type;
      createCentralObject();
    });
    btn.addEventListener('mouseenter', () => SoundManager.playHover());
  });

  // Tasbih Counter Logic
  const tasbihSphere = document.getElementById('tasbih-clicker');
  const countEl = document.getElementById('tasbih-count');
  let currentCount = 0;

  tasbihSphere.addEventListener('click', () => {
    currentCount++;
    countEl.textContent = currentCount;
    SoundManager.playTasbih();
    triggerHaptic(30); // Deep tactile vibration
    
    // Soft scale-up animation of the container
    gsap.fromTo(tasbihSphere, 
      { scale: 0.94 }, 
      { scale: 1, duration: 0.15, ease: "power2.out" }
    );
  });

  document.getElementById('tasbih-reset').addEventListener('click', () => {
    SoundManager.playTap();
    triggerHaptic(20);
    currentCount = 0;
    countEl.textContent = currentCount;
  });
  document.getElementById('tasbih-reset').addEventListener('mouseenter', () => SoundManager.playHover());

  // Dhikr Options
  document.querySelectorAll('.dhikr-option').forEach(option => {
    option.addEventListener('click', function() {
      SoundManager.playTap();
      triggerHaptic(15);
      document.querySelectorAll('.dhikr-option').forEach(opt => opt.classList.remove('active'));
      this.classList.add('active');
      // Reset counter on dhikr change
      currentCount = 0;
      countEl.textContent = currentCount;
    });
    option.addEventListener('mouseenter', () => SoundManager.playHover());
  });

  // Modal handlers
  document.getElementById('modal-close').addEventListener('click', () => {
    SoundManager.playTap();
    triggerHaptic(10);
    closeModal();
  });
  document.getElementById('modal-close').addEventListener('mouseenter', () => SoundManager.playHover());
  
  document.getElementById('detail-modal').addEventListener('click', (e) => {
    if (e.target.id === 'detail-modal') {
      SoundManager.playTap();
      triggerHaptic(10);
      closeModal();
    }
  });

  // Initialize Adhkar, Surah Mulk, and Heart Companion
  initAdhkarPortal();
  initSurahMulkReader();
  initHeartCompanion();
}

// Generate category list based on current active tab
function renderCategoriesList() {
  const container = document.getElementById('category-list');
  if (!container) return;
  container.innerHTML = '';
  
  const items = window.islamicDatabase[activeTab];
  const counts = { all: items.length };
  
  items.forEach(item => {
    counts[item.category] = (counts[item.category] || 0) + 1;
  });
  
  Object.keys(counts).forEach(cat => {
    const btn = document.createElement('button');
    btn.className = `category-btn ${activeCategory === cat ? 'active' : ''}`;
    btn.dataset.cat = cat;
    
    // Capitalize first letter
    const label = cat === 'all' ? 'All Themes' : cat.charAt(0).toUpperCase() + cat.slice(1);
    btn.innerHTML = `
      <span>${label}</span>
      <span class="category-count">${counts[cat]}</span>
    `;
    
    btn.addEventListener('click', function() {
      SoundManager.playTap();
      triggerHaptic(12);
      document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      activeCategory = this.dataset.cat;
      renderDatabase();
    });
    btn.addEventListener('mouseenter', () => SoundManager.playHover());
    
    container.appendChild(btn);
  });
}

function renderDatabase() {
  const grid = document.getElementById('cards-grid');
  if (!grid) return;
  grid.innerHTML = '';
  
  const searchQuery = document.getElementById('search-input').value.toLowerCase();
  const items = window.islamicDatabase[activeTab];
  
  const filtered = items.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesSearch = item.title.toLowerCase().includes(searchQuery) ||
                          (item.translation && item.translation.toLowerCase().includes(searchQuery)) ||
                          (item.arabic && item.arabic.includes(searchQuery));
    return matchesCategory && matchesSearch;
  });
  
  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--color-text-muted);">
        <p>No results found matching your search.</p>
      </div>
    `;
    return;
  }
  
  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'glass-panel interactive-card';
    
    let contentSnippet = '';
    if (item.arabic) {
      contentSnippet = `<p class="card-arabic">${item.arabic}</p><p class="card-translation">${item.translation}</p>`;
    } else {
      contentSnippet = `<p class="card-translation">${item.translation}</p>`;
    }
    
    card.innerHTML = `
      <div>
        <div class="card-tag">${item.category}</div>
        <h4 style="font-family: var(--font-title); font-size: 1.1rem; color: var(--color-gold); margin-bottom: 1rem;">${item.title}</h4>
        ${contentSnippet}
      </div>
      <div class="card-footer">
        <span class="card-ref">${item.number || item.reference}</span>
        <button class="card-action-btn">
          Explore Details
          <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"></path></svg>
        </button>
      </div>
    `;
    
    card.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(22);
      showDetails(item);
    });
    card.addEventListener('mouseenter', () => SoundManager.playHover());
    grid.appendChild(card);
  });
}

/* --- DETAIL MODAL LOGIC & AUDIO PLAYER --- */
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

  const tagMapping = {
    verses: 'Verse',
    duas: 'Dua',
    hadiths: 'Hadith',
    calmHearts: 'Comfort',
    rewardDuas: 'Great Reward',
    names: "Allah's Name",
    reflections: 'Spiritual Reflection'
  };
  tag.textContent = customTag || tagMapping[activeTab] || activeTab.slice(0, -1);
  title.textContent = item.title;
  arabic.textContent = item.arabic || '';
  translit.textContent = item.transliteration || '';
  translation.textContent = item.translation || '';
  ref.textContent = item.reference || item.number;

  // Handle significance section if present
  if (item.significance) {
    significance.style.display = 'block';
    significance.innerHTML = `<strong>Reward / Significance:</strong><br>${item.significance}`;
  } else {
    significance.style.display = 'none';
  }

  // Handle audio player
  if (item.audioUrl) {
    audioBtn.style.display = 'flex';
    updateAudioBtnState(item.id);
    
    // Rebind Audio button click
    audioBtn.onclick = (e) => {
      e.stopPropagation();
      toggleAudio(item.audioUrl, item.id, item.title, item.reference);
    };
  } else {
    audioBtn.style.display = 'none';
  }

  modal.classList.add('active');
}

function closeModal() {
  document.getElementById('detail-modal').classList.remove('active');
}

// Audio player controls
function toggleAudio(url, id, title, reference) {
  SoundManager.playTap();
  triggerHaptic(15);
  const audioBtn = document.getElementById('modal-audio-btn');
  const toast = document.getElementById('audio-toast');
  const toastTitle = document.getElementById('toast-title');
  const toastSub = document.getElementById('toast-sub');
  
  if (activeAudio && activeAudioId === id) {
    // Already loaded, toggle play/pause
    if (activeAudio.paused) {
      activeAudio.play();
      audioBtn.classList.add('playing');
      audioBtn.innerHTML = `
        <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
        Pause Recitation
      `;
      toast.classList.add('active');
    } else {
      activeAudio.pause();
      audioBtn.classList.remove('playing');
      audioBtn.innerHTML = `
        <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
        Listen Recitation
      `;
    }
  } else {
    // New audio track
    if (activeAudio) {
      activeAudio.pause();
    }
    
    // Visual indicators
    audioBtn.classList.add('playing');
    audioBtn.innerHTML = `
      <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
      Pause Recitation
    `;
    
    toastTitle.textContent = title;
    toastSub.textContent = reference;
    toast.classList.add('active');
    
    activeAudio = new Audio(url);
    activeAudioId = id;
    
    activeAudio.play();
    
    // Track finishes
    activeAudio.onended = () => {
      audioBtn.classList.remove('playing');
      audioBtn.innerHTML = `
        <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
        Listen Recitation
      `;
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
    audioBtn.innerHTML = `
      <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
      Pause Recitation
    `;
  } else {
    audioBtn.classList.remove('playing');
    audioBtn.innerHTML = `
      <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
      Listen Recitation
    `;
  }
}

// Global player Close
document.getElementById('toast-close').addEventListener('click', () => {
  SoundManager.playTap();
  triggerHaptic(10);
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
    activeAudioId = null;
  }
  document.getElementById('audio-toast').classList.remove('active');
  
  // If modal is currently showing the active track, update its play btn
  const modal = document.getElementById('detail-modal');
  if (modal.classList.contains('active')) {
    document.getElementById('modal-audio-btn').classList.remove('playing');
    document.getElementById('modal-audio-btn').innerHTML = `
      <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
      Listen Recitation
    `;
  }
});

/* --- 3D ADHKAR PORTAL IMPLEMENTATION --- */
function initAdhkarPortal() {
  const morningList = document.getElementById('morning-adhkar-list');
  const eveningList = document.getElementById('evening-adhkar-list');
  const flipToEvening = document.getElementById('flip-to-evening');
  const flipToMorning = document.getElementById('flip-to-morning');
  const card3D = document.getElementById('adhkar-card-3d');
  
  if (window.islamicDatabase && window.islamicDatabase.adhkar) {
    if (morningList) renderAdhkarList(window.islamicDatabase.adhkar.morning, morningList);
    if (eveningList) renderAdhkarList(window.islamicDatabase.adhkar.evening, eveningList);
  }
  
  if (flipToEvening && card3D) {
    flipToEvening.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(25);
      card3D.classList.add('flipped');
    });
  }
  
  if (flipToMorning && card3D) {
    flipToMorning.addEventListener('click', () => {
      SoundManager.playChime();
      triggerHaptic(25);
      card3D.classList.remove('flipped');
    });
  }
}

function renderAdhkarList(data, container) {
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
    
    // Attach Counter Increment Logic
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
          SoundManager.playChime(); // Satisfying bell sweep on finish
          triggerHaptic(35); // Strong haptic bump
        } else {
          SoundManager.playTasbih(); // Clean woodblock tick
          triggerHaptic(20);
        }
      } else {
        // Reset counter on tapping completed button again
        count = 0;
        counterVal.textContent = count;
        counterBtn.classList.remove('completed');
        SoundManager.playTap();
        triggerHaptic(15);
      }
    });
    
    counterBtn.addEventListener('mouseenter', () => SoundManager.playHover());
    
    // Tap on Adhkar Row text to open full details modal!
    const rowInfo = row.querySelector('.adhkar-row-info');
    rowInfo.addEventListener('click', (e) => {
      SoundManager.playChime();
      triggerHaptic(22);
      showDetails(item, 'Dua / Dhikr');
    });
    rowInfo.addEventListener('mouseenter', () => SoundManager.playHover());
    
    container.appendChild(row);
  });
}

/* --- SURAH MULK READER IMPLEMENTATION --- */
function initSurahMulkReader() {
  const container = document.getElementById('mulk-verses-list');
  if (!container) return;
  container.innerHTML = '';
  
  const verses = window.islamicDatabase ? window.islamicDatabase.surahMulk : null;
  if (!verses) return;
  
  verses.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'mulk-verse-row';
    
    row.innerHTML = `
      <div class="mulk-verse-meta">
        <div class="mulk-verse-num">${item.v}</div>
        <button class="mulk-verse-play-btn" id="play-mulk-${item.v}" title="Listen to Verse ${item.v}">
          <svg style="width: 20px; height: 20px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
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
      toggleMulkAudio(audioUrl, `mulk-${item.v}`, `Surah Al-Mulk - Verse ${item.v}`, `Chapter 67 [Verse ${item.v}]`, playBtn);
    });
    
    playBtn.addEventListener('mouseenter', () => SoundManager.playHover());
    
    container.appendChild(row);
  });
  
  // Full Surah Play Button
  const fullPlayBtn = document.getElementById('mulk-play-full');
  const fullAudioUrl = 'https://server8.mp3quran.net/afs/067.mp3'; // High-quality Alafasy full recitation
  
  if (fullPlayBtn) {
    fullPlayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMulkAudio(fullAudioUrl, 'mulk-full', 'Surah Al-Mulk (Full Recitation)', 'Chapter 67 [Complete]', fullPlayBtn);
    });
    fullPlayBtn.addEventListener('mouseenter', () => SoundManager.playHover());
  }
}

// Track currently active play button in Surah Al-Mulk to update icons dynamically
let activeMulkPlayBtn = null;

function toggleMulkAudio(url, id, title, reference, playBtn) {
  // If we clicked a new button, reset the old button's visual state
  if (activeMulkPlayBtn && activeMulkPlayBtn !== playBtn) {
    resetMulkPlayBtnIcon(activeMulkPlayBtn);
  }
  
  toggleAudio(url, id, title, reference);
  
  // Track button reference
  activeMulkPlayBtn = playBtn;
  
  // Update icon based on current playback state
  setTimeout(() => {
    if (activeAudio && activeAudioId === id && !activeAudio.paused) {
      setMulkPlayBtnIcon(playBtn, true);
    } else {
      setMulkPlayBtnIcon(playBtn, false);
    }
  }, 100);
  
  // Re-hook audio end and play status to sync playBtn icons
  if (activeAudio) {
    const originalOnEnded = activeAudio.onended;
    activeAudio.onended = () => {
      if (originalOnEnded) originalOnEnded();
      resetMulkPlayBtnIcon(playBtn);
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
      <svg style="width: 20px; height: 20px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5"></path></svg>
    ` : `
      <svg style="width: 20px; height: 20px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
    `;
    if (isPlaying) btn.classList.add('playing');
    else btn.classList.remove('playing');
  }
}

function resetMulkPlayBtnIcon(btn) {
  setMulkPlayBtnIcon(btn, false);
}

/* --- SPIRITUAL HEART COMPANION IMPLEMENTATION --- */
function initHeartCompanion() {
  const prescriptionPanel = document.getElementById('prescription-panel');
  if (!prescriptionPanel) return;
  
  const buttons = document.querySelectorAll('.heart-state-btn');
  let activeState = 'grief';
  
  function renderPrescription(stateKey) {
    const data = window.islamicDatabase.heartPrescriptions[stateKey];
    if (!data) return;
    
    // Stop any existing prescription audio
    if (activeAudio && activeAudioId && activeAudioId.startsWith('prescription-')) {
      activeAudio.pause();
      activeAudio = null;
      activeAudioId = null;
    }
    
    let adviceArabicHtml = '';
    if (data.propheticAdvice.arabic) {
      adviceArabicHtml = `<p class="prescription-arabic" style="font-size: 1.8rem; line-height: 1.6; margin-bottom: 0.5rem; margin-top: 0.5rem;">${data.propheticAdvice.arabic}</p>`;
    }
    
    prescriptionPanel.innerHTML = `
      <div class="prescription-header">
        <span class="prescription-badge">Divine Cure</span>
        <h3 class="prescription-title">${data.state}</h3>
      </div>

      <div class="prescription-section">
        <div class="prescription-section-title">
          <span>📖 The Quranic Remedy</span>
          <button class="prescription-play-btn" id="play-remedy-audio">
            <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
            Play Recitation
          </button>
        </div>
        <p class="prescription-arabic">${data.remedy.arabic}</p>
        <p class="prescription-translation">"${data.remedy.translation}"</p>
        <span class="prescription-ref">— ${data.remedy.reference}</span>
      </div>

      <div class="prescription-section">
        <div class="prescription-section-title">
          <span>🤝 Prophetic Counsel</span>
        </div>
        ${adviceArabicHtml}
        <p class="prescription-translation" style="font-weight: 300;">${data.propheticAdvice.text}</p>
        <span class="prescription-ref">— ${data.propheticAdvice.reference}</span>
      </div>

      <div class="prescription-section">
        <div class="prescription-section-title">
          <span>✨ Divine Attribute to Invoke</span>
        </div>
        <div class="prescription-name-title">
          <strong>${data.divineName.name}</strong>
          <span class="prescription-name-arabic">${data.divineName.arabic}</span>
        </div>
        <p class="prescription-translation"><em>Meaning:</em> ${data.divineName.meaning}</p>
        <p class="prescription-translation" style="margin-top: 0.5rem; color: var(--color-gold-dim);"><em>How to Apply:</em> ${data.divineName.application}</p>
      </div>

      <div class="prescription-section prescription-action-box">
        <div class="prescription-section-title" style="color: var(--color-emerald); margin-bottom: 0.5rem;">
          <span>✅ Your Practical Action Plan</span>
        </div>
        <p class="prescription-translation" style="color: var(--color-text-light); font-weight: 400;">${data.actionPlan}</p>
      </div>
    `;
    
    // Wire play audio button
    const playBtn = document.getElementById('play-remedy-audio');
    if (playBtn && data.remedy.audioUrl) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        
        const trackingId = `prescription-${stateKey}`;
        
        // If it's already playing, pause it
        if (activeAudio && activeAudioId === trackingId) {
          activeAudio.pause();
          activeAudio = null;
          activeAudioId = null;
          playBtn.classList.remove('playing');
          playBtn.innerHTML = `
            <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
            Play Recitation
          `;
          return;
        }
        
        // Stop any other active audio
        if (activeAudio) {
          activeAudio.pause();
          // Reset other play button icons if needed
          document.querySelectorAll('.prescription-play-btn').forEach(btn => {
            btn.classList.remove('playing');
            btn.innerHTML = `
              <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
              Play Recitation
            `;
          });
        }
        
        SoundManager.playChime();
        triggerHaptic(20);
        
        // Play audio
        activeAudio = new Audio(data.remedy.audioUrl);
        activeAudioId = trackingId;
        activeAudio.play().then(() => {
          playBtn.classList.add('playing');
          playBtn.innerHTML = `
            <svg style="width: 14px; height: 14px;" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path></svg>
            Pause Recitation
          `;
        }).catch(err => console.log("Audio failed", err));
        
        activeAudio.onended = () => {
          activeAudio = null;
          activeAudioId = null;
          playBtn.classList.remove('playing');
          playBtn.innerHTML = `
            <svg style="width: 14px; height: 14px;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"></path></svg>
            Play Recitation
          `;
        };
      });
      
      playBtn.addEventListener('mouseenter', () => SoundManager.playHover());
    }
  }
  
  // Attach button events
  buttons.forEach(btn => {
    btn.addEventListener('click', function() {
      if (this.classList.contains('active')) return;
      
      SoundManager.playTap();
      triggerHaptic(15);
      
      buttons.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      activeState = this.dataset.state;
      
      // Animate transition using GSAP
      gsap.fromTo(prescriptionPanel, 
        { opacity: 0, y: 15 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }
      );
      
      renderPrescription(activeState);
    });
    btn.addEventListener('mouseenter', () => SoundManager.playHover());
  });
  
  // Initial render
  renderPrescription(activeState);
}

/* --- PRIVATE ADMIN ANALYTICS, PRESENCE & DEVICE TRACKING --- */
function initAnalytics() {
  const adminDashboard = document.getElementById('admin-dashboard');
  const activeUsersCount = document.getElementById('active-users-count');
  const totalVisitsCount = document.getElementById('total-visits-count');
  const dbStatusLbl = document.getElementById('db-status-lbl');
  const adminDeviceList = document.getElementById('admin-device-list');
  
  const toggleSetupBtn = document.getElementById('toggle-setup-btn');
  const setupPanel = document.getElementById('setup-panel');
  const firebaseConfigInput = document.getElementById('firebase-config-input');
  
  const saveConfigBtn = document.getElementById('save-config-btn');
  const resetConfigBtn = document.getElementById('reset-config-btn');
  
  const closeDashboardBtn = document.getElementById('close-dashboard-btn');
  const adminCloseBtn = document.getElementById('admin-close-btn');

  if (!adminDashboard) return; // Prevent crashes if loaded in portals without GUI

  // 1. Logo Click Counter for Easter Egg activation (5 clicks)
  let logoClicks = 0;
  let lastLogoClickTime = 0;
  const navLogo = document.querySelector('.nav-logo');
  if (navLogo) {
    navLogo.addEventListener('click', (e) => {
      const now = Date.now();
      if (now - lastLogoClickTime > 2000) {
        logoClicks = 0;
      }
      logoClicks++;
      lastLogoClickTime = now;
      
      if (logoClicks >= 5) {
        e.preventDefault();
        logoClicks = 0;
        window.location.hash = '#admin';
      }
    });
  }

  // 2. Hash Change Handler to toggle dashboard visibility
  function checkHash() {
    if (window.location.hash === '#admin') {
      adminDashboard.classList.add('active');
      SoundManager.playChime();
    } else {
      adminDashboard.classList.remove('active');
    }
  }
  window.addEventListener('hashchange', checkHash);
  checkHash(); // Run on initial load

  // Close dashboard actions
  const closeActions = [closeDashboardBtn, adminCloseBtn];
  closeActions.forEach(btn => {
    if (btn) {
      btn.addEventListener('click', () => {
        window.location.hash = '';
        SoundManager.playTap();
      });
    }
  });

  // Setup panel toggle
  if (toggleSetupBtn && setupPanel) {
    toggleSetupBtn.addEventListener('click', () => {
      setupPanel.classList.toggle('active');
      SoundManager.playTap();
    });
  }

  // Configuration Save
  if (saveConfigBtn) {
    saveConfigBtn.addEventListener('click', () => {
      const rawVal = firebaseConfigInput.value.trim();
      if (!rawVal) return;
      try {
        const parsed = JSON.parse(rawVal);
        if (!parsed.databaseURL) {
          alert("Error: Invalid Firebase Configuration. Missing 'databaseURL'.");
          return;
        }
        localStorage.setItem('noor_firebase_config', JSON.stringify(parsed));
        SoundManager.playChime();
        alert("Configuration Saved Successfully! Reloading to establish sync...");
        location.reload();
      } catch (err) {
        alert("Error parsing JSON configuration. Please ensure it is valid JSON.");
      }
    });
  }

  // Configuration Reset
  if (resetConfigBtn) {
    resetConfigBtn.addEventListener('click', () => {
      if (confirm("Are you sure you want to reset and delete cloud database configurations? This will return the dashboard to local sandbox mode.")) {
        localStorage.removeItem('noor_firebase_config');
        SoundManager.playTap();
        alert("Configuration reset. Reloading...");
        location.reload();
      }
    });
  }

  // 3. Database Sync, Presence & User Agent Tracking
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
    if (firebaseConfigInput) {
      firebaseConfigInput.value = JSON.stringify(firebaseConfig, null, 2);
    }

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

        db.ref('stats/totalVisits').on('value', (snap) => {
          if (totalVisitsCount) totalVisitsCount.textContent = snap.val() || 1;
        });

        db.ref('presence').on('value', (snap) => {
          const count = snap.numChildren() || 1;
          if (activeUsersCount) activeUsersCount.textContent = count;
          
          if (adminDeviceList) {
            adminDeviceList.innerHTML = '';
            let hasDevices = false;
            snap.forEach((child) => {
              const data = child.val();
              const isMe = child.key === sessionId;
              hasDevices = true;
              
              const item = document.createElement('div');
              item.className = 'device-item';
              item.innerHTML = `
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                  <span style="font-size: 1.1rem;">${data.os === 'iOS' || data.os === 'Android' ? '📱' : '💻'}</span>
                  <div>
                    <div style="font-weight: 600; color: #ffffff;">${data.device || 'Unknown Device'}</div>
                    <div style="font-size: 0.75rem; color: var(--color-text-muted);">${data.os || 'Unknown OS'} ${isMe ? '(You)' : ''}</div>
                  </div>
                </div>
                <span style="font-size: 0.75rem; color: var(--color-emerald); background: rgba(16, 185, 129, 0.1); padding: 0.2rem 0.5rem; border-radius: 4px;">Active Now</span>
              `;
              adminDeviceList.appendChild(item);
            });
            
            if (!hasDevices) {
              adminDeviceList.innerHTML = '<div style="font-size: 0.85rem; color: var(--color-text-muted); text-align: center; padding: 1.5rem;">No active readers online.</div>';
            }
          }
        });

        if (dbStatusLbl) {
          dbStatusLbl.className = 'status-indicator live';
          dbStatusLbl.innerHTML = '<span>● Sync Mode (Cloud)</span>';
        }
      })
      .catch((err) => {
        console.error("Firebase load error: ", err);
        runSandboxMode();
      });
  } else {
    runSandboxMode();
  }

  function runSandboxMode() {
    let localVisits = localStorage.getItem('noor_local_visits');
    const hasVisited = sessionStorage.getItem('noor_local_counted');
    
    if (!localVisits) {
      localVisits = 0;
    } else {
      localVisits = parseInt(localVisits);
    }

    if (!hasVisited) {
      localVisits += 1;
      localStorage.setItem('noor_local_visits', localVisits);
      sessionStorage.setItem('noor_local_counted', 'true');
    }

    if (totalVisitsCount) totalVisitsCount.textContent = localVisits || 1;
    if (activeUsersCount) activeUsersCount.textContent = "1 (You)";
    
    if (dbStatusLbl) {
      dbStatusLbl.className = 'status-indicator sandbox';
      dbStatusLbl.innerHTML = '<span>● Sandbox Mode (Local)</span>';
    }

    if (adminDeviceList) {
      const deviceData = getDeviceDetails();
      adminDeviceList.innerHTML = `
        <div class="device-item">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span style="font-size: 1.1rem;">${deviceData.os === 'iOS' || deviceData.os === 'Android' ? '📱' : '💻'}</span>
            <div>
              <div style="font-weight: 600; color: #ffffff;">${deviceData.model}</div>
              <div style="font-size: 0.75rem; color: var(--color-text-muted);">${deviceData.os} OS (You)</div>
            </div>
          </div>
          <span style="font-size: 0.75rem; color: var(--color-emerald); background: rgba(16, 185, 129, 0.1); padding: 0.2rem 0.5rem; border-radius: 4px;">Active Now</span>
        </div>
      `;
    }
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
