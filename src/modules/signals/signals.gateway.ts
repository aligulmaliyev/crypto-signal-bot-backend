import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL,
    credentials: true,
  },
})
export class SignalsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  // Emit new signal to all connected clients
  emitNewSignal(signal: any) {
    this.server.emit('newSignal', signal);
  }

  // Emit signal update to all connected clients
  emitSignalUpdate(signal: any) {
    this.server.emit('signalUpdate', signal);
  }

  // Emit price update
  emitPriceUpdate(data: { signalId: string; currentPrice: number }) {
    this.server.emit('priceUpdate', data);
  }

  @SubscribeMessage('subscribeToSignals')
  handleSubscribeToSignals(client: Socket) {
    client.join('signals');
    return { event: 'subscribed', data: 'Successfully subscribed to signals' };
  }
}
