import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FeatherService } from './feather.service';
import {
  createEventSchema,
  createPlayerSchema,
  importPlayersSchema,
  linkEventSchema,
  depositSchema,
  featherCostSchema,
  sessionSchema,
  type DepositInput,
  type FeatherCostInput,
  type SessionInput,
} from './feather.schemas';

@ApiTags('feather')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('feather')
export class FeatherController {
  constructor(private readonly feather: FeatherService) {}

  @Get('events')
  events(@CurrentUser() user: { id: string }) {
    return this.feather.listEvents(user.id);
  }

  @Post('events/link')
  linkEvent(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(linkEventSchema))
    body: { name: string; boardEventId: string; names?: string[] },
  ) {
    return this.feather.openForBoard(user.id, body.boardEventId, body.name, body.names ?? []);
  }

  @Post('events')
  createEvent(
    @CurrentUser() user: { id: string },
    @Body(new ZodValidationPipe(createEventSchema)) body: { name: string },
  ) {
    return this.feather.createEvent(user.id, body.name);
  }

  @Get('events/:eventId')
  event(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.getEvent(user.id, eventId);
  }

  @Patch('events/:eventId')
  renameEvent(
    @CurrentUser() user: { id: string },
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(createEventSchema)) body: { name: string },
  ) {
    return this.feather.renameEvent(user.id, eventId, body.name);
  }

  @Delete('events/:eventId')
  removeEvent(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.removeEvent(user.id, eventId);
  }

  @Get('events/:eventId/dashboard')
  dashboard(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.dashboard(user.id, eventId);
  }

  @Get('events/:eventId/players')
  players(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.listPlayers(user.id, eventId);
  }

  @Post('events/:eventId/players/import')
  importPlayers(
    @CurrentUser() user: { id: string },
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(importPlayersSchema)) body: { sourceEventId?: string; names?: string[] },
  ) {
    return this.feather.importPlayers(user.id, eventId, body.sourceEventId, body.names);
  }

  @Post('events/:eventId/players')
  createPlayer(
    @CurrentUser() user: { id: string },
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(createPlayerSchema)) body: { name: string },
  ) {
    return this.feather.createPlayer(user.id, eventId, body.name);
  }

  @Get('events/:eventId/sessions')
  sessions(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.listSessions(user.id, eventId);
  }

  @Post('events/:eventId/sessions')
  createSession(
    @CurrentUser() user: { id: string },
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(sessionSchema)) body: SessionInput,
  ) {
    return this.feather.createSession(user.id, eventId, body);
  }

  @Patch('players/:id')
  renamePlayer(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createPlayerSchema)) body: { name: string },
  ) {
    return this.feather.renamePlayer(user.id, id, body.name);
  }

  @Delete('players/:id')
  removePlayer(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.feather.removePlayer(user.id, id);
  }

  @Get('players/:id')
  player(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.feather.getPlayer(user.id, id);
  }

  @Post('players/:id/deposits')
  addDeposit(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(depositSchema)) body: DepositInput,
  ) {
    return this.feather.addDeposit(user.id, id, body);
  }

  @Patch('deposits/:id')
  updateDeposit(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(depositSchema)) body: DepositInput,
  ) {
    return this.feather.updateDeposit(user.id, id, body);
  }

  @Delete('deposits/:id')
  removeDeposit(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.feather.removeDeposit(user.id, id);
  }

  @Get('events/:eventId/costs')
  costs(@CurrentUser() user: { id: string }, @Param('eventId') eventId: string) {
    return this.feather.listCosts(user.id, eventId);
  }

  @Post('events/:eventId/costs')
  createCost(
    @CurrentUser() user: { id: string },
    @Param('eventId') eventId: string,
    @Body(new ZodValidationPipe(featherCostSchema)) body: FeatherCostInput,
  ) {
    return this.feather.createCost(user.id, eventId, body);
  }

  @Patch('costs/:id')
  updateCost(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(featherCostSchema)) body: FeatherCostInput,
  ) {
    return this.feather.updateCost(user.id, id, body);
  }

  @Delete('costs/:id')
  removeCost(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.feather.removeCost(user.id, id);
  }

  @Patch('sessions/:id')
  updateSession(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Body(new ZodValidationPipe(sessionSchema)) body: SessionInput,
  ) {
    return this.feather.updateSession(user.id, id, body);
  }

  @Delete('sessions/:id')
  removeSession(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.feather.removeSession(user.id, id);
  }
}
