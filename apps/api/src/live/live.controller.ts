import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LiveService } from './live.service';

const liveListingSchema = z.object({
  kind: z.enum(['TOURNAMENT', 'EVENT', 'CRICKET', 'FOOTBALL', 'BADMINTON']),
  targetId: z.string().min(1),
  live: z.boolean(),
});

@ApiTags('live')
@Controller('live')
export class LiveController {
  constructor(private readonly live: LiveService) {}

  @Get('listings')
  list() {
    return this.live.listPublic();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post('listings')
  set(@Body(new ZodValidationPipe(liveListingSchema)) body: z.infer<typeof liveListingSchema>) {
    return this.live.set(body.kind, body.targetId, body.live);
  }
}
