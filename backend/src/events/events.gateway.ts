import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin:
      process.env.ALLOWED_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean) ||
      (process.env.NODE_ENV === 'production' ? false : '*'),
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class EventsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(EventsGateway.name);

  afterInit() {
    this.logger.log('✓ WebSocket Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // Allow clients to subscribe to a branch room for targeted updates
  @SubscribeMessage('join:branch')
  handleJoinBranch(client: Socket, @MessageBody() branchId: string) {
    client.join(`branch:${branchId}`);
    this.logger.log(`Client ${client.id} joined branch:${branchId}`);
  }

  @SubscribeMessage('leave:branch')
  handleLeaveBranch(client: Socket, @MessageBody() branchId: string) {
    client.leave(`branch:${branchId}`);
  }

  // ── Enquiry Events ──────────────────────────────────────────────
  emitEnquiryCreated(enquiry: any) {
    this.server.emit('enquiry:created', enquiry);
  }

  emitEnquiryUpdated(enquiry: any) {
    this.server.emit('enquiry:updated', enquiry);
  }

  emitEnquiryDeleted(id: string) {
    this.server.emit('enquiry:deleted', { id });
  }

  // ── Stock Events ────────────────────────────────────────────────
  emitStockUpdated(stock: any) {
    this.server.emit('stock:updated', stock);
  }

  // ── Vehicle Events ──────────────────────────────────────────────
  emitVehicleCreated(vehicle: any) {
    this.server.emit('vehicle:created', vehicle);
  }

  emitVehicleUpdated(vehicle: any) {
    this.server.emit('vehicle:updated', vehicle);
  }

  emitVehicleDeleted(id: string) {
    this.server.emit('vehicle:deleted', { id });
  }

  // ── Accessory Events ────────────────────────────────────────────
  emitAccessoryCreated(accessory: any) {
    this.server.emit('accessory:created', accessory);
  }

  emitAccessoryUpdated(accessory: any) {
    this.server.emit('accessory:updated', accessory);
  }

  emitAccessoryDeleted(id: string) {
    this.server.emit('accessory:deleted', { id });
  }

  // ── User Events ─────────────────────────────────────────────────
  emitUserUpdated(user: any) {
    this.server.emit('user:updated', user);
  }
}
