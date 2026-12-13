import { Body, Controller, Delete, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BadmintonService, type BadmintonSide } from './badminton.service';

const EDIT_HEADER = 'x-badminton-edit-token';
const pointSchema = z.object({
  side: z.enum(['home', 'away']),
  playerName: z.string().trim().max(40).optional(),
});
const lineSchema = z
  .object({
    playerName: z.string().trim().max(40).optional(),
    side: z.enum(['home', 'away']).optional(),
  })
  .refine((body) => body.playerName !== undefined || body.side !== undefined, {
    message: 'Nothing to change',
  });

@ApiTags('badminton')
@Controller('badminton/matches')
export class BadmintonController {
  constructor(private readonly badminton: BadmintonService) {}

  @Get(':slug')
  board(@Param('slug') slug: string) {
    return this.badminton.getBoard(slug);
  }

  @Post(':slug/point')
  point(
    @Param('slug') slug: string,
    @Headers(EDIT_HEADER) token: string,
    @Body(new ZodValidationPipe(pointSchema)) body: { side: BadmintonSide; playerName?: string },
  ) {
    return this.badminton.addPoint(slug, token, body);
  }

  @Patch(':slug/actions/:actionId')
  rename(
    @Param('slug') slug: string,
    @Param('actionId') actionId: string,
    @Headers(EDIT_HEADER) token: string,
    @Body(new ZodValidationPipe(lineSchema)) body: { playerName?: string; side?: BadmintonSide },
  ) {
    return this.badminton.updatePoint(slug, token, actionId, body);
  }

  @Delete(':slug/actions/:actionId')
  remove(
    @Param('slug') slug: string,
    @Param('actionId') actionId: string,
    @Headers(EDIT_HEADER) token: string,
  ) {
    return this.badminton.removePoint(slug, token, actionId);
  }

  @Post(':slug/undo')
  undo(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.badminton.undo(slug, token);
  }

  @Post(':slug/finish')
  finish(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.badminton.setStatus(slug, token, 'FINISHED');
  }

  @Post(':slug/reopen')
  reopen(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.badminton.setStatus(slug, token, 'LIVE');
  }
}
