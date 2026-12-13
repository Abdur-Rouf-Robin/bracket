import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FeatherCurrency } from '@prisma/client';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LedgerService } from './ledger.service';

const nameSchema = z.object({ name: z.string().trim().min(1).max(60) });
const playerSchema = z.object({ name: z.string().trim().min(1).max(40) });
const moneySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive().max(1_000_000),
  currency: z.enum(['BDT', 'USD']),
});
const linkSchema = z.object({
  boardEventId: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(60),
  names: z.array(z.string().trim().min(1).max(40)).max(80).optional(),
});
const importSchema = z
  .object({
    sourceEventId: z.string().trim().min(1).max(40).optional(),
    names: z.array(z.string().trim().min(1).max(80)).max(80).optional(),
  })
  .refine((body) => !!body.sourceEventId || (body.names?.length ?? 0) > 0, { message: 'Choose players' });
const costSchema = moneySchema.extend({
  label: z.string().trim().min(1).max(80),
  playerIds: z.array(z.string().min(1)).min(1).max(80),
});

@ApiTags('costing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('costing/:sport')
export class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  @Get('events')
  list(@CurrentUser() user: { id: string }, @Param('sport') sport: string) {
    return this.ledger.listEvents(user.id, sport);
  }

  @Post('events/link')
  link(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Body(new ZodValidationPipe(linkSchema))
    body: { boardEventId: string; name: string; names?: string[] },
  ) {
    return this.ledger.openForBoard(user.id, sport, body.boardEventId, body.name, body.names ?? []);
  }

  @Post('events')
  create(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Body(new ZodValidationPipe(nameSchema)) body: { name: string },
  ) {
    return this.ledger.createEvent(user.id, sport, body.name);
  }

  @Get('events/:id')
  get(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.getEvent(user.id, sport, id);
  }

  @Delete('events/:id')
  remove(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.removeEvent(user.id, sport, id);
  }

  @Get('events/:id/dashboard')
  dashboard(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.dashboard(user.id, sport, id);
  }

  @Get('events/:id/players')
  players(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.listPlayers(user.id, sport, id);
  }

  @Post('events/:id/players')
  addPlayer(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(playerSchema)) body: { name: string },
  ) {
    return this.ledger.addPlayer(user.id, sport, id, body.name);
  }

  @Post('events/:id/players/import')
  importPlayers(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(importSchema)) body: { sourceEventId?: string; names?: string[] },
  ) {
    return this.ledger.importPlayers(user.id, sport, id, body.sourceEventId, body.names);
  }

  @Patch('players/:id')
  renamePlayer(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(playerSchema)) body: { name: string },
  ) {
    return this.ledger.renamePlayer(user.id, sport, id, body.name);
  }

  @Delete('players/:id')
  removePlayer(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.removePlayer(user.id, sport, id);
  }

  @Get('events/:id/deposits')
  deposits(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.listDeposits(user.id, sport, id);
  }

  @Post('players/:id/deposits')
  addDeposit(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(moneySchema)) body: { date: string; amount: number; currency: FeatherCurrency },
  ) {
    return this.ledger.addDeposit(user.id, sport, id, body);
  }

  @Delete('deposits/:id')
  removeDeposit(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.removeDeposit(user.id, sport, id);
  }

  @Get('events/:id/costs')
  costs(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.listCosts(user.id, sport, id);
  }

  @Post('events/:id/costs')
  addCost(
    @CurrentUser() user: { id: string },
    @Param('sport') sport: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(costSchema))
    body: { date: string; label: string; amount: number; currency: FeatherCurrency; playerIds: string[] },
  ) {
    return this.ledger.addCost(user.id, sport, id, body);
  }

  @Delete('costs/:id')
  removeCost(@CurrentUser() user: { id: string }, @Param('sport') sport: string, @Param('id') id: string) {
    return this.ledger.removeCost(user.id, sport, id);
  }
}
