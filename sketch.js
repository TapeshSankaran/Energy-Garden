"use strict";

// some code inspiration from previous work (CMPM 147)
// (Camera Movement from class, Clouds and Tile Hashing made by myself within that project)


//////////////
// GLOBALS
//////////////
let worldSeed = 102045392;
let tileSet;
let camera_offset;
let camera_velocity;
let camera = { x: 0, y: 0 };
let camSpeed = 20;
let t = 0;
let clicks = {};
let tiles = {};
let centerHorz, centerVert;
let tile_rows;
let tile_columns;
let hoveredTile = null;
let plantMap = {}; 
let brushMode = 2;
let inputs;
let mode = "plants"
let movementEnergy = 0;
let lastMouseX = 0, lastMouseY = 0;

const TILE_W = 40;
const TILE_H = 40;
const t_step_w = 34;
const t_step_h = 14;

const heights = {
  "pond": 8,
  "ice": 2
}

const numTs = [1, 5, 13];
const brushShapes = [
  [[0, 0]],
  [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1]],
  [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-2, 0], [-1, -1], [0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1]]
]


//////////////
// PRELOAD
//////////////
function preload() {
  tileSet = loadImage("isometric tileset/spritesheet.png");
}


//////////////
// SETUP
//////////////
function setup() {
  createCanvas(windowWidth, windowHeight);  
  noiseSeed();
  noSmooth();
  imageMode(CENTER);
  rectMode(CENTER);
  angleMode(DEGREES);

  camera_offset = new p5.Vector(-width / 2, -height / 2);
  
  camera_velocity = new p5.Vector(0, 0);
  tile_rows = floor(windowHeight / t_step_h) + 3;
  tile_columns = floor(windowWidth / t_step_w) + 5;
}
                                                                    //     O
function keyPressed() {                                             //   O P O
  if (key === 'e') mode = mode === "plants" ? "terrain" : "plants"; // O P X P O
  if (key === 'q') brushMode = brushMode === 3 ? 1 : brushMode + 1; //   O P O
}                                                                   //     O

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  camera_offset.set(-width / 2, -height / 2);
}

function worldToScreen([world_x, world_y], [camera_x, camera_y]) {
  let i = (world_x - world_y) * t_step_w;
  let j = (world_x + world_y) * t_step_h;
  return [i + camera_x, j + camera_y];
}

function screenToWorld([screen_x, screen_y], [camera_x, camera_y]) {
  screen_x -= camera_x;
  screen_y -= camera_y;
  screen_x /= t_step_w * 2;
  screen_y /= t_step_h * 2;
  screen_y += 0.5;
  return [Math.floor(screen_y + screen_x), Math.floor(screen_y - screen_x)];
}

function cameraToWorldOffset([camera_x, camera_y]) {
  let world_x = camera_x / (t_step_w * 2);
  let world_y = camera_y / (t_step_h * 2);
  return { x: Math.round(world_x), y: Math.round(world_y) };
}

function tileRenderingOrder(offset) {
  return [offset[1] - offset[0], offset[0] + offset[1]];
}


//////////////
// HTML UI
//////////////
function updateUI() {
  const modeLabel = document.getElementById("mode-label");
  const energyLabel = document.getElementById("energy-label");

  if (typeof mode !== "undefined") {
    modeLabel.textContent = "Mode: " + (mode === "plants" ? "Plants" : "Terrain");
  }

  if (typeof movementEnergy !== "undefined") {
    energyLabel.textContent = "Movement Energy: " + movementEnergy.toFixed(1);
  }

  requestAnimationFrame(updateUI);
}



//////////////
// DRAW
//////////////
function draw() {
  background(160, 200, 150);
  translate(width / 2, height / 2);

  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) {
    camera_velocity.x -= 1;
  }
  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) {
    camera_velocity.x += 1;
  }
  if (keyIsDown(DOWN_ARROW) || keyIsDown(83)) {
    camera_velocity.y -= 1;
  }
  if (keyIsDown(UP_ARROW) || keyIsDown(87)) {
    camera_velocity.y += 1;
  }

  let camera_delta = new p5.Vector(0, 0);
  camera_velocity.add(camera_delta);
  camera_offset.add(camera_velocity);
  camera_velocity.mult(0.95);
  if (camera_velocity.mag() < 0.01) {
    camera_velocity.setMag(0);
  }

  let dx = mouseX - lastMouseX;
  let dy = mouseY - lastMouseY;
  let distMoved = sqrt(dx * dx + dy * dy);
  movementEnergy = lerp(movementEnergy, distMoved, 0.2);
  lastMouseX = mouseX;
  lastMouseY = mouseY;

  print(width + ", " + height)

  const camOffsetScreen = [camera_offset.x, camera_offset.y];
  let world_pos = screenToWorld(
    [-(mouseX - width*0.4975), mouseY - height*0.4975],
    [camera_offset.x + 0.33*width, camera_offset.y - 0.33*height]
  );
  hoveredTile = world_pos;

  let world_offset = cameraToWorldOffset([camera_offset.x, camera_offset.y]);

  let overdraw = 0.1;

  let y0 = Math.floor((0 - overdraw) * tile_rows);
  let y1 = Math.floor((1 + overdraw) * tile_rows);
  let x0 = Math.floor((0 - overdraw) * tile_columns);
  let x1 = Math.floor((1 + overdraw) * tile_columns);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      drawTile(tileRenderingOrder([x + world_offset.x, y - world_offset.y]), [
        camera_offset.x,
        camera_offset.y
      ]);
    }
    for (let x = x0; x < x1; x++) {
      drawTile(
        tileRenderingOrder([
          x + 0.5 + world_offset.x,
          y + 0.5 - world_offset.y
        ]),
        [camera_offset.x, camera_offset.y]
      );
    }
  }
  drawAfter(camera_offset.x, -camera_offset.y);
  t += 0.01;

  if (mouseIsPressed) {
    let [wx, wy] = world_pos;
    

    let growthType = "none";
    if (mode === "plants") {
      if (movementEnergy < 15) growthType = "flower";
      else if (movementEnergy < 30) growthType = "bush";
      else growthType = "tree";
    } else {
      if (movementEnergy < 15) growthType = "pond";
      else if (movementEnergy < 30) growthType = "ice";
      else growthType = "hill";
    }

    for (let i = 0; i < numTs[brushMode-1]; i++) {
      let nKey = `${wx + brushShapes[brushMode-1][i][0]},${wy + brushShapes[brushMode-1][i][1]}`
      tiles[nKey] = growthType;
    }
  }
  
  fill(50, 50, 50, 100)
  ellipse(mouseX-width*0.4975, mouseY-height*0.4975 + 10, 20, 10)
  updateUI();
}


//////////////
// TILES & Clouds
//////////////
function drawTile([world_x, world_y], [camera_x, camera_y]) {
  let [screen_x, screen_y] = worldToScreen([world_x, world_y], [camera_x, camera_y]);

  randomSeed(world_x * world_y);
  noStroke();

  let nFunc = noise(10000 + 0.05 * world_x, 10000 + 0.05 * world_y);
  let dFunc = noise(10000 + world_x, 10000 + world_y);
  let z = 0;
  let decoration = -1;
  let key = `${Math.floor(world_x)},${Math.floor(world_y)}`;
  let tileType = floor(nFunc * 11);
  if (tiles[key] != tileType) {
    let tt = tiles[key];
    if (tt == "flower") {
      z = 1;
    } else if (tt == "bush") {
      z = 2;
      decoration = tileType <= 3 ? -1 : 3 + floor(dFunc * 8);
    } else if (tt == "tree") {
      z = 3;
      decoration = floor(dFunc * 4)
    } else if (tt == "pond") {
      z = 9;
      tileType = 6 + floor(nFunc * 3);
    } else if (tt == "ice") {
      z = 10;
    } else if (tt == "hill") {
      z = 6;
    }
    
  }

  push();
  translate(-width*0.33 - screen_x, -height*0.33 + screen_y);
  scale(1.5, 1.5);
  image(tileSet, 0, 0, TILE_W, TILE_H, tileType * 32, 32 * z, 32, 32);
  if (decoration != -1) {
    image(tileSet, random(32) - 16, -6 - random(4), TILE_W/2, TILE_H/2, decoration * 32, 32 * 4, 32, 32);
  }
  pop();

  for (let i = 0; i < numTs[brushMode-1]; i++) {
    if (
        hoveredTile &&
        Math.floor(hoveredTile[0]) === Math.floor(world_x + brushShapes[brushMode-1][i][0]) &&
        Math.floor(hoveredTile[1]) === Math.floor(world_y + brushShapes[brushMode-1][i][1])
      ) {
          let water = heights[tiles[key]] ? heights[tiles[key]] : 0;
          push();
          translate(-width*0.33 - screen_x, -height*0.33 + screen_y);
          scale(1.5, 1.5);
          fill(255, 255 - (mode == "terrain" ? 150 : 0), 255, 120 - i * 10);
          stroke(255, 255, 255, 80);
          strokeWeight(1);
          beginShape();
          vertex(0, -TILE_H / 4 + water);
          vertex(TILE_W / 2, 0 + water);
          vertex(TILE_W / 2, 8 + water);
          vertex(0, TILE_H / 2);
          vertex(-TILE_W / 2, 8 + water);
          vertex(-TILE_W / 2, 0 + water);
          endShape(CLOSE);
          pop();
      }
  }
  

  if (!tiles[key]) tiles[key] = "wasteland";
}

function drawAfter(offsetX, offsetY) {
  noStroke();
  let scale = 0.005;
  let cloudAlpha = 200;
  for (let y = -height / 2; y < height / 2; y += 8) {
    for (let x = -width / 2; x < width / 2; x += 8) {
      let n = noise(10000 + (x + offsetX*1.5) * scale, 10000 + (y + offsetY*1.5) * scale, 0.25 * t);
      if (n > 0.6) {
        fill(255, 235, 235, cloudAlpha * (n - 0.5) * 2);
        rect(x, y, 8, 8);
      }
    }
  }
}
