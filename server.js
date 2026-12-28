require('@next/env').loadEnvConfig(process.cwd());

const { createServer } = require('node:http');
const next = require('next');
const { createClient } = require('@supabase/supabase-js');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const portArgument = process.argv.indexOf('--port');
const port = Number(process.env.PORT || (portArgument >= 0 ? process.argv[portArgument + 1] : 3000));
const hostArgument = process.argv.indexOf('--hostname');
const hostname = process.env.HOST || (hostArgument >= 0 ? process.argv[hostArgument + 1] : '0.0.0.0');
const allowedOrigin = (process.env.NEXT_PUBLIC_SITE_URL || `http://localhost:${port}`).replace(/\/$/, '');
const app = next({ dev, hostname, port });

app.prepare().then(() => {
  const handle = app.getRequestHandler();
  const httpServer = createServer((request, response) => handle(request, response));
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigin, credentials: true, methods: ['GET', 'POST'] },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, nextSocket) => {
    const token = socket.handshake.auth && socket.handshake.auth.accessToken;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (typeof token !== 'string' || !url || !anonKey) {
      nextSocket(new Error('Authentication required'));
      return;
    }

    try {
      const db = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: { user }, error } = await db.auth.getUser();
      if (error || !user) {
        nextSocket(new Error('Authentication required'));
        return;
      }
      const { data: profile, error: profileError } = await db.from('profiles')
        .select('role,account_status')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError || !profile || profile.account_status !== 'active' ||
          !['student', 'alumni'].includes(profile.role)) {
        nextSocket(new Error('Active member account required'));
        return;
      }
      socket.data.userId = user.id;
      socket.data.db = db;
      nextSocket();
    } catch (error) {
      console.error(JSON.stringify({
        level: 'error',
        route: 'socket:authentication',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      }));
      nextSocket(new Error('Authentication required'));
    }
  });

  io.on('connection', socket => {
    const userId = socket.data.userId;
    socket.join(`user:${userId}`);
    socket.data.messageTimestamps = [];

    socket.on('message:send', async (payload, acknowledge) => {
      const now = Date.now();
      socket.data.messageTimestamps = socket.data.messageTimestamps.filter(timestamp => now - timestamp < 60000);
      if (socket.data.messageTimestamps.length >= 30) {
        if (typeof acknowledge === 'function') acknowledge({ error: { code: 'RATE_LIMITED', message: 'Please slow down before sending more messages.' } });
        return;
      }

      const validPayload = payload && typeof payload === 'object' &&
        typeof payload.conversation_id === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.conversation_id) &&
        typeof payload.body === 'string' && payload.body.trim().length > 0 && payload.body.trim().length <= 4000;
      if (!validPayload) {
        if (typeof acknowledge === 'function') acknowledge({ error: { code: 'VALIDATION_ERROR', message: 'Send a valid message.' } });
        return;
      }

      try {
        const { data, error } = await socket.data.db.rpc('send_message', {
          p_conversation: payload.conversation_id,
          p_body: payload.body.trim(),
        });
        if (error) {
          console.error(JSON.stringify({ level: 'error', route: 'socket:message:send', userId, errorCode: error.code || 'UNKNOWN' }));
          if (typeof acknowledge === 'function') acknowledge({ error: { code: 'MESSAGE_SEND_FAILED', message: 'Unable to send this message.' } });
          return;
        }

        const row = Array.isArray(data) ? data[0] : data;
        if (!row) {
          if (typeof acknowledge === 'function') acknowledge({ error: { code: 'MESSAGE_SEND_FAILED', message: 'Unable to send this message.' } });
          return;
        }
        socket.data.messageTimestamps.push(now);
        const { recipient_id: recipientId, ...message } = row;
        io.to(`user:${recipientId}`).emit('message:new', message);
        if (typeof acknowledge === 'function') acknowledge({ data: message });
      } catch (error) {
        console.error(JSON.stringify({
          level: 'error',
          route: 'socket:message:send',
          userId,
          errorType: error instanceof Error ? error.name : 'UnknownError',
        }));
        if (typeof acknowledge === 'function') acknowledge({ error: { code: 'MESSAGE_SEND_FAILED', message: 'Unable to send this message.' } });
      }
    });
  });

  httpServer.listen(port, hostname, () => {
    console.log(`RVCE Nexus listening on ${hostname}:${port}`);
  });
}).catch(error => {
  console.error(JSON.stringify({
    level: 'error',
    route: 'server-startup',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  }));
  process.exitCode = 1;
});
