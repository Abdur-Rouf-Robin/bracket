import { Body, Controller, Delete, Get, Headers, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FootballService, type FootballKind, type FootballSide } from './football.service';

const EDIT_HEADER = 'x-football-edit-token';

const actionSchema = z.object({
  kind: z.enum(['GOAL', 'OWN_GOAL', 'YELLOW', 'RED']),
  side: z.enum(['home', 'away']),
  playerName: z.string().trim().max(40).optional(),
});

const lineSchema = z
  .object({
    playerName: z.string().trim().max(40).optional(),
    kind: z.enum(['GOAL', 'OWN_GOAL', 'YELLOW', 'RED']).optional(),
    side: z.enum(['home', 'away']).optional(),
  })
  .refine((body) => body.playerName !== undefined || body.kind !== undefined || body.side !== undefined, {
    message: 'Nothing to change',
  });

@ApiTags('football')
@Controller('football/matches')
export class FootballController {
  constructor(private readonly football: FootballService) {}

  @Get(':slug')
  board(@Param('slug') slug: string) {
    return this.football.getBoard(slug);
  }

  @Post(':slug/action')
  action(
    @Param('slug') slug: string,
    @Headers(EDIT_HEADER) token: string,
    @Body(new ZodValidationPipe(actionSchema))
    body: { kind: FootballKind; side: FootballSide; playerName?: string },
  ) {
    return this.football.addAction(slug, token, body);
  }

  @Patch(':slug/actions/:actionId')
  rename(
    @Param('slug') slug: string,
    @Param('actionId') actionId: string,
    @Headers(EDIT_HEADER) token: string,
    @Body(new ZodValidationPipe(lineSchema))
    body: { playerName?: string; kind?: FootballKind; side?: FootballSide },
  ) {
    return this.football.updateAction(slug, token, actionId, body);
  }

  @Delete(':slug/actions/:actionId')
  remove(
    @Param('slug') slug: string,
    @Param('actionId') actionId: string,
    @Headers(EDIT_HEADER) token: string,
  ) {
    return this.football.removeAction(slug, token, actionId);
  }

  @Post(':slug/undo')
  undo(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.football.undo(slug, token);
  }

  @Post(':slug/finish')
  finish(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.football.setStatus(slug, token, 'FINISHED');
  }

  @Post(':slug/reopen')
  reopen(@Param('slug') slug: string, @Headers(EDIT_HEADER) token: string) {
    return this.football.setStatus(slug, token, 'LIVE');
  }
}
