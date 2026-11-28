import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import { inject, injectable } from 'tsyringe';
import { env } from '../../config/env';
import type { IUserRepository } from '../../domain/repositories';
import { logger } from '../../shared/logger';
import { RedisService } from '../cache/RedisService';
import { TokenService } from '../security/TokenService';

interface SocketUser {
  id: string;
  role: 'admin' | 'user';
}

@injectable()
export class SocketService {
  private io: Server | null = null;

  constructor(
    @inject(TokenService) private readonly tokens: TokenService,
    @inject(RedisService) private readonly redis: RedisService,
    @inject('IUserRepository') private readonly users: IUserRepository,
  ) {}

  init(httpServer: HttpServer): void {
    this.io = new Server(httpServer, {
      cors: { origin: env.CORS_ORIGIN, credentials: true },
    });

    this.io.use(async (socket: Socket, next) => {
      try {
        const token = String(socket.handshake.auth?.token ?? '');
        const payload = this.tokens.verifyAccessToken(token);
        if (await this.redis.isDenylisted(payload.jti)) {
          return next(new Error('unauthorized'));
        }
        const user = await this.users.findById(payload.sub);
        if (!user || !user.isActive) {
          return next(new Error('unauthorized'));
        }
        (socket.data as { user: SocketUser }).user = { id: user.id, role: user.role };
        next();
      } catch {
        next(new Error('unauthorized'));
      }
    });

    this.io.on('connection', (socket: Socket) => {
      const user = (socket.data as { user: SocketUser }).user;
      socket.join(`user:${user.id}`);
      if (user.role === 'admin') {
        socket.join('admins');
      }
      socket.emit('connected', { userId: user.id });
      logger.debug({ userId: user.id }, 'WebSocket client connected');
    });
  }

  notifyUser(userId: string, event: string, payload: unknown): void {
    this.io?.to(`user:${userId}`).emit(event, payload);
  }

  notifyAdmins(event: string, payload: unknown): void {
    this.io?.to('admins').emit(event, payload);
  }

  close(): void {
    this.io?.close();
    this.io = null;
  }
}
