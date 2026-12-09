'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');
const puppeteer = require('puppeteer-core');

const WIDTH = 1280;
const HEIGHT = 720;
const DRIVE_FRAMES = 15 * 30;
const SNAP_FRAMES = 156;
const IDS = ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car'];
const PEEK = process.argv.includes('--peek');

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

const TASKBAR = 'pad=iw:ih+48:0:0:color=0x1B1B1B,drawbox=x=12:y=ih-40:w=28:h=28:color=0x0078D4:t=fill,drawbox=x=50:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill,drawbox=x=76:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill,drawbox=x=102:y=ih-36:w=18:h=18:color=0x3C3C3C:t=fill';

function withTaskbar(input, output) {
  run('ffmpeg', ['-y', '-i', input, '-vf', TASKBAR, output]);
}

function encodeMp4(framePattern, output, filter) {
  run('ffmpeg', [
    '-y', '-framerate', '30',
    '-i', framePattern,
    '-vf', filter,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    output,
  ]);
}

async function openPage(page, root, bg) {
  const url = pathToFileURL(path.join(root, 'src', 'renderer', 'index.html')).href
    + '?preview=1&still=1&bg=' + bg;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="1"]');
  await page.waitForFunction(() => {
    const status = window.desktopTrack && window.desktopTrack.spriteStatus();
    return status && status.settled && status.building
      && status.using.length === 5 && status.using.every((count) => count >= 32);
  }, { timeout: 8000 });
}

async function shootFrames(page, dir, count, prefix, onFrame) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < count; i++) {
    await page.evaluate((dt) => window.desktopTrack.advance(dt), 1 / 30);
    const file = path.join(dir, prefix + String(i).padStart(3, '0') + '.png');
    await page.screenshot({ path: file });
    if (onFrame) await onFrame(i, file);
  }
}

async function recordSnap(page, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  await page.evaluate(() => {
    window.desktopTrack.poseForShot();
    window.__snap = null;
  });
  for (let i = 0; i < SNAP_FRAMES; i++) {
    await page.evaluate((frame) => {
      function fire(type, x, y) {
        window.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
        }));
      }
      const grab = 18;
      const awayEnd = 68;
      const backEnd = 104;
      if (frame < grab) {
        window.desktopTrack.advance(1 / 30);
        return;
      }
      if (frame === grab) {
        const st = window.desktopTrack.stats();
        window.__snap = {
          x0: st.x,
          y0: st.y,
          farX: Math.min(1180, st.x + 210),
          farY: Math.max(90, st.y - 210),
          nearX: st.x + 12,
          nearY: st.y - 30,
        };
        fire('pointerdown', st.x, st.y);
        window.desktopTrack.redraw();
        return;
      }
      const s = window.__snap;
      if (frame < awayEnd) {
        const t = (frame - grab) / (awayEnd - grab - 1);
        fire('pointermove', s.x0 + (s.farX - s.x0) * t, s.y0 + (s.farY - s.y0) * t);
        window.desktopTrack.redraw();
        return;
      }
      if (frame < backEnd) {
        const t = (frame - awayEnd) / (backEnd - awayEnd - 1);
        fire('pointermove', s.farX + (s.nearX - s.farX) * t, s.farY + (s.nearY - s.farY) * t);
        window.desktopTrack.redraw();
        return;
      }
      if (frame === backEnd) {
        fire('pointerup', s.nearX, s.nearY);
        window.desktopTrack.redraw();
        return;
      }
      window.desktopTrack.advance(1 / 30);
    }, i);
    const file = path.join(dir, 'snap_' + String(i).padStart(3, '0') + '.png');
    await page.screenshot({ path: file });
  }
}

async function main() {
  const root = path.resolve(__dirname, '..');
  const outDir = path.join(root, 'docs', 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });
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

    await openPage(page, root, 'bright');

    if (PEEK) {
      const peekDir = path.join(root, 'tmp', 'peek');
      fs.mkdirSync(peekDir, { recursive: true });
      await page.screenshot({ path: path.join(peekDir, 'start.png') });
      await page.evaluate(() => window.desktopTrack.advance(1.0));
      await page.screenshot({ path: path.join(peekDir, 't1.png') });
      await page.evaluate(() => window.desktopTrack.advance(2.2));
      await page.screenshot({ path: path.join(peekDir, 't3.png') });
      await page.evaluate(() => window.desktopTrack.advance(7.2));
      await page.screenshot({ path: path.join(peekDir, 't10.png') });
      await page.evaluate(() => window.desktopTrack.advance(3.2));
      await page.screenshot({ path: path.join(peekDir, 't13.png') });
      const stats = await page.evaluate(() => window.desktopTrack.stats());
      fs.writeFileSync(path.join(peekDir, 'stats.json'), JSON.stringify(stats, null, 2));
      console.log('peek', JSON.stringify(stats));
      return;
    }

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

    await page.evaluate(() => {
      window.desktopTrack.setModel(0);
      window.desktopTrack.seekFraction(0);
    });

    const brightDir = path.join(root, 'tmp', 'frames_bright');
    let occlusionFile = null;
    let slantFile = null;
    await shootFrames(page, brightDir, DRIVE_FRAMES, 'frame_', async (_i, file) => {
      const st = await page.evaluate(() => window.desktopTrack.stats());
      const edge = Math.abs(Math.abs(st.x - st.pillarX) - st.buildingWidth / 2);
      if (!occlusionFile && st.depth < 0.4 && edge < 22 && st.y > st.top + 40) {
        occlusionFile = file;
      }
      const ang = Math.atan2(Math.sin(st.angle), Math.cos(st.angle));
      const slant = Math.abs(Math.sin(ang)) > 0.45 && Math.abs(Math.cos(ang)) > 0.45;
      if (!slantFile && slant && st.y > st.top + 80 && st.y < st.height - 80) {
        slantFile = file;
      }
    });
    if (!occlusionFile || !slantFile) {
      throw new Error('missing stills occlusion=' + Boolean(occlusionFile) + ' slant=' + Boolean(slantFile));
    }
    fs.copyFileSync(occlusionFile, path.join(outDir, 'n2_occlusion_behind.png'));
    fs.copyFileSync(slantFile, path.join(outDir, 'n2_heading_slant.png'));

    const driveFilter = TASKBAR + ',scale=960:-2:flags=lanczos';
    encodeMp4(path.join(brightDir, 'frame_%03d.png'), path.join(outDir, 'n2_driving_bright.mp4'), driveFilter);
    fs.copyFileSync(path.join(outDir, 'n2_driving_bright.mp4'), path.join(outDir, 'car_driving.mp4'));
    const palette = path.join(brightDir, 'palette.png');
    run('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(brightDir, 'frame_%03d.png'),
      '-vf', driveFilter + ',palettegen=max_colors=160',
      palette,
    ]);
    run('ffmpeg', [
      '-y', '-framerate', '30',
      '-i', path.join(brightDir, 'frame_%03d.png'),
      '-i', palette,
      '-lavfi', driveFilter + '[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3',
      '-loop', '0',
      path.join(outDir, 'car_driving.gif'),
    ]);

    const snapBright = path.join(root, 'tmp', 'snap_bright');
    await page.evaluate(() => window.desktopTrack.seekFraction(0));
    await recordSnap(page, snapBright);
    encodeMp4(path.join(snapBright, 'snap_%03d.png'), path.join(outDir, 'n2_snap_bright.mp4'), driveFilter);

    await openPage(page, root, 'dark');
    await page.evaluate(() => {
      window.desktopTrack.setModel(0);
      window.desktopTrack.seekFraction(0);
    });
    const darkDir = path.join(root, 'tmp', 'frames_dark');
    await shootFrames(page, darkDir, DRIVE_FRAMES, 'frame_');
    encodeMp4(path.join(darkDir, 'frame_%03d.png'), path.join(outDir, 'n2_driving_dark.mp4'), driveFilter);

    const outline = await page.evaluate(() => {
      window.desktopTrack.seekFraction(0.02);
      return window.desktopTrack.stats();
    });
    await page.screenshot({ path: path.join(outDir, 'outline_dark_full.png') });
    const cropW = 280;
    const cropH = 200;
    const left = Math.max(0, Math.min(WIDTH - cropW, Math.round(outline.x - cropW / 2)));
    const top = Math.max(0, Math.min(HEIGHT - cropH, Math.round(outline.y - cropH / 2)));
    run('ffmpeg', [
      '-y', '-i', path.join(outDir, 'outline_dark_full.png'),
      '-vf', 'crop=' + cropW + ':' + cropH + ':' + left + ':' + top + ',scale=560:-2:flags=neighbor',
      path.join(outDir, 'outline_dark.png'),
    ]);

    const snapDark = path.join(root, 'tmp', 'snap_dark');
    await page.evaluate(() => window.desktopTrack.seekFraction(0));
    await recordSnap(page, snapDark);
    encodeMp4(path.join(snapDark, 'snap_%03d.png'), path.join(outDir, 'n2_snap_dark.mp4'), driveFilter);

    fs.rmSync(path.join(outDir, 'track_work_area.png'), { force: true });
    fs.rmSync(path.join(outDir, 'car_parked_work_area.png'), { force: true });
    console.log('Wrote screenshots to docs/screenshots');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
