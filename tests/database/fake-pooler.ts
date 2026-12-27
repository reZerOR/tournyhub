import { createServer, type AddressInfo, type Socket } from "node:net";
import { connect } from "node:net";

import pg from "pg";

/**
 * A stand-in for Supabase's shared pooler in front of the local database.
 *
 * Production failed because of how the pooler hands out connections, which a
 * direct local connection can never show. This copies the two behaviours that
 * matter:
 *
 * - `session`: a client keeps one database connection until it disconnects, and
 *   the pooler refuses any client beyond `poolSize`.
 * - `transaction`: a client borrows a database connection for one transaction,
 *   so many more clients than connections can be connected at once.
 */
export interface FakePooler {
  close: () => Promise<void>;
  /** The most clients connected at the same moment. */
  peakClients: () => number;
  /** How many clients were turned away. */
  refused: () => number;
  url: string;
}

const SSL_REQUEST = 80_877_103;

function message(type: string, body: Buffer): Buffer {
  const head = Buffer.alloc(5);
  head.write(type, 0, "latin1");
  head.writeInt32BE(body.length + 4, 1);
  return Buffer.concat([head, body]);
}

function int32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeInt32BE(value);
  return buffer;
}

function refusal(poolSize: number): Buffer {
  const text = `(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: ${poolSize}`;
  return message("E", Buffer.from(`SFATAL\0CXX000\0M${text}\0\0`));
}

/** Greets a client the way the pooler does, before any backend is involved. */
function greeting(): Buffer {
  const parameter = (name: string, value: string) =>
    message("S", Buffer.from(`${name}\0${value}\0`));
  return Buffer.concat([
    message("R", int32(0)),
    parameter("server_version", "17.6"),
    parameter("client_encoding", "UTF8"),
    parameter("DateStyle", "ISO, MDY"),
    parameter("integer_datetimes", "on"),
    parameter("standard_conforming_strings", "on"),
    message("K", Buffer.concat([int32(1), int32(1)])),
    message("Z", Buffer.from("I")),
  ]);
}

/** Splits a byte stream into whole PostgreSQL messages. */
function framer(onMessage: (type: string, raw: Buffer) => void) {
  let pending = Buffer.alloc(0);
  return (chunk: Buffer) => {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= 5) {
      const length = pending.readInt32BE(1) + 1;
      if (pending.length < length) return;
      const raw = pending.subarray(0, length);
      pending = pending.subarray(length);
      onMessage(String.fromCharCode(raw[0]!), raw);
    }
  };
}

/** Sends everything written in one tick together, as a real pooler does. */
function send(stream: Socket, raw: Buffer) {
  stream.cork();
  stream.write(raw);
  process.nextTick(() => stream.uncork());
}

interface Backend {
  onMessage: ((type: string, raw: Buffer) => void) | null;
  stream: Socket;
}

export async function startFakePooler(options: {
  databaseUrl: string;
  mode: "session" | "transaction";
  poolSize: number;
}): Promise<FakePooler> {
  const target = new URL(options.databaseUrl);
  let clients = 0;
  let peak = 0;
  let refused = 0;
  const sockets = new Set<Socket>();

  // Transaction mode: a fixed set of database connections, lent out in turn.
  const idle: Backend[] = [];
  const waiting: ((backend: Backend) => void)[] = [];
  let opened = 0;

  async function openBackend(): Promise<Backend> {
    const client = new pg.Client({ connectionString: options.databaseUrl });
    client.on("error", () => {});
    await client.connect();
    const stream = (client as unknown as { connection: { stream: Socket } })
      .connection.stream;
    stream.removeAllListeners("data");
    stream.setNoDelay(true);
    const backend: Backend = { onMessage: null, stream };
    stream.on(
      "data",
      framer((type, raw) => backend.onMessage?.(type, raw)),
    );
    sockets.add(stream);
    return backend;
  }

  async function borrow(): Promise<Backend> {
    const free = idle.pop();
    if (free) return free;
    if (opened < options.poolSize) {
      opened += 1;
      return openBackend();
    }
    return new Promise((resolve) => waiting.push(resolve));
  }

  function giveBack(backend: Backend) {
    backend.onMessage = null;
    const next = waiting.shift();
    if (next) next(backend);
    else idle.push(backend);
  }

  function serveSession(socket: Socket, startup: Buffer) {
    const upstream = connect(Number(target.port), target.hostname);
    sockets.add(upstream);
    upstream.on("error", () => socket.destroy());
    socket.on("close", () => upstream.destroy());
    upstream.on("close", () => socket.destroy());
    upstream.write(startup);
    socket.pipe(upstream);
    upstream.pipe(socket);
  }

  function serveTransactions(socket: Socket) {
    let backend: Backend | null = null;
    let borrowing = false;
    let queued: Buffer[] = [];
    const receive = framer((type, raw) => {
      if (type === "X") return;
      if (backend) {
        send(backend.stream, raw);
        return;
      }
      queued.push(raw);
      if (borrowing) return;
      borrowing = true;
      void borrow().then((lent) => {
        borrowing = false;
        backend = lent;
        lent.onMessage = (kind, reply) => {
          send(socket, reply);
          // "Z" with status "I" means no transaction is open any more.
          if (kind === "Z" && reply[5] === 0x49) {
            backend = null;
            giveBack(lent);
          }
        };
        for (const item of queued) send(lent.stream, item);
        queued = [];
      });
    });
    socket.on("data", receive);
    socket.write(greeting());
  }

  const server = createServer((socket) => {
    sockets.add(socket);
    socket.setNoDelay(true);
    socket.on("error", () => {});
    socket.on("close", () => sockets.delete(socket));
    const onStartup = (chunk: Buffer) => {
      if (chunk.readInt32BE(4) === SSL_REQUEST) {
        socket.write("N");
        socket.once("data", onStartup);
        return;
      }
      if (options.mode === "session" && clients >= options.poolSize) {
        refused += 1;
        socket.end(refusal(options.poolSize));
        return;
      }
      clients += 1;
      peak = Math.max(peak, clients);
      socket.on("close", () => {
        clients -= 1;
      });
      if (options.mode === "session") serveSession(socket, chunk);
      else serveTransactions(socket);
    };
    socket.once("data", onStartup);
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );

  const url = new URL(options.databaseUrl);
  url.hostname = "127.0.0.1";
  url.port = String((server.address() as AddressInfo).port);
  return {
    close: () =>
      new Promise((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
    peakClients: () => peak,
    refused: () => refused,
    url: url.toString(),
  };
}
