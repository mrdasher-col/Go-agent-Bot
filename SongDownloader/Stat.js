const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const HOST = process.env.SONG_API_HOST || '127.0.0.1';
const PORT = Number.parseInt(process.env.SONG_API_PORT || '8765', 10);
const BASE_DIR = __dirname;
const CACHE_DIR = process.env.SONG_CACHE_DIR
	? path.resolve(process.env.SONG_CACHE_DIR)
	: path.join(BASE_DIR, 'cache');
const MAX_PLAYLIST_TRACKS = 100;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
	'youtube.com',
	'www.youtube.com',
	'm.youtube.com',
	'music.youtube.com',
	'youtu.be',
	'www.youtube-nocookie.com'
]);

fs.mkdirSync(CACHE_DIR, { recursive: true });

let ytdl;

async function loadYtdl() {
	if (!ytdl) {
		const module = await import('@distube/ytdl-core');
		ytdl = new module.Ytdl();
	}
	return ytdl;
}

function sendJson(res, status, value) {
	const body = JSON.stringify(value);
	res.writeHead(status, {
		'content-type': 'application/json; charset=utf-8',
		'content-length': Buffer.byteLength(body)
	});
	res.end(body);
}

function readJson(req) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;

		req.on('data', (chunk) => {
			size += chunk.length;
			if (size > 64 * 1024) {
				reject(new Error('La solicitud es demasiado grande.'));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on('end', () => {
			try {
				resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
			} catch {
				reject(new Error('El cuerpo debe contener JSON válido.'));
			}
		});
		req.on('error', reject);
	});
}

function validateYouTubeUrl(value) {
	let parsed;
	try {
		parsed = new URL(String(value || '').trim());
	} catch {
		throw new Error('La URL de YouTube no es válida.');
	}

	const port = parsed.port ? Number.parseInt(parsed.port, 10) : null;
	if (
		parsed.protocol !== 'https:' ||
		!YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase()) ||
		(port !== null && port !== 443) ||
		!parsed.pathname.replaceAll('/', '') ||
		parsed.username ||
		parsed.password
	) {
		throw new Error('Usa una URL HTTPS válida de YouTube o youtu.be.');
	}
	return parsed.toString();
}

function firstThumbnail(item) {
	const thumbnails = item?.thumbnails;
	if (!Array.isArray(thumbnails) || thumbnails.length === 0) return null;
	return thumbnails.at(-1)?.url || thumbnails[0]?.url || null;
}

function normalizeTrack(item) {
	if (!item?.id || !VIDEO_ID_PATTERN.test(item.id)) return null;
	const title = String(item.title || 'Video de YouTube').trim().slice(0, 240) || 'Video de YouTube';
	let description = String(item.description || '').trim();
	if (description.length > 100) description = `${description.slice(0, 100).trimEnd()}...`;

	return {
		id: item.id,
		title,
		url: `https://www.youtube.com/watch?v=${item.id}`,
		thumbnail: firstThumbnail(item),
		description,
		duration: item.lengthSeconds ?? null
	};
}

async function getTracks(req, res) {
	let request;
	try {
		request = await readJson(req);
		const url = validateYouTubeUrl(request.url);
		const yt = await loadYtdl();

		let items;
		const playlistId = new URL(url).searchParams.get('list');
		if (playlistId) {
			const playlist = await yt.getPlaylist(url, { limit: MAX_PLAYLIST_TRACKS });
			items = playlist.videos;
		} else {
			const info = await yt.getInfo(url);
			items = [{
				id: info.videoDetails?.videoId,
				title: info.videoDetails?.title,
				description: info.videoDetails?.description,
				lengthSeconds: info.videoDetails?.lengthSeconds,
				thumbnails: info.videoDetails?.thumbnails
			}];
		}

		const tracks = items
			.map(normalizeTrack)
			.filter(Boolean)
			.slice(0, MAX_PLAYLIST_TRACKS);

		if (tracks.length === 0) {
			sendJson(res, 422, { detail: 'No se encontraron videos reproducibles.' });
			return;
		}

		sendJson(res, 200, {
			tracks,
			truncated: tracks.length >= MAX_PLAYLIST_TRACKS
		});
	} catch (error) {
		const status = error?.message === 'La solicitud es demasiado grande.' ? 413 : 422;
		sendJson(res, status, { detail: error?.message || 'No se pudo leer el video o la lista de reproducción.' });
	}
}

async function streamTrack(res, videoId) {
	const yt = await loadYtdl();
	const cachePath = path.join(CACHE_DIR, `${videoId}.audio`);
	const temporaryPath = path.join(CACHE_DIR, `${videoId}.${process.pid}.${Date.now()}.part`);

	if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 0) {
		res.writeHead(200, {
			'content-type': 'application/octet-stream',
			'cache-control': 'no-store'
		});
		fs.createReadStream(cachePath).pipe(res);
		return;
	}

	const url = `https://www.youtube.com/watch?v=${videoId}`;
	let download;
	try {
		const info = await yt.getInfo(url);
		download = yt.download(info, {
			filter: { hasAudio: true, hasVideo: false }
		});
	} catch (error) {
		sendJson(res, 502, { detail: 'No se pudo obtener el audio de este video de YouTube.' });
		return;
	}

	res.writeHead(200, {
		'content-type': 'application/octet-stream',
		'cache-control': 'no-store'
	});

	const cacheFile = fs.createWriteStream(temporaryPath);
	download.on('data', (chunk) => {
		cacheFile.write(chunk);
		if (!res.write(chunk)) {
			download.pause();
			res.once('drain', () => download.resume());
		}
	});
	download.on('end', () => {
		cacheFile.end();
		res.end();
	});
	cacheFile.on('close', () => {
		if (fs.statSync(temporaryPath).size > 0) {
			fs.renameSync(temporaryPath, cachePath);
		} else {
			fs.unlinkSync(temporaryPath);
		}
	});
	download.on('error', (error) => {
		console.error('[SongDownloader] Error de transmisión:', error);
		cacheFile.destroy();
		fs.unlink(temporaryPath, () => {});
		if (!res.headersSent) {
			sendJson(res, 502, { detail: 'No se pudo transmitir el audio.' });
		} else if (!res.destroyed) {
			res.destroy(error);
		}
	});
}

const server = http.createServer(async (req, res) => {
	const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

	if (req.method === 'GET' && reqUrl.pathname === '/health') {
		sendJson(res, 200, { status: 'ok' });
		return;
	}

	if (req.method === 'POST' && reqUrl.pathname === '/tracks') {
		await getTracks(req, res);
		return;
	}

	const streamMatch = reqUrl.pathname.match(/^\/stream\/([^/]+)$/);
	if (req.method === 'GET' && streamMatch) {
		const videoId = decodeURIComponent(streamMatch[1]);
		if (!VIDEO_ID_PATTERN.test(videoId)) {
			sendJson(res, 422, { detail: 'El identificador del video no es válido.' });
			return;
		}
		try {
			await streamTrack(res, videoId);
		} catch (error) {
			console.error('[SongDownloader] Error:', error);
			sendJson(res, 502, { detail: 'No se pudo obtener el audio de este video de YouTube.' });
		}
		return;
	}

	sendJson(res, 404, { detail: 'Ruta no encontrada.' });
});

server.listen(PORT, HOST, () => {
	console.log(`[SongDownloader] API escuchando en http://${HOST}:${PORT}`);
});
