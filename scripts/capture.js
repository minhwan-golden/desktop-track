'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const WIDTH = 1280;
const HEIGHT = 720;
const FRAMES = 60;
const IDS = ['race', 'taxi', 'pickup', 'police', 'beetle'];

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: 'utf8' });
  if (result.status !== 0) {
    console.error(result.stdout);
    console.error(result.stderr);
    throw new Error(cmd + ' failed');
  }
}

function withTaskbar(input, output) {
  run('ffmpeg', [
    '-y',
    '-i', input,
    '-vf',
    'pad=iw:ih+48:0:0:color=0x1B1B1B,drawbox=x=12:y=ih-40:w=28:h=28:color=0x0078D4:t=fill,drawbox=x=50:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill,drawbox=x=76:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill,drawbox=x=102:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill',
    output,
  ]);
}

async function main() {
  const root = path.resolve(__dirname, '..');
  const outDir = path.join(root, 'docs', 'screenshots');
  const frameDir = path.join(root, 'tmp', 'frames');
  fs.mkdirSync(outDir, { recursive: true });
  fs.rmSync(frameDir, { recursive: true, force: true });
  fs.mkdirSync(frameDir, { recursive: true });

  const executablePath = chromePath();
  if (!executablePath) throw new Error('Chrome not found. Set CHROME_PATH.');

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
    ],
    defaultViewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', (err) => console.error('PAGEERROR', err));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('CONSOLE', msg.text());
    });
    const url = pathToFileURL(path.join(root, 'src', 'renderer', 'index.html')).href
      + '?preview=1&still=1';
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="1"]');
    await page.waitForFunction(() => {
      const status = window.desktopTrack && window.desktopTrack.spriteStatus();
      return status && status.settled && status.using.length === 5 && status.using.every(Boolean);
    }, { timeout: 8000 });

    const trackShot = path.join(outDir, 'track_work_area.png');
    await page.screenshot({ path: trackShot });
    withTaskbar(trackShot, path.join(outDir, 'track.png'));

    await page.evaluate(() => window.desktopTrack.parkAt(1080, 160));
    const parkedShot = path.join(outDir, 'car_parked_work_area.png');
    await page.screenshot({ path: parkedShot });
    withTaskbar(parkedShot, path.join(outDir, 'car_parked.png'));
    await page.evaluate(() => window.desktopTrack.seekFraction(0));

    for (let i = 0; i < IDS.length; i++) {
      await page.evaluate((index) => window.desktopTrack.showCard(index), i);
      await page.screenshot({
        path: path.join(outDir, 'car_' + IDS[i] + '.png'),
        clip: { x: WIDTH / 2 - 220, y: HEIGHT / 2 - 150, width: 440, height: 280 },
      });
    }

    const inputs = IDS.map((id) => path.join(outDir, 'car_' + id + '.png'));
    run('ffmpeg', [
      '-y',
      ...inputs.flatMap((file) => ['-i', file]),
      '-filter_complex',
      'xstack=inputs=5:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|w0+w1+w2+w3_0',
      path.join(outDir, 'car_models.png'),
    ]);

    for (let i = 0; i < IDS.length; i++) {
      const pose = await page.evaluate((index) => {
        window.desktopTrack.setModel(index);
        return window.desktopTrack.poseForShot();
      }, i);
      const shot = path.join(outDir, 'sprite_track_' + IDS[i] + '_raw.png');
      await page.screenshot({ path: shot });
      withTaskbar(shot, path.join(outDir, 'sprite_on_track_' + IDS[i] + '.png'));
      const cropW = 360;
      const cropH = 220;
      const left = Math.max(0, Math.min(WIDTH - cropW, Math.round(pose.x - cropW / 2)));
      const top = Math.max(0, Math.min(HEIGHT - cropH, Math.round(pose.y - cropH + 70)));
      run('ffmpeg', [
        '-y', '-i', shot,
        '-vf', 'crop=' + cropW + ':' + cropH + ':' + left + ':' + top,
        path.join(outDir, 'sprite_closeup_' + IDS[i] + '.png'),
      ]);
      fs.rmSync(shot, { force: true });
    }

    const weave = await page.evaluate(() => {
      window.desktopTrack.setModel(0);
      const fraction = window.desktopTrack.weaveFraction();
      window.desktopTrack.seekFraction(fraction);
      return fraction;
    });
    console.log('weave start fraction', weave);
    for (let i = 0; i < FRAMES; i++) {
      await page.evaluate((dt) => window.desktopTrack.advance(dt), 1 / 12);
      const file = path.join(frameDir, 'frame_' + String(i).padStart(3, '0') + '.png');
      await page.screenshot({ path: file });
    }

    const snapDir = path.join(root, 'tmp', 'snap');
    fs.rmSync(snapDir, { recursive: true, force: true });
    fs.mkdirSync(snapDir, { recursive: true });
    const landing = await page.evaluate(() => {
      const pose = window.desktopTrack.poseForShot();
      window.desktopTrack.parkAt(pose.x + 18, pose.y - 34);
      return pose;
    });
    const snapFrames = 18;
    for (let i = 0; i < snapFrames; i++) {
      if (i > 0) await page.evaluate((dt) => window.desktopTrack.advance(dt), 1 / 30);
      const file = path.join(snapDir, 'snap_' + String(i).padStart(3, '0') + '.png');
      await page.screenshot({ path: file });
    }
    const snapCrop = { w: 480, h: 320 };
    const snapLeft = Math.max(0, Math.min(WIDTH - snapCrop.w, Math.round(landing.x - 180)));
    const snapTop = Math.max(0, Math.min(HEIGHT - snapCrop.h, Math.round(landing.y - 220)));
    const snapFilter = 'crop=' + snapCrop.w + ':' + snapCrop.h + ':' + snapLeft + ':' + snapTop
      + ',scale=720:-2:flags=lanczos';
    run('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(snapDir, 'snap_%03d.png'),
      '-vf', snapFilter,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      path.join(outDir, 'car_snap.mp4'),
    ]);
    const snapPalette = path.join(snapDir, 'palette.png');
    run('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(snapDir, 'snap_%03d.png'),
      '-vf', snapFilter + ',palettegen=max_colors=128',
      snapPalette,
    ]);
    run('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(snapDir, 'snap_%03d.png'),
      '-i', snapPalette,
      '-lavfi', snapFilter + '[x];[x][1:v]paletteuse',
      '-loop', '0',
      path.join(outDir, 'car_snap.gif'),
    ]);
  } finally {
    await browser.close();
  }

  const gif = path.join(outDir, 'car_driving.gif');
  const mp4 = path.join(outDir, 'car_driving.mp4');
  const palette = path.join(frameDir, 'palette.png');
  const filter = 'pad=iw:ih+48:0:0:color=0x1B1B1B,drawbox=x=12:y=ih-40:w=28:h=28:color=0x0078D4:t=fill,drawbox=x=50:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill,scale=960:-2:flags=lanczos';
  run('ffmpeg', [
    '-y',
    '-framerate', '12',
    '-i', path.join(frameDir, 'frame_%03d.png'),
    '-vf', filter,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    mp4,
  ]);
  run('ffmpeg', [
    '-y',
    '-framerate', '12',
    '-i', path.join(frameDir, 'frame_%03d.png'),
    '-vf', filter + ',palettegen=max_colors=160',
    palette,
  ]);
  run('ffmpeg', [
    '-y',
    '-framerate', '12',
    '-i', path.join(frameDir, 'frame_%03d.png'),
    '-i', palette,
    '-lavfi', filter + '[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3',
    '-loop', '0',
    gif,
  ]);

  fs.rmSync(path.join(outDir, 'track_work_area.png'), { force: true });
  fs.rmSync(path.join(outDir, 'car_parked_work_area.png'), { force: true });
  console.log('Wrote screenshots to docs/screenshots');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
