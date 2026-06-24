import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { spawn, execFile, ChildProcess } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Registry to track active child processes for cleanup
const activeProcesses = new Set<ChildProcess>();

/**
 * Checks if yt-dlp is available in the system PATH.
 */
function checkDependencies(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('yt-dlp', ['--version'], (error) => {
      if (error) {
        console.warn('\x1b[33m%s\x1b[0m', '[WARN] yt-dlp is not detected in your system PATH.');
        console.warn('\x1b[33m%s\x1b[0m', '       YouTube video playback will not work. Please install it.');
        resolve(false);
      } else {
        console.log('[SERVER] Dependency Check: yt-dlp is installed and active.');
        resolve(true);
      }
    });
  });
}

/**
 * Clean up all registered child processes.
 */
function cleanupProcesses() {
  if (activeProcesses.size > 0) {
    console.log(`[SERVER] Terminating ${activeProcesses.size} active stream processes...`);
    for (const proc of activeProcesses) {
      proc.kill('SIGKILL');
    }
    activeProcesses.clear();
  }
}

// Teardown event listeners to prevent zombie processes
process.on('SIGTERM', () => {
  cleanupProcesses();
  process.exit(0);
});
process.on('SIGINT', () => {
  cleanupProcesses();
  process.exit(0);
});
process.on('exit', () => {
  cleanupProcesses();
});

/**
 * Calls yt-dlp to retrieve video metadata.
 */
function getYtInfo(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const proc = execFile('yt-dlp', ['-j', url], { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
      activeProcesses.delete(proc);
      if (error) {
        return reject(new Error(stderr.trim() || error.message));
      }
      try {
        const details = JSON.parse(stdout);
        resolve({
          id: details.id,
          title: details.title,
          author: details.channel || details.uploader || 'YouTube Creator',
          duration: Math.round(details.duration || 0),
          viewCount: details.view_count || 0,
          thumbnail: details.thumbnail || '',
          url: url,
          success: true
        });
      } catch (parseErr) {
        reject(new Error('Failed to parse metadata JSON from yt-dlp'));
      }
    });
    activeProcesses.add(proc);
  });
}

async function startServer() {
  await checkDependencies();

  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json());

  // 1. API: Fetch YouTube Video Details
  app.get('/api/yt-info', async (req, res) => {
    const videoUrl = req.query.url as string;
    
    if (!videoUrl) {
      return res.status(400).json({ error: 'Missing content url query parameter' });
    }

    try {
      const cleanUrl = videoUrl.trim();
      if (!cleanUrl.includes('youtube.com') && !cleanUrl.includes('youtu.be')) {
        return res.status(400).json({ error: 'Invalid YouTube media stream URL format.' });
      }

      console.log(`[YT-INFO] Querying metadata for: ${cleanUrl}`);
      const data = await getYtInfo(cleanUrl);
      return res.json(data);
    } catch (error: any) {
      console.error('[YT-INFO] Error:', error.message || error);
      return res.status(500).json({ 
        error: `Could not retrieve media details: ${error.message || 'Unknown network error'}` 
      });
    }
  });

  // 2. API: Stream YouTube Video Directly as MP4 stream/pipe
  app.get('/api/yt-stream', async (req, res) => {
    const videoUrl = req.query.url as string;

    if (!videoUrl) {
      return res.status(400).send('Missing content url parameter');
    }

    const cleanUrl = videoUrl.trim();
    if (!cleanUrl.includes('youtube.com') && !cleanUrl.includes('youtu.be')) {
      return res.status(400).send('Invalid YouTube URL');
    }

    console.log(`[YT-STREAM] Initializing streaming proxy for: ${cleanUrl}`);

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'none');

    // Spawn yt-dlp to stream best pre-multiplexed MP4 format to stdout
    const ytdlp = spawn('yt-dlp', [
      '-o', '-',
      '-f', 'best[ext=mp4]/best',
      cleanUrl
    ]);

    activeProcesses.add(ytdlp);

    ytdlp.stdout.pipe(res);

    ytdlp.stderr.on('data', (data) => {
      // Print logs from yt-dlp stderr internally
      console.log(`[YT-STREAM-DLP] ${data.toString().trim()}`);
    });

    ytdlp.on('error', (err) => {
      console.error('[YT-STREAM] Process spawning error:', err);
      if (!res.headersSent) {
        res.status(500).send('Internal decoding stream error');
      }
    });

    ytdlp.on('close', (code) => {
      console.log(`[YT-STREAM] Process closed with code: ${code}`);
      activeProcesses.delete(ytdlp);
    });

    // Handle client disconnect to clean up the spawned process immediately
    req.on('close', () => {
      console.log('[YT-STREAM] Client connection closed. Terminating stream process.');
      ytdlp.kill('SIGKILL');
      activeProcesses.delete(ytdlp);
    });
  });

  // 3. Mount Vite Middleware or Serve Production Build Assets
  if (process.env.NODE_ENV !== 'production') {
    console.log('[SERVER] Running in development mode with HMR disabled');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('[SERVER] Running in production mode');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] ASCII stream processor active on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[SERVER] Critical Boot Failure:', err);
  process.exit(1);
});
