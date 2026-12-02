const http = require('http');
const { WebcastPushConnection } = require('tiktok-live-connector');
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('TikTok Guess the Team Server is Running!');
});

const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  let tiktokConnection = null;

  ws.on('message', (msg) => {
    try {
      const data = JSON.parse(msg);
      if (data.type === 'connect' && data.username) {
        const cleanUser = data.username.replace('@', '').trim();
        if (tiktokConnection) {
          tiktokConnection.disconnect();
        }

        tiktokConnection = new WebcastPushConnection(cleanUser, {
          processInitialData: false,
          enableExtendedGiftInfo: false
        });

        tiktokConnection.connect().then(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'status', connected: true, username: cleanUser }));
          }
        }).catch((err) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: err.message || 'فشل الاتصال بالبث' }));
          }
        });

        tiktokConnection.on('chat', (chatData) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: 'chat',
              nickname: chatData.nickname || chatData.uniqueId,
              uniqueId: chatData.uniqueId,
              comment: chatData.comment,
              avatar: chatData.profilePictureUrl,
              createTime: Number(chatData.createTime) || Date.now()
            }));
          }
        });

        tiktokConnection.on('disconnected', () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'status', connected: false }));
          }
        });
      }
    } catch (e) {
      console.error('Error parsing message:', e);
    }
  });

  ws.on('close', () => {
    if (tiktokConnection) {
      tiktokConnection.disconnect();
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
