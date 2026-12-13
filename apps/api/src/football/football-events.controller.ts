import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FootballService } from './football.service';

const eventNameSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

const playerSchema = z.object({ name: z.string().trim().min(1).max(40) });
const importSchema = z
  .object({
    sourceEventId: z.string().trim().min(1).max(40).optional(),
    names: z.array(z.string().trim().min(1).max(80)).max(80).optional(),
  })
  .refine((body) => !!body.sourceEventId || (body.names?.length ?? 0) > 0, { message: 'Choose players' });
const startSchema = z.object({
  homeTeamName: z.string().trim().min(1).max(80),
  awayTeamName: z.string().trim().min(1).max(80),
});

@ApiTags('football-events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('football/events')
export class FootballEventsController {
  constructor(private readonly football: FootballService) {}

  @Get()
  list(@CurrentUser() user: { id: string }) {
    return this.football.listEvents(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(eventNameSchema)) body: { name: string },
  ) {
    return this.football.createEvent(user.id, body.name);
  }

  @Get('by-slug/:slug')
  resumeBySlug(@CurrentUser() user: { id: string }, @Param('slug') slug: string) {
    return this.football.resumeBySlug(user.id, slug);
  }

  @Get(':id')
  get(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.football.getEvent(user.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.football.removeEvent(user.id, id);
  }

  @Post(':id/players/import')
  importPlayers(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(importSchema)) body: { sourceEventId?: string; names?: string[] },
  ) {
    return this.football.importRoster(user.id, id, body.sourceEventId, body.names);
  }

  @Post(':id/players')
  addPlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(playerSchema)) body: { name: string },
  ) {
    return this.football.addRosterPlayer(user.id, id, body.name);
  }

  @Patch(':id/players/:playerId')
  renamePlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('playerId') playerId: string,
    @Body(new ZodValidationPipe(playerSchema)) body: { name: string },
  ) {
    return this.football.renameRosterPlayer(user.id, id, playerId, body.name);
  }

  @Delete(':id/players/:playerId')
  removePlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('playerId') playerId: string,
  ) {
    return this.football.removeRosterPlayer(user.id, id, playerId);
  }

  @Post(':id/start')
  start(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(startSchema))
    body: { homeTeamName: string; awayTeamName: string },
  ) {
    return this.football.startEvent(user.id, id, body.homeTeamName, body.awayTeamName);
  }
}
