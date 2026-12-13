/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const tls = require("tls");
const {Duplex} = require("stream");

const FIXTURES = {
    standard: {
        quests: [
            {localQuestId: 128, title: null, meetUpLine: "Meet up with Playfighting Herbalist in Golden Wasteland", visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 35, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 221, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 38, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
        ],
        candleGuides: [],
    },
    animated: {
        quests: [
            {localQuestId: 128, title: null, meetUpLine: "Meet up with Playfighting Herbalist in Golden Wasteland", visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 35, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 221, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
            {localQuestId: 164, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null},
        ],
        candleGuides: [],
    },
};

const fixtureName = process.env.NEON_PERF_FIXTURE || "standard";
const cachedMatchJson = JSON.stringify(FIXTURES[fixtureName] || FIXTURES.standard);
const hashes = new Map();

function respBulk(str) {
    if (str === null || str === undefined) return "$-1\r\n";
    const buf = Buffer.from(String(str), "utf8");
    return `$${buf.length}\r\n${buf.toString("utf8")}\r\n`;
}

function respArray(items) {
    return `*${items.length}\r\n` + items.map((x) => respBulk(x)).join("");
}

function parseRespCommands(state) {
    const cmds = [];
    while (state.buf.length > 0) {
        if (state.buf[0] !== "*") {
            const idx = state.buf.indexOf("\r\n");
            if (idx === -1) break;
            const line = state.buf.slice(0, idx).trim();
            state.buf = state.buf.slice(idx + 2);
            if (line) cmds.push(line.split(/\s+/));
            continue;
        }
        const firstCr = state.buf.indexOf("\r\n");
        if (firstCr === -1) break;
        const count = Number(state.buf.slice(1, firstCr));
        let pos = firstCr + 2;
        const args = [];
        let incomplete = false;
        for (let i = 0; i < count; i++) {
            if (pos >= state.buf.length || state.buf[pos] !== "$") {
                incomplete = true;
                break;
            }
            const lenCr = state.buf.indexOf("\r\n", pos);
            if (lenCr === -1) {
                incomplete = true;
                break;
            }
            const byteLen = Number(state.buf.slice(pos + 1, lenCr));
            const dataStart = lenCr + 2;
            const dataEnd = dataStart + byteLen;
            if (state.buf.length < dataEnd + 2) {
                incomplete = true;
                break;
            }
            args.push(state.buf.slice(dataStart, dataEnd));
            pos = dataEnd + 2;
        }
        if (incomplete) break;
        state.buf = state.buf.slice(pos);
        cmds.push(args);
    }
    return cmds;
}

function handleRedisCommand(args) {
    const cmd = (args[0] || "").toUpperCase();
    switch (cmd) {
        case "AUTH":
        case "CLIENT":
        case "SELECT":
        case "SET":
        case "QUIT":
            return "+OK\r\n";
        case "PING":
            return "+PONG\r\n";
        case "INFO":
            return respBulk("# Server\r\nredis_version:7.0.0\r\nloading:0\r\n");
        case "GET": {
            const key = args[1] || "";
            if (key.startsWith("sky-daily-api-matches:")) {
                return respBulk(cachedMatchJson);
            }
            return "$-1\r\n";
        }
        case "HGETALL": {
            const map = hashes.get(args[1]) || new Map();
            const flat = [];
            for (const [k, v] of map.entries()) {
                flat.push(k, v);
            }
            return respArray(flat);
        }
        case "HEXISTS":
            return `:${hashes.get(args[1])?.has(args[2]) ? 1 : 0}\r\n`;
        case "HLEN":
            return `:${hashes.get(args[1])?.size || 0}\r\n`;
        case "HINCRBY": {
            const key = args[1];
            const field = args[2];
            const by = Number(args[3] || "1");
            if (!hashes.has(key)) hashes.set(key, new Map());
            const map = hashes.get(key);
            const next = Number(map.get(field) || "0") + by;
            map.set(field, String(next));
            return `:${next}\r\n`;
        }
        case "HSET": {
            const key = args[1];
            if (!hashes.has(key)) hashes.set(key, new Map());
            hashes.get(key).set(args[2], String(args[3]));
            return ":1\r\n";
        }
        case "EXPIRE":
        case "EVAL":
            return ":1\r\n";
        default:
            return "+OK\r\n";
    }
}

class MockTlsRedisSocket extends Duplex {
    constructor() {
        super();
        this.state = {buf: ""};
        this.connecting = true;
        this.authorized = true;
        process.nextTick(() => {
            this.connecting = false;
            this.emit("connect");
            this.emit("secureConnect");
        });
    }
    setNoDelay() { return this; }
    setKeepAlive() { return this; }
    setTimeout() { return this; }
    ref() { return this; }
    unref() { return this; }
    _read() {}
    _write(chunk, encoding, callback) {
        this.state.buf += chunk.toString("utf8");
        const cmds = parseRespCommands(this.state);
        for (const args of cmds) {
            const reply = handleRedisCommand(args);
            this.push(Buffer.from(reply, "utf8"));
        }
        callback();
    }
}

const origTlsConnect = tls.connect;
tls.connect = function (...args) {
    const opts = typeof args[0] === "object" ? args[0] : {};
    const host = opts.host || opts.servername || "";
    if (host === "mock-redis.local" || host === "127.0.0.1") {
        const sock = new MockTlsRedisSocket();
        const cb = typeof args[args.length - 1] === "function" ? args[args.length - 1] : null;
        if (cb) sock.once("secureConnect", cb);
        return sock;
    }
    return origTlsConnect.apply(this, args);
};

const origFetch = globalThis.fetch;
globalThis.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost")) {
        return origFetch(input, init);
    }
    throw new Error(`Blocked external fetch during local benchmark: ${url}`);
};
