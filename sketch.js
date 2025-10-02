let img, originalPixels;
let currentFormat = 'instagram-post';
let patternDensity = 40;
let patternScale = 1.0;
let offsetX = 0, offsetY = 0;
let isDragging = false;
let currentStyle = 0;
let joySize = 100;
let joystickBase, joystickKnob;
let userZoom = 1.0;
let maxOffsetX = 0, maxOffsetY = 0;
let backgroundColor = [0, 0, 0];
let xColor = null;

// Export: kolikrát větší rozlišení než na obrazovce
const EXPORT_SCALE = 8;

// Fonty Neue Haas Grotesk Display Round
let nhgRegular, nhgMedium, nhgBold;

// Tři varianty X
const X_STYLES = [
  { name: 'X REGULAR', draw: (x, y, s, w, g) => {
    g.push();
    g.textFont(nhgRegular);
    g.textAlign(CENTER, CENTER);
    g.textSize(s * 2);
    g.noStroke();
    g.text('X', x, y);
    g.pop();
  }},
  { name: 'X MEDIUM', draw: (x, y, s, w, g) => {
    g.push();
    g.textFont(nhgMedium);
    g.textAlign(CENTER, CENTER);
    g.textSize(s * 2);
    g.noStroke();
    g.text('X', x, y);
    g.pop();
  }},
  { name: 'X BOLD', draw: (x, y, s, w, g) => {
    g.push();
    g.textFont(nhgBold);
    g.textAlign(CENTER, CENTER);
    g.textSize(s * 2);
    g.noStroke();
    g.text('X', x, y);
    g.pop();
  }}
];

// Poměrově zmenšené formáty (0.4x původní velikosti)
const FORMAT_SCALE = 0.4;
const FORMATS = {
  'instagram-post': [Math.round(1080 * FORMAT_SCALE), Math.round(1080 * FORMAT_SCALE)],
  'instagram-story': [Math.round(1080 * FORMAT_SCALE), Math.round(1920 * FORMAT_SCALE)],
  'facebook-post': [Math.round(1200 * FORMAT_SCALE), Math.round(1200 * FORMAT_SCALE)]
};

// Barvy křížků: červená, bílá
const PATTERN_COLORS = [
  [255, 0, 0],
  [255, 255, 255]
];

function preload() {
  img = loadImage('bytost_foto01.jpeg');
  nhgRegular = loadFont('neuehaasgrotdispround-55roman-trial.otf');
  nhgMedium  = loadFont('neuehaasgrotdispround-65medium-trial.otf');
  nhgBold    = loadFont('neuehaasgrotdispround-75bold-trial.otf');
}

function setup() {
  createCanvas(...FORMATS[currentFormat]);
  setupUI();
  processImage();
  noLoop();
}

function setupUI() {
  // Panel s formátovými tlačítky v jednom řádku
  let formatPanel = createDiv().id('format-panel');
  formatPanel.style('display', 'flex');
  formatPanel.style('gap', '12px');
  formatPanel.style('position', 'fixed');
  formatPanel.style('top', '20px');
  formatPanel.style('left', '20px');
  formatPanel.style('z-index', '100');
  [
    {key: 'instagram-post', label: 'INSTAGRAM POST'},
    {key: 'instagram-story', label: 'INSTAGRAM STORY'},
    {key: 'facebook-post', label: 'FACEBOOK POST'}
  ].forEach(f => {
    let btn = createButton(f.label)
      .parent(formatPanel)
      .mousePressed(() => changeFormat(f.key))
      .class('format-btn');
  });

  // Větší mezera pod formátovými tlačítky
  let formatSpacer = createDiv().id('format-spacer');
  formatSpacer.style('height', '38px');
  formatSpacer.parent(document.body);

  // Panel s ovládacími prvky
  let controlPanel = createDiv().id('control-panel');
  
  createSliderWithLabel('HUSTOTA', 20, 200, patternDensity, 0.5, v => {
    patternDensity = v;
    redraw();
  }).parent(controlPanel);
  createSliderWithLabel('VELIKOST', 0.5, 2, 1, 0.1, v => {
    patternScale = v;
    redraw();
  }).parent(controlPanel);

  createSliderWithLabel('ZOOM', 0.1, 3, 1, 0.1, v => {
    userZoom = v;
    processImage();
    redraw();
  }).parent(controlPanel);

  let joyContainer = createDiv().id('joy-container').parent(controlPanel);
  joystickBase = createDiv().id('joystick-base').parent(joyContainer);
  joystickKnob = createDiv().id('joystick-knob').parent(joystickBase);

  // Panel s tlačítky
  let btnContainer = createDiv().id('btn-container').parent(controlPanel);

  let styleBtn = createButton(X_STYLES[currentStyle].name)
    .class('ui-btn x-btn')
    .parent(btnContainer)
    .mousePressed(() => { 
      currentStyle = (currentStyle + 1) % X_STYLES.length; 
      styleBtn.html(X_STYLES[currentStyle].name);
      redraw(); 
    });

  // RESET tlačítko (bílé)
  createButton('RESET').class('ui-btn white-btn').parent(btnContainer)
    .mousePressed(() => {
      xColor = null;
      redraw();
    });

  // EXPORT tlačítko (bílé) - zde upraveno!
  createButton('EXPORT').class('ui-btn white-btn').parent(btnContainer)
    .mousePressed(() => exportHighResolution());

  // Výběr barvy křížků
  let colorPanel = createDiv().id('color-panel').parent(controlPanel);
  createDiv('BARVY').class('color-label').parent(colorPanel);
  PATTERN_COLORS.forEach((c, i) => {
    createButton('').parent(colorPanel)
      .class('color-btn')
      .addClass(i === 0 ? 'red-fill' : 'white-fill')
      .style('background', `rgb(${c})`)
      .mousePressed(() => {
        xColor = c;
        redraw();
      });
  });

  // Stylizované tlačítko pro nahrání souboru (bílé)
  let fileInputWrapper = createDiv().class('file-input-wrapper').parent(controlPanel);
  let fileInputLabel = createButton('VLOŽIT SOUBOR')
    .class('ui-btn white-btn file-btn')
    .parent(fileInputWrapper);
  let fileInput = createFileInput(handleFile)
    .parent(fileInputWrapper)
    .class('file-input-real');
  fileInput.elt.style.opacity = 0;
  fileInput.elt.style.position = 'absolute';
  fileInput.elt.style.left = 0;
  fileInput.elt.style.top = 0;
  fileInput.elt.style.width = '100%';
  fileInput.elt.style.height = '100%';
  fileInputLabel.mousePressed(() => fileInput.elt.click());

  // Styl
  let style = createElement('style', `
    body { 
      margin: 0; 
      background: #111; 
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
    }
    canvas {
      display: block;
      position: absolute;
      top: 90px;
      left: 20px;
      z-index: 10;
      border-radius: 0;
      box-shadow: 0 4px 32px rgba(0,0,0,0.25);
    }
    #format-panel { 
      display: flex;
      flex-direction: row;
      gap: 12px;
      position: fixed;
      top: 20px;
      left: 20px;
      z-index: 100;
    }
    #format-spacer {
      width: 100vw;
      height: 38px;
      display: block;
    }
    .format-btn {
      background: transparent;
      color: #ff0000;
      border: 2px solid #ff0000;
      border-radius: 0;
      padding: 6px 14px;
      cursor: pointer;
      min-width: 120px;
      text-align: center;
      font-size: 14px;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 400;
      transition: all 0.2s;
      margin-bottom: 0;
      display: inline-block;
    }
    .format-btn:hover { background: #222; color: #fff; }
    #control-panel { 
      position: fixed; 
      bottom: 20px; 
      right: 20px;
      background: rgba(34,34,34,0.95);
      padding: 16px;
      border-radius: 0;
      display: flex;
      flex-direction: column;
      gap: 18px;
      z-index: 100;
      backdrop-filter: blur(5px);
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
    }
    .ui-btn {
      background: transparent;
      color: #000;
      border: 2px solid #fff;
      border-radius: 0;
      padding: 6px 14px;
      cursor: pointer;
      margin: 3px 0;
      min-width: 120px;
      text-align: center;
      font-size: 14px;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 400;
      transition: all 0.2s;
    }
    .ui-btn:hover { background: #222; color: #fff; }
    .x-btn {
      border: 2px solid #ff0000;
      color: #ff0000;
      background: transparent;
      margin-bottom: 10px;
    }
    .white-btn {
      border: 2px solid #fff;
      color: #fff;
      background: transparent;
    }
    .white-btn:hover {
      background: #fff;
      color: #111;
    }
    .export { }
    #color-panel {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 10px 0;
      align-items: center;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
    }
    .color-label {
      color: #fff; 
      font-size: 14px;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 400;
      margin-right: 10px;
    }
    .color-btn {
      width: 28px;
      height: 28px;
      border-radius: 0;
      border: none;
      cursor: pointer;
      transition: transform 0.2s;
      margin-right: 2px;
      background: transparent;
      display: inline-block;
    }
    .color-btn.red-fill {
      background: #ff0000 !important;
    }
    .color-btn.white-fill {
      background: #fff !important;
    }
    .color-btn:hover { transform: scale(1.1); }
    #joy-container { 
      position: relative;
      margin: 0 auto;
      width: ${joySize}px;
      height: ${joySize}px;
    }
    #joystick-base {
      width: ${joySize}px;
      height: ${joySize}px;
      border: 2px solid #e0e0e0;
      border-radius: 0;
      position: relative;
      background: rgba(255,255,255,0.05);
    }
    #joystick-knob {
      width: 24px;
      height: 24px;
      background: #fff;
      border-radius: 0;
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      transition: all 0.1s;
    }
    .slider-container { margin: 8px 0; }
    .slider-label { 
      color: #fff; 
      margin-bottom: 3px;
      font-size: 14px;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 400;
    }
    input[type=range] { 
      width: 160px; 
      height: 4px;
      background: #333;
    }
    .file-input-wrapper {
      position: relative;
      display: inline-block;
      margin-top: 10px;
      width: 160px;
      height: 36px;
    }
    .file-btn {
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      position: relative;
      z-index: 2;
      font-size: 14px;
      font-family: 'Neue Haas Grotesk Display', Arial, Helvetica, sans-serif;
      text-transform: uppercase;
      font-weight: 400;
      border-radius: 0;
      border: 2px solid #fff;
      background: transparent;
      color: #fff;
      letter-spacing: 2px;
      padding: 6px 14px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .file-btn:hover { background: #fff; color: #111; }
    .file-input-real {
      position: absolute;
      left: 0; top: 0;
      width: 100%; height: 100%;
      opacity: 0;
      z-index: 3;
      cursor: pointer;
    }
  `);
}

function processImage() {
  if (!img) return;
  img.loadPixels();
  originalPixels = img.pixels.slice();
  const scaledWidth = img.width * userZoom;
  const scaledHeight = img.height * userZoom;
  maxOffsetX = max(scaledWidth - width, 0);
  maxOffsetY = max(scaledHeight - height, 0);
  offsetX = maxOffsetX / 2;
  offsetY = maxOffsetY / 2;
}

function draw() {
  drawPattern(this);
}

function drawPattern(g) {
  g.background(backgroundColor);
  if (!originalPixels || !img) return;
  const cellSize = g.width / patternDensity;
  const scaledWidth = img.width * userZoom;
  const scaledHeight = img.height * userZoom;
  let _offsetX = offsetX;
  let _offsetY = offsetY;
  if (g !== this) {
    // Export - škálujeme offset i zoom
    _offsetX *= g.width / width;
    _offsetY *= g.height / height;
  }
  _offsetX = constrain(_offsetX, 0, maxOffsetX * (g.width / width));
  _offsetY = constrain(_offsetY, 0, maxOffsetY * (g.height / height));
  for (let y = 0; y < g.height; y += cellSize) {
    for (let x = 0; x < g.width; x += cellSize) {
      const canvasX = x + cellSize/2;
      const canvasY = y + cellSize/2;
      const imgX = (canvasX + _offsetX) / userZoom / (g.width / width);
      const imgY = (canvasY + _offsetY) / userZoom / (g.height / height);
      if (imgX < 0 || imgX >= img.width || imgY < 0 || imgY >= img.height) continue;
      const idx = (floor(imgY) * img.width + floor(imgX)) * 4;
      const r = originalPixels[idx];
      const gval = originalPixels[idx+1];
      const b = originalPixels[idx+2];
      const brightness = (r + gval + b) / 765;
      const size = cellSize * patternScale * brightness;
      const weight = map(brightness, 0, 1, 1, 5);
      // Barva křížků
      let currentColor;
      if (xColor) {
        currentColor = xColor;
      } else {
        currentColor = [r, gval, b];
      }
      g.fill(currentColor);
      g.stroke(currentColor);
      X_STYLES[currentStyle].draw(canvasX, canvasY, size/2, weight, g);
    }
  }
}

function exportHighResolution() {
  let exportW = FORMATS[currentFormat][0] * EXPORT_SCALE;
  let exportH = FORMATS[currentFormat][1] * EXPORT_SCALE;
  let buffer = createGraphics(exportW, exportH);
  buffer.pixelDensity(1);
  drawPattern(buffer);
  save(buffer, 'x10-design-hires', 'png');
  buffer.remove();
}

function changeFormat(format) {
  resizeCanvas(...FORMATS[format]);
  currentFormat = format;
  processImage();
  redraw();
}

function createSliderWithLabel(label, min, max, val, step, callback) {
  let container = createDiv().class('slider-container');
  createDiv(label).class('slider-label').parent(container);
  let slider = createSlider(min, max, val, step);
  slider.input(() => callback(slider.value()));
  slider.parent(container);
  return container;
}

function handleFile(file) {
  if (file.type === 'image') {
    loadImage(file.data, loadedImg => {
      img = loadedImg;
      processImage();
      redraw();
    });
  }
}

function mousePressed() {
  let rect = joystickBase.elt.getBoundingClientRect();
  let centerX = rect.left + rect.width/2;
  let centerY = rect.top + rect.height/2;
  let dx = winMouseX - centerX;
  let dy = winMouseY - centerY;
  let distance = Math.sqrt(dx*dx + dy*dy);
  if (distance < joySize/2) {
    isDragging = true;
    joystickKnob.style('transition', 'none');
  }
}

function mouseDragged() {
  if (isDragging) {
    let rect = joystickBase.elt.getBoundingClientRect();
    let centerX = rect.left + rect.width/2;
    let centerY = rect.top + rect.height/2;
    let dx = winMouseX - centerX;
    let dy = winMouseY - centerY;
    let distance = Math.sqrt(dx*dx + dy*dy);
    if (distance > joySize/2) {
      dx = dx * (joySize/2) / distance;
      dy = dy * (joySize/2) / distance;
    }
    joystickKnob.style('transform', `translate(${dx}px, ${dy}px)`);
    offsetX = map(dx, -joySize/2, joySize/2, 0, maxOffsetX);
    offsetY = map(dy, -joySize/2, joySize/2, 0, maxOffsetY);
    redraw();
  }
}

function mouseReleased() {
  if (isDragging) {
    isDragging = false;
    joystickKnob.style('transition', 'transform 0.3s');
    joystickKnob.style('transform', 'translate(0, 0)');
    setTimeout(() => joystickKnob.style('transition', 'none'), 300);
  }
}