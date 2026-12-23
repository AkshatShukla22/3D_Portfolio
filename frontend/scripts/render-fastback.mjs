/* Regenerate the scroll film from the original model. Run from frontend with
   node scripts/render-fastback.mjs and set FFMPEG to the encoder executable. */
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { copyFile, link, unlink, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';


import { filmFrames, chapterFilmFrames, filmFps } from '../src/features/car/studioStageConfig.js';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const temp = await mkdtemp(path.join(tmpdir(),'fastback-film-'));
try {
  for (const [suffix,width,height] of [['',1280,720],['-phone',640,1280]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.route('**/studio-render', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }));
    await page.goto(server.resolvedUrls.local[0]+'studio-render');
    const matte = await page.evaluate(async ({width, height}) => {
      const { createStudio } = await import('/src/features/car/studio.js');
      const { matteFrames, revealEnd } = await import('/src/features/car/studioStageConfig.js');
      const canvas = document.createElement('canvas');
      canvas.width = width / 8;
      canvas.height = height / 8;
      const studio = await createStudio(canvas, { live: true, preserveBuffer: true, clothMatte: true });
      const sheet = document.createElement('canvas');
      sheet.width = canvas.width * 16;
      sheet.height = canvas.height * Math.ceil((matteFrames + 1) / 16);
      const ctx = sheet.getContext('2d');
      for (let i = 0; i <= matteFrames; i++) {
        studio(i / matteFrames * revealEnd, 0);
        ctx.drawImage(canvas, i % 16 * canvas.width, Math.floor(i / 16) * canvas.height);
      }
      studio.dispose();
      return sheet.toDataURL('image/png').split(',')[1];
    }, {width,height});
    await writeFile(path.join(temp,'fastback'+suffix+'-matte.png'), Buffer.from(matte, 'base64'));
    if (process.argv.includes('--mattes-only')) { await page.close(); continue; }
    await page.evaluate(async ({width,height}) => {
      const canvas = document.querySelector('canvas');
      canvas.width = width;
      canvas.height = height;
      const { createStudio } = await import('/src/features/car/studio.js');
      const { revealEnd, filmFrames, chapterFilmFrames } = await import('/src/features/car/studioStageConfig.js');
      const studio = await createStudio(canvas, { live: true, preserveBuffer: true });
      window.renderFrame = index => {
        const progress = index <= filmFrames
          ? index / filmFrames * revealEnd
          : revealEnd + (1 - revealEnd) * (index - filmFrames) / chapterFilmFrames;
        studio(progress, 0);
        return canvas.toDataURL('image/jpeg', .94).split(',')[1];
      };
    }, {width,height});
    const count = filmFrames + chapterFilmFrames + 1;
    for (let i=0; i<count; i++) {
      const frame = await page.evaluate(index => window.renderFrame(index),i);
      await writeFile(path.join(temp,String(i).padStart(3,'0')+'.jpg'),Buffer.from(frame,'base64'));
      if (i % 36 === 0) console.log(suffix || 'desktop',i,'/',count-1);
    }
    // Reuse the rendered files for reverse playback without buffering an entire
    // uncompressed film in the encoder. Numbered inputs work in either direction.
    for (let i = 0; i < count; i++) {
      const input = path.join(temp, String(count-1-i).padStart(3,'0')+'.jpg');
      const output = path.join(temp, String(count+i).padStart(3,'0')+'.jpg');
      await link(input, output).catch(() => copyFile(input, output));
    }
    const encode = args => execFileSync(FFMPEG,['-hide_banner','-loglevel','error','-y',...args]);
    const asset = name => path.join(temp,'fastback'+suffix+name);
    // Short seek intervals for the fast reveal, longer groups for the slower orbit.
    const keyframes = `expr:if(lt(n,${filmFrames}),eq(mod(n,10),0),eq(mod(n-${filmFrames},12),0))`;
    encode(['-framerate',String(filmFps),'-i',path.join(temp,'%03d.jpg'),'-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-g','12','-keyint_min','1','-force_key_frames',keyframes,'-sc_threshold','0','-bf','0','-movflags','+faststart',asset('.mp4')]);
    for (const [file,frame] of [['-covered.webp','000.jpg'],['-revealed.webp',String(filmFrames).padStart(3,'0')+'.jpg']]) {
      encode(['-i',path.join(temp,frame),'-quality','89',asset(file)]);
    }
    for (let i = 0; i < count; i++) {
      await unlink(path.join(temp, String(count+i).padStart(3,'0')+'.jpg'));
    }
    await page.close();
  }
  for (const suffix of ['', '-phone']) {
    for (const ext of process.argv.includes('--mattes-only') ? ['-matte.png'] : ['.mp4', '-covered.webp', '-revealed.webp', '-matte.png']) {
      const name = 'fastback' + suffix + ext;
      await copyFile(path.join(temp, name), path.join('public', 'assets', name));
    }
  }
} finally {
  await browser.close();
  await server.close();
  await rm(temp,{recursive:true,force:true});
}
